-- Admin approval for new titles.
-- Existing titles stay approved. New imports wait as "pending" until the admin adds them.
ALTER TABLE public.media_items
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'approved'
  CHECK (review_status IN ('pending', 'approved', 'rejected'));

CREATE INDEX IF NOT EXISTS media_items_review_idx
  ON public.media_items (review_status, first_imported_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.media_items TO authenticated;

CREATE OR REPLACE FUNCTION public.set_new_media_pending()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $fn$
BEGIN
  -- "request" imports were already approved by the admin.
  IF NEW.source IS DISTINCT FROM 'request' THEN
    NEW.review_status := 'pending';
    NEW.hidden := true;
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS media_items_new_pending ON public.media_items;
CREATE TRIGGER media_items_new_pending BEFORE INSERT ON public.media_items
  FOR EACH ROW EXECUTE FUNCTION public.set_new_media_pending();
