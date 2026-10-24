-- AlterTable
ALTER TABLE "Course"
ADD COLUMN "originalPrice" DECIMAL(10, 2),
    ADD COLUMN "discountPercent" INTEGER NOT NULL DEFAULT 0;
-- AddConstraint
ALTER TABLE "Course"
ADD CONSTRAINT "Course_discountPercent_check" CHECK (
        "discountPercent" >= 0
        AND "discountPercent" <= 100
    );