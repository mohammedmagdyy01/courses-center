-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "platformAccountLabel" TEXT,
ADD COLUMN     "platformAccountValue" TEXT,
ADD COLUMN     "platformPaymentMethod" "PaymentMethod";
