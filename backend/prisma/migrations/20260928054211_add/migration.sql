-- CreateEnum
CREATE TYPE "TrainerPayoutStatus" AS ENUM ('AWAITING_CONFIRMATION', 'CONFIRMED');

-- AlterTable
ALTER TABLE "TrainerPayout" ADD COLUMN     "confirmationNote" TEXT,
ADD COLUMN     "status" "TrainerPayoutStatus" NOT NULL DEFAULT 'CONFIRMED',
ADD COLUMN     "trainerConfirmedAt" TIMESTAMP(3);
