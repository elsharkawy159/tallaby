-- What production has and a new test database would miss. create-test-database.mjs
-- runs this last, so the tests meet the same rules as the live site. Copied from
-- production on 2026-12-27. NEVER run it on production.
--
--   1. Six functions and their triggers that no migration makes: they were
--      written by hand in the Supabase dashboard before the migrations began.
--   2. Links, checks and defaults that a migration writes inside its CREATE TABLE
--      or ADD COLUMN IF NOT EXISTS. Here schema.ts has already made the table, so
--      those lines do nothing.
--   3. The clock: production runs in UTC, a computer in Egypt doesn't.
--
-- A new migration that adds such a rule inside a CREATE TABLE needs it in
-- schema.ts or here too.

-- 1. ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$begin
  insert into public.users (
    id,
    email,
    full_name,
    avatar_url
  )
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', 'Unknown User'),
    coalesce(new.raw_user_meta_data->>'avatar_url', 'https://example.com/default-avatar.png')
  );
  return new;
end;$function$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.handle_user_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$begin
  -- Update users table
  update public.users
  set
    last_login_at = new.last_sign_in_at,
    full_name = new.raw_user_meta_data->>'full_name',
    -- email = new.email,
    phone = new.raw_user_meta_data->>'phone',
    avatar_url = new.raw_user_meta_data->>'avatar_url',
    is_verified = (new.confirmed_at IS NOT NULL)::boolean,
    referral_code = new.raw_user_meta_data->>'referral_code'

  where public.users.id = new.id;

  return new;
end;$function$;
CREATE TRIGGER on_auth_user_updated AFTER UPDATE ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_user_update();

CREATE OR REPLACE FUNCTION public.update_user_metadata_on_seller_approval()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$BEGIN
  IF NEW.status = 'approved'
     AND OLD.status IS DISTINCT FROM 'approved' THEN

    UPDATE auth.users
    SET raw_user_meta_data =
      COALESCE(raw_user_meta_data, '{}'::jsonb)
      || jsonb_build_object('is_seller', true)
    WHERE id = NEW.id;

    UPDATE public.users
    SET role = 'seller'
    WHERE id = NEW.id;
  END IF;

  RETURN NEW;
END;$function$;
CREATE TRIGGER on_seller_approved AFTER INSERT OR UPDATE ON public.sellers FOR EACH ROW EXECUTE FUNCTION public.update_user_metadata_on_seller_approval();

CREATE OR REPLACE FUNCTION public.update_user_metadata_on_seller_removal()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.sellers
    WHERE id = OLD.id
  ) THEN
    UPDATE auth.users
    SET raw_user_meta_data =
      COALESCE(raw_user_meta_data, '{}'::jsonb)
      || jsonb_build_object('is_seller', false)
    WHERE id = OLD.id;

    UPDATE public.users
    SET role = 'customer'
    WHERE id = OLD.id;
  END IF;

  RETURN OLD;
END;$function$;
CREATE TRIGGER on_seller_removal AFTER DELETE ON public.sellers FOR EACH ROW EXECUTE FUNCTION public.update_user_metadata_on_seller_removal();

CREATE OR REPLACE FUNCTION public.handle_order_status_change()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$DECLARE
  notification_title text;
  notification_message text;
