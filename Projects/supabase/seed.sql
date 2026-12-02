-- BorrowBox Stage 5A Initial Seed Data
-- Pilot College: PCCOE, Pune
-- Note: Do NOT invent official email domains. Leave `college_email_domains` empty until verified official domains are provided.

INSERT INTO public.categories (slug, label, display_order, is_active)
VALUES
  ('calculators', 'Calculators', 1, true),
  ('textbooks', 'Textbooks', 2, true),
  ('lab-gear', 'Lab Gear', 3, true),
  ('study-tech', 'Study Tech', 4, true),
  ('engineering', 'Engineering', 5, true),
  ('sports-rec', 'Sports & Rec', 6, true)
ON CONFLICT (slug) DO UPDATE
  SET label = EXCLUDED.label,
      display_order = EXCLUDED.display_order,
      is_active = EXCLUDED.is_active;

INSERT INTO public.colleges (
  slug,
  name,
  short_name,
  timezone,
  min_borrow_minutes,
  max_borrow_hours,
  campus_zones,
  is_active
)
VALUES (
  'pccoe-pune',
  'PCCOE, Pune',
  'PCCOE',
  'Asia/Kolkata',
  30,
  168,
  '[]'::jsonb,
  true
)
ON CONFLICT (slug) DO UPDATE
  SET name = EXCLUDED.name,
      short_name = EXCLUDED.short_name,
      timezone = EXCLUDED.timezone,
      min_borrow_minutes = EXCLUDED.min_borrow_minutes,
      max_borrow_hours = EXCLUDED.max_borrow_hours,
      is_active = EXCLUDED.is_active;

-- PENDING VERIFIED OFFICIAL DOMAINS FOR PCCOE, PUNE:
-- Once official domains are verified with college administration, insert them explicitly, e.g.:
-- INSERT INTO public.college_email_domains (college_id, domain, is_primary)
-- SELECT id, '<VERIFIED-OFFICIAL-DOMAIN>', true
-- FROM public.colleges
-- WHERE slug = 'pccoe-pune';
