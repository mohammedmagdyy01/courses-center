-- CreateTable
CREATE TABLE "TrainerPaymentAccount" (
    "id" TEXT NOT NULL,
    "trainerId" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "label" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "accountName" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrainerPaymentAccount_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TrainerPaymentAccount_trainerId_isActive_idx" ON "TrainerPaymentAccount"("trainerId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "TrainerPaymentAccount_trainerId_method_key" ON "TrainerPaymentAccount"("trainerId", "method");

-- AddForeignKey
ALTER TABLE "TrainerPaymentAccount" ADD CONSTRAINT "TrainerPaymentAccount_trainerId_fkey" FOREIGN KEY ("trainerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