BEGIN
  -- Only proceed if status has actually changed
  IF OLD.status IS NOT DISTINCT FROM NEW.status THEN
    RETURN NEW;
  END IF;

  -- Create notification title and message based on the new status
  CASE NEW.status
    WHEN 'pending' THEN
      notification_title := 'Order Pending';
      notification_message := format('Your order #%s is pending confirmation.', NEW.order_number);

    WHEN 'payment_processing' THEN
      notification_title := 'Processing Payment';
      notification_message := format('We are processing payment for your order #%s.', NEW.order_number);

    WHEN 'confirmed' THEN
      notification_title := 'Order Confirmed! ✓';
      notification_message := format('Great news! Your order #%s has been confirmed and will be prepared for shipping soon.', NEW.order_number);

    WHEN 'shipping_soon' THEN
      notification_title := 'Preparing to Ship';
      notification_message := format('Your order #%s is being prepared for shipment.', NEW.order_number);

    WHEN 'shipped' THEN
      notification_title := 'Order Shipped! 📦';
      notification_message := format('Your order #%s has been shipped and is on its way to you.', NEW.order_number);

    WHEN 'out_for_delivery' THEN
      notification_title := 'Out for Delivery! 🚚';
      notification_message := format('Your order #%s is out for delivery and will arrive soon.', NEW.order_number);

    WHEN 'delivered' THEN
      notification_title := 'Order Delivered! 🎉';
      notification_message := format('Your order #%s has been delivered. We hope you enjoy your purchase!', NEW.order_number);

    WHEN 'cancelled' THEN
      notification_title := 'Order Cancelled';
      notification_message := format('Your order #%s has been cancelled.', NEW.order_number);

    WHEN 'refund_requested' THEN
      notification_title := 'Refund Requested';
      notification_message := format('A refund has been requested for order #%s. We will process it shortly.', NEW.order_number);

    WHEN 'refunded' THEN
      notification_title := 'Order Refunded';
      notification_message := format('Your order #%s has been refunded. The amount will be returned to your account.', NEW.order_number);

    WHEN 'returned' THEN
      notification_title := 'Order Returned';
      notification_message := format('Your order #%s has been marked as returned.', NEW.order_number);

    ELSE
      -- Default case for any unexpected status
      notification_title := 'Order Status Updated';
      notification_message := format('Your order #%s status has been updated to %s.', NEW.order_number, NEW.status);
  END CASE;

  -- Insert notification
  INSERT INTO public.notifications (
    user_id,
    type,
    title,
    message,
    data,
    is_read
    )
  VALUES (
    NEW.user_id,
    'order_update',
    notification_title,
    notification_message,
    jsonb_build_object(
      'order_id', NEW.id,
      'order_number', NEW.order_number,
      'old_status', OLD.status,
      'new_status', NEW.status,
      'total_amount', NEW.total_amount,
      'currency', NEW.currency,
      'href', format('/orders/%s', NEW.id)
    ),
    false
  );

  RETURN NEW;
END;$function$;
CREATE TRIGGER on_order_status_change AFTER UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.handle_order_status_change();

CREATE OR REPLACE FUNCTION public.handle_referral_reward()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$DECLARE
  reward_points integer;
  referrer_name text;
BEGIN
  -- Run only when referred_by is set for the first time
  IF NEW.referred_by IS NULL
     OR OLD.referred_by IS NOT NULL THEN
    RETURN NEW;
  END IF;

  -- Fetch reward points
  SELECT points
  INTO reward_points
  FROM public.reward_actions
  WHERE id = 'referral_signup'
    AND is_active = true
  LIMIT 1;

  -- Safety check
  IF reward_points IS NULL THEN
    RAISE NOTICE 'Referral reward skipped: referral_signup not configured';
    RETURN NEW;
  END IF;

  -- Get the new user's name for the notification message
  SELECT COALESCE(full_name, email, 'A new user')
  INTO referrer_name
  FROM public.users
  WHERE id = NEW.id;

  -- Insert reward for referrer
  INSERT INTO public.user_rewards (
    user_id,
    action,
    points,
    reference_id,
    reference_table
  )
  VALUES (
    NEW.referred_by,
    'referral_signup',
    reward_points,
    NEW.id,
    'users'
  );

  -- Insert notification for referrer
  INSERT INTO public.notifications (
    user_id,
    type,
    title,
    message,
    data,
    is_read
  )
  VALUES (
    NEW.referred_by,
    'marketing',
    'Referral Reward Earned! 🎉',
    format('Congratulations! %s has joined using your referral code. You''ve earned %s points!',
           referrer_name,
           reward_points),
    jsonb_build_object(
      'reward_points', reward_points,
      'referred_user_id', NEW.id,
      'action', 'referral_signup',
      'href', '/profile'
    ),
    false
  );

  RETURN NEW;
END;$function$;
CREATE TRIGGER on_user_referred AFTER UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.handle_referral_reward();

-- 2. ---------------------------------------------------------------------------

ALTER TABLE public.ai_credit_ledger ADD FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE public.billing_settings ADD FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE public.cart_items
  ADD FOREIGN KEY (cross_sell_id) REFERENCES public.product_cross_sells(id) ON DELETE SET NULL,
  ADD FOREIGN KEY (gift_rule_id) REFERENCES public.store_discount_rules(id) ON DELETE CASCADE;
