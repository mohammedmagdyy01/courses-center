ALTER TABLE "Course"
DROP CONSTRAINT IF EXISTS "Course_discountPercent_check";

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "Course"
    WHERE "discountPercent" < 0 OR "discountPercent" > 50
  ) THEN
    RAISE EXCEPTION 'Cannot add 0-50 discount constraint: Course.discountPercent contains out-of-range values';
  END IF;
END $$;

ALTER TABLE "Course"
ADD CONSTRAINT "Course_discountPercent_check"
CHECK ("discountPercent" >= 0 AND "discountPercent" <= 50);

CREATE INDEX IF NOT EXISTS "Payment_reviewedAt_idx" ON "Payment"("reviewedAt");
