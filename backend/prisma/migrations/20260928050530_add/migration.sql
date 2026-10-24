-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "commissionPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN     "platformAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "platformPaymentAccountId" TEXT,
ADD COLUMN     "trainerNetAmount" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "PlatformPaymentAccount" (
    "id" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "label" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "accountName" TEXT,
    "instructions" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformPaymentAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformSettings" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "commissionPercent" DECIMAL(5,2),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainerPayout" (
    "id" TEXT NOT NULL,
    "trainerId" TEXT NOT NULL,
    "payoutAccountId" TEXT,
    "amount" DECIMAL(10,2) NOT NULL,
    "transferReference" TEXT NOT NULL,
    "note" TEXT,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TrainerPayout_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlatformPaymentAccount_method_isActive_idx" ON "PlatformPaymentAccount"("method", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "TrainerPayout_transferReference_key" ON "TrainerPayout"("transferReference");

-- CreateIndex
CREATE INDEX "TrainerPayout_trainerId_paidAt_idx" ON "TrainerPayout"("trainerId", "paidAt");

-- CreateIndex
CREATE INDEX "TrainerPayout_reviewedById_idx" ON "TrainerPayout"("reviewedById");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_platformPaymentAccountId_fkey" FOREIGN KEY ("platformPaymentAccountId") REFERENCES "PlatformPaymentAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainerPayout" ADD CONSTRAINT "TrainerPayout_trainerId_fkey" FOREIGN KEY ("trainerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainerPayout" ADD CONSTRAINT "TrainerPayout_payoutAccountId_fkey" FOREIGN KEY ("payoutAccountId") REFERENCES "TrainerPaymentAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainerPayout" ADD CONSTRAINT "TrainerPayout_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
