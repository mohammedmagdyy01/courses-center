/*
  Warnings:

  - Added the required column `payoutAccountLabel` to the `TrainerPayout` table without a default value. This is not possible if the table is not empty.
  - Added the required column `payoutDestination` to the `TrainerPayout` table without a default value. This is not possible if the table is not empty.
  - Added the required column `payoutMethod` to the `TrainerPayout` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "TrainerPayout" ADD COLUMN     "payoutAccountLabel" TEXT NOT NULL,
ADD COLUMN     "payoutDestination" TEXT NOT NULL,
ADD COLUMN     "payoutMethod" "PaymentMethod" NOT NULL;
