-- 0201: Store categories up to five levels (ROADMAP.md F-125;
-- docs/superpowers/specs/2026-12-03-deep-store-categories-design.md).
--
-- 0171 allowed a main category and its sub-categories (two levels). The column
-- `seller_product_categories.parent_id`, its FK (ON DELETE SET NULL) and the
-- sibling-unique name index stay as they are; only the guard function changes.
--
-- The trigger `seller_product_categories_parent_guard` now enforces, on every
-- insert and on updates of parent_id / store_id / seller_id:
--   * a category is not its own parent and never sits inside itself;
--   * the parent is in the same store and of the same seller;
--   * the parent's level plus the levels of the moved branch is at most 5;
--   * a category that holds others can't move to another store/seller.
-- Errors are SQLSTATE 23514 (check_violation), as before. A change that sets a
-- parent takes a per-seller transaction lock first, so two moves at the same
-- moment can't build a loop or a sixth level between them.
--
-- Function body only: no row, column or index changes, idempotent. It is
-- strictly looser than 0171's for the two-level lists stores have today, and
-- code from before it shows a deeper category as a main one. Without it, the
-- code that ships with it answers "can't be moved there" past two levels.
-- Apply on staging, then production (owner approval), before or right after
-- deploying that code.
--
-- Rollback: re-run 0171's CREATE OR REPLACE FUNCTION. Deeper rows stay valid
-- until their parent is changed.

CREATE OR REPLACE FUNCTION public.seller_product_categories_parent_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  c_max_depth constant int := 5;
  v_parent record;
  v_level int;
  v_height int := 1;
  v_loop boolean;
BEGIN
  IF NEW.parent_id IS NOT NULL THEN
    IF NEW.parent_id = NEW.id THEN
      RAISE EXCEPTION 'seller_product_categories: % can''t be its own parent', NEW.id
        USING ERRCODE = 'check_violation';
    END IF;

    PERFORM pg_advisory_xact_lock(hashtextextended('seller_product_categories:' || NEW.seller_id::text, 0));

    SELECT p.id, p.seller_id, p.store_id INTO v_parent
    FROM seller_product_categories p
    WHERE p.id = NEW.parent_id
    FOR SHARE;

    IF NOT FOUND THEN
      -- The FK reports a missing parent; nothing more to check here.
      RETURN NEW;
    END IF;
    IF v_parent.seller_id <> NEW.seller_id OR v_parent.store_id IS DISTINCT FROM NEW.store_id THEN
      RAISE EXCEPTION 'seller_product_categories: parent % is in another store', NEW.parent_id
        USING ERRCODE = 'check_violation';
    END IF;

    -- The parent's level (1 = a main category), and whether this category is above it.
    WITH RECURSIVE up AS (
      SELECT c.id, c.parent_id, 1 AS step FROM seller_product_categories c WHERE c.id = NEW.parent_id
      UNION ALL
      SELECT c.id, c.parent_id, up.step + 1
      FROM up JOIN seller_product_categories c ON c.id = up.parent_id
      WHERE up.step <= c_max_depth
    )
    SELECT max(step), bool_or(id = NEW.id) INTO v_level, v_loop FROM up;
    IF v_loop THEN
      RAISE EXCEPTION 'seller_product_categories: % can''t sit inside itself', NEW.id
        USING ERRCODE = 'check_violation';
    END IF;

    -- The levels this category takes with everything inside it.
    IF TG_OP = 'UPDATE' THEN
      WITH RECURSIVE down AS (
        SELECT NEW.id AS id, 1 AS step
        UNION ALL
        SELECT c.id, down.step + 1
        FROM down JOIN seller_product_categories c ON c.parent_id = down.id
        WHERE down.step <= c_max_depth
      )
      SELECT max(step) INTO v_height FROM down;
    END IF;
    IF v_level + v_height > c_max_depth THEN
      RAISE EXCEPTION 'seller_product_categories: % would be deeper than % levels', NEW.id, c_max_depth
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE'
     AND (NEW.store_id IS DISTINCT FROM OLD.store_id OR NEW.seller_id IS DISTINCT FROM OLD.seller_id)
     AND EXISTS (SELECT 1 FROM seller_product_categories c WHERE c.parent_id = NEW.id) THEN
    RAISE EXCEPTION 'seller_product_categories: % holds other categories and can''t move to another store', NEW.id
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

-- The trigger itself is 0171's; made here only where it is missing.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'seller_product_categories_parent_guard'
      AND tgrelid = 'public.seller_product_categories'::regclass
  ) THEN
    CREATE TRIGGER seller_product_categories_parent_guard
      BEFORE INSERT OR UPDATE OF parent_id, store_id, seller_id ON public.seller_product_categories
      FOR EACH ROW EXECUTE FUNCTION public.seller_product_categories_parent_guard();
  END IF;
END $$;
