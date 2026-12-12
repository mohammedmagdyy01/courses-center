ALTER TABLE "Payment"
ADD COLUMN "proofFingerprint" TEXT;

CREATE UNIQUE INDEX "Payment_proofFingerprint_key"
ON "Payment"("proofFingerprint");