ALTER TABLE public.media_buyers ADD FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.talent_blocked_texts ADD FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.talent_chat_reports ADD FOREIGN KEY (reporter_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.talent_clients ADD FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.talent_conversation_members ADD FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.talent_conversations ADD FOREIGN KEY (user_high) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.talent_conversations ADD FOREIGN KEY (user_low) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.talent_files ADD FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.talent_jobs ADD FOREIGN KEY (client_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.talent_messages ADD FOREIGN KEY (sender_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.talent_notifications ADD FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.talent_preferences ADD FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.talent_projects ADD FOREIGN KEY (client_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.talent_quotes ADD FOREIGN KEY (client_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.talent_service_requests ADD FOREIGN KEY (client_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.freelancer_ratings ADD FOREIGN KEY (client_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.talent_saved ADD FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.ai_credit_ledger
  ADD CONSTRAINT ai_credit_ledger_kind_check CHECK (kind IN ('monthly_grant', 'purchase', 'use', 'refund', 'admin'));
ALTER TABLE public.billing_settings
  ADD CONSTRAINT billing_settings_id_check CHECK (id),
  ADD CONSTRAINT billing_settings_margin_bps_check CHECK ((margin_bps >= 0) AND (margin_bps <= 2000)),
  ADD CONSTRAINT billing_settings_rate_override_check CHECK ((rate_override IS NULL) OR (rate_override > 0)),
  ADD CONSTRAINT billing_settings_tax_rate_bps_check CHECK ((tax_rate_bps >= 0) AND (tax_rate_bps <= 5000));
ALTER TABLE public.digital_products
  ADD CONSTRAINT digital_products_currency_egp_only CHECK (currency = 'EGP');
ALTER TABLE public.exchange_rates
  ADD CONSTRAINT exchange_rates_market_rate_check CHECK (market_rate > 0);
ALTER TABLE public.product_cross_sells
  ADD CONSTRAINT product_cross_sells_discount_type_check CHECK (discount_type IN ('percent', 'fixed')),
  ADD CONSTRAINT product_cross_sells_discount_value_check CHECK (discount_value > 0),
  ADD CONSTRAINT product_cross_sells_not_self CHECK (product_id <> offer_product_id),
  ADD CONSTRAINT product_cross_sells_percent CHECK ((discount_type <> 'percent') OR (discount_value <= 90));
ALTER TABLE public.product_quantity_offers
  ADD CONSTRAINT product_quantity_offers_discount_type_check CHECK (discount_type IN ('percent', 'fixed')),
  ADD CONSTRAINT product_quantity_offers_discount_value_check CHECK (discount_value > 0),
  ADD CONSTRAINT product_quantity_offers_min_quantity_check CHECK ((min_quantity >= 2) AND (min_quantity <= 1000));
ALTER TABLE public.seller_ai_credits
  ADD CONSTRAINT seller_ai_credits_monthly_remaining_check CHECK (monthly_remaining >= 0),
  ADD CONSTRAINT seller_ai_credits_purchased_remaining_check CHECK (purchased_remaining >= 0);
ALTER TABLE public.seller_payouts
  ADD CONSTRAINT seller_payouts_currency_egp_only CHECK (currency = 'EGP');
ALTER TABLE public.store_discount_rules
  ADD CONSTRAINT store_discount_rules_name_check CHECK ((char_length(name) >= 1) AND (char_length(name) <= 80)),
  ADD CONSTRAINT store_discount_rules_rule_type_check CHECK (rule_type IN ('percent_off', 'buy_x_get_y', 'free_gift')),
  ADD CONSTRAINT store_discount_rules_scope_check CHECK (scope IN ('all', 'categories')),
  ADD CONSTRAINT store_discount_rules_shape CHECK (((rule_type = 'percent_off') AND ((discount_percent >= 1) AND (discount_percent <= 90))) OR ((rule_type = 'buy_x_get_y') AND ((discount_percent >= 1) AND (discount_percent <= 100)) AND ((buy_quantity >= 1) AND (buy_quantity <= 100)) AND ((get_quantity >= 1) AND (get_quantity <= 100))) OR ((rule_type = 'free_gift') AND (min_subtotal >= 0) AND ((cardinality(gift_product_ids) >= 1) AND (cardinality(gift_product_ids) <= 10))));
ALTER TABLE public.stores
  ADD CONSTRAINT stores_subdomain_format CHECK ((subdomain ~ '^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$') AND (POSITION('--' IN (subdomain)) = 0) AND (NOT is_reserved_subdomain(subdomain)));
ALTER TABLE public.users
  ADD CONSTRAINT users_default_currency_egp_only CHECK (default_currency = 'EGP');

-- The per-seller names went with 0163's one-time run.
DROP INDEX IF EXISTS public.seller_product_categories_name_key, public.seller_product_categories_source_key;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['store_stock_subscriptions', 'store_email_campaign_recipients', 'store_winback_sends'] LOOP
    EXECUTE format($f$ALTER TABLE public.%I ALTER COLUMN unsubscribe_token SET DEFAULT replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')$f$, t);
  END LOOP;
END $$;

-- 3. ---------------------------------------------------------------------------

DO $$ BEGIN EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'UTC'); END $$;
