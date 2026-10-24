-- DropIndex
DROP INDEX "TrainerPaymentAccount_trainerId_method_key";

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "paymentAccountId" TEXT;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_paymentAccountId_fkey" FOREIGN KEY ("paymentAccountId") REFERENCES "TrainerPaymentAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;
