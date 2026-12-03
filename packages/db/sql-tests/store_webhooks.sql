-- Behaviour checks for migration 0198 (ROADMAP.md F-17c): the webhook outbox triggers.
-- Runs inside one transaction and ROLLS BACK: safe on staging, changes nothing.
--   psql "$STAGING_DB" -X -v ON_ERROR_STOP=1 -f packages/db/sql-tests/store_webhooks.sql
-- Every check RAISEs on failure; the last line prints 'ALL WEBHOOK CHECKS PASSED'.
--
-- Everything is one transaction, so now() and the transaction id never change:
-- "an older order" is made by setting created_at back, and the events are
-- deleted between checks that expect a new `*.updated`.

BEGIN;

DO $$
DECLARE
  u_a uuid;
  u_b uuid;
  store_a uuid;
  store_b uuid;
  hook uuid;
  hook_orders uuid;
  cat uuid;
  prod uuid;
  prod2 uuid;
  var1 uuid;
  var2 uuid;
  ord uuid;
  ord2 uuid;
  addr uuid;
  edit text;
  n integer;
  failed boolean;
BEGIN
  SELECT id INTO u_a FROM users u WHERE NOT EXISTS (SELECT 1 FROM sellers s WHERE s.id = u.id) ORDER BY created_at LIMIT 1;
  SELECT id INTO u_b FROM users u WHERE NOT EXISTS (SELECT 1 FROM sellers s WHERE s.id = u.id) AND id <> u_a ORDER BY created_at LIMIT 1;
  IF u_a IS NULL OR u_b IS NULL THEN RAISE EXCEPTION 'need two users without a seller row'; END IF;
  INSERT INTO sellers (id, business_name, display_name, slug, support_email)
  VALUES (u_a, 'Hook Test A', 'Hook Test A', 'hook-test-a-zz', 'a@example.com'),
         (u_b, 'Hook Test B', 'Hook Test B', 'hook-test-b-zz', 'b@example.com');
  SELECT id INTO store_a FROM stores WHERE seller_id = u_a AND is_primary;
  SELECT id INTO store_b FROM stores WHERE seller_id = u_b AND is_primary;
  SELECT id INTO cat FROM categories ORDER BY created_at LIMIT 1;
  IF cat IS NULL THEN RAISE EXCEPTION 'need a category'; END IF;

  -- 1. No webhook: nothing is written.
  INSERT INTO products (seller_id, store_id, category_id, quantity, sku, status, price)
  VALUES (u_a, store_a, cat, 10, 'hook-1', 'active', '{"final": 10}') RETURNING id INTO prod;
  SELECT count(*) INTO n FROM store_webhook_events WHERE store_id = store_a;
  IF n <> 0 THEN RAISE EXCEPTION '1: % events without a webhook', n; END IF;

  INSERT INTO store_webhooks (seller_id, store_id, url, events, secret_encrypted)
  VALUES (u_a, store_a, 'https://example.com/hook',
          ARRAY['order.created', 'order.updated', 'product.created', 'product.updated', 'product.deleted'], 'x')
  RETURNING id INTO hook;
  INSERT INTO store_webhooks (seller_id, store_id, url, events, secret_encrypted)
  VALUES (u_a, store_a, 'https://example.com/orders', ARRAY['order.created'], 'x') RETURNING id INTO hook_orders;
  INSERT INTO store_webhooks (seller_id, store_id, url, events, secret_encrypted)
  VALUES (u_b, store_b, 'https://example.com/b',
          ARRAY['order.created', 'order.updated', 'product.created', 'product.updated', 'product.deleted'], 'x');

  -- 2. A new product: product.created once, and the rest of its transaction is part of it.
  INSERT INTO products (seller_id, store_id, category_id, quantity, sku, status, price)
  VALUES (u_a, store_a, cat, 10, 'hook-2', 'active', '{"final": 10}') RETURNING id INTO prod2;
  UPDATE products SET quantity = 9, updated_at = now() + interval '1 second' WHERE id = prod2;
  INSERT INTO product_variants (product_id, title, stock) VALUES (prod2, 'S', 5) RETURNING id INTO var1;
  INSERT INTO product_variants (product_id, title, stock) VALUES (prod2, 'M', 5) RETURNING id INTO var2;
  UPDATE product_variants SET stock = 4 WHERE product_id = prod2;
  SELECT count(*) INTO n FROM store_webhook_events WHERE resource_id = prod2;
  IF n <> 1 OR NOT EXISTS (SELECT 1 FROM store_webhook_events WHERE resource_id = prod2 AND type = 'product.created' AND webhook_id = hook) THEN
    RAISE EXCEPTION '2: expected one product.created, got % events', n;
  END IF;
  DELETE FROM store_webhook_events;

  -- 3. An older product: one product.updated per transaction, whatever it touches.
  UPDATE products SET created_at = now() - interval '2 days' WHERE id IN (prod, prod2);
  DELETE FROM store_webhook_events;
  UPDATE products SET price = '{"final": 12}', updated_at = now() + interval '2 seconds' WHERE id = prod2;
  UPDATE products SET quantity = 3 WHERE id = prod2;
  UPDATE product_variants SET stock = 1 WHERE product_id = prod2;
  SELECT count(*) INTO n FROM store_webhook_events WHERE resource_id = prod2 AND type = 'product.updated';
  IF n <> 1 THEN RAISE EXCEPTION '3: expected one product.updated, got %', n; END IF;
  DELETE FROM store_webhook_events;
  -- A variant's stock alone (a sale) is a product change too; a rating is not.
  UPDATE product_variants SET stock = 0 WHERE id = var1;
  SELECT count(*) INTO n FROM store_webhook_events WHERE resource_id = prod2 AND type = 'product.updated';
  IF n <> 1 THEN RAISE EXCEPTION '3b: variant stock gave % events', n; END IF;
  DELETE FROM store_webhook_events;
  UPDATE products SET average_rating = 4.5, review_count = 2 WHERE id = prod2;
  UPDATE product_variants SET title = 'Small' WHERE id = var1;
  SELECT count(*) INTO n FROM store_webhook_events;
  IF n <> 0 THEN RAISE EXCEPTION '3c: a rating wrote % events', n; END IF;

  -- 4. Trash = product.deleted; changes in Trash are silent; restore = product.updated; deleting for good is silent.
  UPDATE products SET deleted_at = now(), status = 'draft', updated_at = now() + interval '3 seconds' WHERE id = prod2;
  IF (SELECT string_agg(type, ',') FROM store_webhook_events) IS DISTINCT FROM 'product.deleted'
     OR (SELECT data->>'sku' FROM store_webhook_events) IS DISTINCT FROM 'hook-2' THEN
    RAISE EXCEPTION '4: trashing wrote %', (SELECT string_agg(type, ',') FROM store_webhook_events);
  END IF;
  DELETE FROM store_webhook_events;
  UPDATE products SET quantity = 1, updated_at = now() + interval '4 seconds' WHERE id = prod2;
  UPDATE product_variants SET stock = 7 WHERE product_id = prod2;
  IF EXISTS (SELECT 1 FROM store_webhook_events) THEN RAISE EXCEPTION '4b: a change in Trash wrote an event'; END IF;
  UPDATE products SET deleted_at = NULL, status = 'active' WHERE id = prod2;
  IF (SELECT string_agg(type, ',') FROM store_webhook_events) IS DISTINCT FROM 'product.updated' THEN
    RAISE EXCEPTION '4c: restoring wrote %', (SELECT string_agg(type, ',') FROM store_webhook_events);
  END IF;
  UPDATE products SET deleted_at = now() WHERE id = prod2;
  DELETE FROM store_webhook_events;
  DELETE FROM products WHERE id = prod2;
  IF EXISTS (SELECT 1 FROM store_webhook_events) THEN RAISE EXCEPTION '4d: deleting from Trash wrote an event'; END IF;

  -- 5. A new order with two lines: one order.created per webhook that wants it, only for its store.
  INSERT INTO orders (order_number, user_id, subtotal, total_amount, store_id, status)
  VALUES ('HOOK-1', u_a, 20, 20, store_a, 'pending') RETURNING id INTO ord;
  INSERT INTO order_items (order_id, product_id, seller_id, sku, product_name, price, subtotal, total, commission_amount, commission_rate, seller_earning)
  VALUES (ord, prod, u_a, 'hook-1', 'P', 10, 10, 10, 0, 0, 10), (ord, prod, u_a, 'hook-1', 'P', 10, 10, 10, 0, 0, 10);
  UPDATE orders SET payment_status = 'paid', status = 'confirmed' WHERE id = ord;
  SELECT count(*) INTO n FROM store_webhook_events WHERE resource_id = ord AND type = 'order.created';
  IF n <> 2 OR (SELECT count(*) FROM store_webhook_events WHERE resource_id = ord) <> 2 THEN
    RAISE EXCEPTION '5: a new order wrote % created of % events', n, (SELECT count(*) FROM store_webhook_events WHERE resource_id = ord);
  END IF;
  IF EXISTS (SELECT 1 FROM store_webhook_events WHERE store_id = store_b) THEN RAISE EXCEPTION '5b: another store got an event'; END IF;
  DELETE FROM store_webhook_events;

  -- 6. An older order: status + payment + delivery in one transaction = one order.updated; other columns = none.
  UPDATE orders SET created_at = now() - interval '2 days' WHERE id = ord;
  UPDATE orders SET metadata = '{"utm": 1}', updated_at = now() WHERE id = ord;
  UPDATE orders SET notes = notes, total_amount = 20.00 WHERE id = ord;
  IF EXISTS (SELECT 1 FROM store_webhook_events) THEN RAISE EXCEPTION '6: a save that changes nothing shown wrote an event'; END IF;
  UPDATE orders SET status = 'shipped' WHERE id = ord;
  UPDATE orders SET payment_status = 'collected' WHERE id = ord;
  INSERT INTO shipments (order_id, seller_id, status) VALUES (ord, u_a, 'assigned');
  SELECT count(*) INTO n FROM store_webhook_events WHERE resource_id = ord AND type = 'order.updated' AND webhook_id = hook;
  IF n <> 1 OR (SELECT count(*) FROM store_webhook_events) <> 1 THEN RAISE EXCEPTION '6b: expected one order.updated'; END IF;
  DELETE FROM store_webhook_events;
  UPDATE shipments SET notes = 'x' WHERE order_id = ord;
  IF EXISTS (SELECT 1 FROM store_webhook_events) THEN RAISE EXCEPTION '6c: a shipment note wrote an event'; END IF;
  UPDATE shipments SET status = 'failed' WHERE order_id = ord;
  IF (SELECT count(*) FROM store_webhook_events WHERE type = 'order.updated') <> 1 THEN RAISE EXCEPTION '6d: a failed delivery wrote no event'; END IF;
  DELETE FROM store_webhook_events;

  -- 6e. What the API shows of an order: each edit alone is one order.updated.
  INSERT INTO user_addresses (user_id, full_name, phone, address_line1, city, state, postal_code)
  VALUES (u_a, 'Mona', '01000000000', '1 St', 'Nasr City', 'Cairo', '11765') RETURNING id INTO addr;
  FOREACH edit IN ARRAY ARRAY[
    'notes = ''ring twice''', 'shipping_address_id = ' || quote_literal(addr), 'coupon_code = ''X10''',
    'subtotal = 30', 'shipping_cost = 5', 'discount_amount = 2', 'total_amount = 33',
    'deposit_amount = 10, deposit_percent = 10, deposit_status = ''awaiting''', 'payment_method = ''bank_transfer'''
  ] LOOP
    EXECUTE 'UPDATE orders SET ' || edit || ' WHERE id = ' || quote_literal(ord);
    SELECT count(*) INTO n FROM store_webhook_events WHERE resource_id = ord AND type = 'order.updated';
    IF n <> 1 THEN RAISE EXCEPTION '6e: "%" wrote % events', edit, n; END IF;
    DELETE FROM store_webhook_events;
  END LOOP;
  UPDATE order_items SET price = 12, subtotal = 12, total = 12 WHERE order_id = ord;
  IF (SELECT count(*) FROM store_webhook_events WHERE type = 'order.updated') <> 1 THEN RAISE EXCEPTION '6f: new line prices wrote no event'; END IF;
  DELETE FROM store_webhook_events;
  UPDATE order_items SET status = 'shipped' WHERE order_id = ord;
  IF EXISTS (SELECT 1 FROM store_webhook_events) THEN RAISE EXCEPTION '6f: a line status, which the API doesn''t show, wrote an event'; END IF;

  -- 6g. The address is another row: an open order gets the event and the new time; one that is over, neither.
  UPDATE orders SET status = 'shipped', updated_at = now() - interval '1 day' WHERE id = ord;
  DELETE FROM store_webhook_events;
  UPDATE user_addresses SET is_default = true WHERE id = addr;
  IF EXISTS (SELECT 1 FROM store_webhook_events) THEN RAISE EXCEPTION '6g: a default address wrote an event'; END IF;
  UPDATE user_addresses SET address_line1 = '2 St', phone = '01000000001' WHERE id = addr;
  IF (SELECT count(*) FROM store_webhook_events WHERE resource_id = ord AND type = 'order.updated') <> 1
     OR (SELECT updated_at FROM orders WHERE id = ord) <> now() THEN
    RAISE EXCEPTION '6g: an edited address was missed';
  END IF;
  UPDATE orders SET status = 'delivered', updated_at = now() - interval '1 day' WHERE id = ord;
  DELETE FROM store_webhook_events;
  UPDATE user_addresses SET address_line1 = '3 St' WHERE id = addr;
  IF EXISTS (SELECT 1 FROM store_webhook_events) OR (SELECT updated_at FROM orders WHERE id = ord) = now() THEN
    RAISE EXCEPTION '6g: an edited address touched an order that is over';
  END IF;

  -- 7. Online payment: silent while waiting, order.created when paid, silent when it never was.
  INSERT INTO orders (order_number, user_id, subtotal, total_amount, store_id, status)
  VALUES ('HOOK-2', u_a, 10, 10, store_a, 'payment_processing') RETURNING id INTO ord;
  INSERT INTO orders (order_number, user_id, subtotal, total_amount, store_id, status)
  VALUES ('HOOK-3', u_a, 10, 10, store_a, 'payment_processing') RETURNING id INTO ord2;
  INSERT INTO order_items (order_id, product_id, seller_id, sku, product_name, price, subtotal, total, commission_amount, commission_rate, seller_earning)
  VALUES (ord, prod, u_a, 'hook-1', 'P', 10, 10, 10, 0, 0, 10), (ord2, prod, u_a, 'hook-1', 'P', 10, 10, 10, 0, 0, 10);
  UPDATE orders SET payment_status = 'failed' WHERE id = ord;
  IF EXISTS (SELECT 1 FROM store_webhook_events) THEN RAISE EXCEPTION '7: an unpaid order wrote an event'; END IF;
  UPDATE orders SET status = 'confirmed', payment_status = 'paid' WHERE id = ord;
  UPDATE orders SET status = 'cancelled' WHERE id = ord2;
  IF (SELECT count(*) FROM store_webhook_events WHERE resource_id = ord AND type = 'order.created') <> 2
     OR (SELECT count(*) FROM store_webhook_events) <> 2 THEN
    RAISE EXCEPTION '7b: payment wrote the wrong events';
  END IF;
  DELETE FROM store_webhook_events;

  -- 8. A marketplace order with no store goes to its products' store.
  INSERT INTO orders (order_number, user_id, subtotal, total_amount, status)
  VALUES ('HOOK-4', u_a, 10, 10, 'pending') RETURNING id INTO ord;
  INSERT INTO order_items (order_id, product_id, seller_id, sku, product_name, price, subtotal, total, commission_amount, commission_rate, seller_earning)
  VALUES (ord, prod, u_a, 'hook-1', 'P', 10, 10, 10, 0, 0, 10);
  IF (SELECT count(*) FROM store_webhook_events WHERE resource_id = ord AND store_id = store_a) <> 2 THEN
    RAISE EXCEPTION '8: the marketplace order wrote no event';
  END IF;
  DELETE FROM store_webhook_events;

  -- 9. A webhook that is off gets nothing.
  UPDATE store_webhooks SET disabled_at = now(), disabled_reason = 'seller' WHERE store_id = store_a;
  UPDATE products SET price = '{"final": 99}' WHERE id = prod;
  IF EXISTS (SELECT 1 FROM store_webhook_events) THEN RAISE EXCEPTION '9: a webhook that is off got an event'; END IF;
  UPDATE store_webhooks SET disabled_at = NULL, disabled_reason = NULL WHERE store_id = store_a;

  -- 10. A broken outbox never blocks an order or a product.
  ALTER TABLE store_webhook_events ADD CONSTRAINT hook_test_broken CHECK (type = 'never') NOT VALID;
  INSERT INTO orders (order_number, user_id, subtotal, total_amount, store_id, status)
  VALUES ('HOOK-5', u_a, 10, 10, store_a, 'pending') RETURNING id INTO ord;
  INSERT INTO order_items (order_id, product_id, seller_id, sku, product_name, price, subtotal, total, commission_amount, commission_rate, seller_earning)
  VALUES (ord, prod, u_a, 'hook-1', 'P', 10, 10, 10, 0, 0, 10);
  UPDATE products SET price = '{"final": 100}' WHERE id = prod;
  UPDATE orders SET created_at = now() - interval '1 day' WHERE id = ord;
  UPDATE orders SET status = 'confirmed', shipping_address_id = addr WHERE id = ord;
  UPDATE order_items SET price = 1 WHERE order_id = ord;
  UPDATE user_addresses SET address_line1 = '4 St' WHERE id = addr;
  INSERT INTO shipments (order_id, seller_id, status) VALUES (ord, u_a, 'pending');
  IF (SELECT status::text FROM orders WHERE id = ord) <> 'confirmed' OR (SELECT address_line1 FROM user_addresses WHERE id = addr) <> '4 St' OR EXISTS (SELECT 1 FROM store_webhook_events) THEN
    RAISE EXCEPTION '10: a broken outbox changed the write';
  END IF;

  -- 11. An API log row needs its grant.
  failed := false;
  BEGIN
    INSERT INTO agent_tool_calls (seller_id, source, tool, status) VALUES (u_a, 'api', 'GET /v1/store', 'ok');
  EXCEPTION WHEN check_violation THEN failed := true;
  END;
  IF NOT failed THEN RAISE EXCEPTION '11: an api row without a grant was accepted'; END IF;

  -- 12. Server-only tables.
  IF EXISTS (
    SELECT 1 FROM pg_class WHERE oid IN ('public.store_webhooks'::regclass, 'public.store_webhook_events'::regclass) AND NOT relrowsecurity
  ) OR EXISTS (SELECT 1 FROM pg_policies WHERE tablename IN ('store_webhooks', 'store_webhook_events')) THEN
    RAISE EXCEPTION '12: RLS must be on with no policies';
  END IF;

  RAISE NOTICE 'ALL WEBHOOK CHECKS PASSED';
END $$;

ROLLBACK;
