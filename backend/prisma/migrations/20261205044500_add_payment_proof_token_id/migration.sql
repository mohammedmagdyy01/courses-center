ALTER TABLE "Payment"
ADD COLUMN "proofTokenId" TEXT;

CREATE UNIQUE INDEX "Payment_proofTokenId_key"
ON "Payment"("proofTokenId");
