import { Prisma } from "@prisma/client";

export function calculatePaymentSplit(amount: Prisma.Decimal, commissionPercent: Prisma.Decimal) {
  const platformAmount = amount.mul(commissionPercent).div(100).toDecimalPlaces(2);
  return {
    platformAmount,
    trainerNetAmount: amount.minus(platformAmount),
  };
}