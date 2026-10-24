CREATE TYPE "TrainerApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TABLE "TrainerApplication" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "motivation" TEXT NOT NULL,
    "experience" TEXT,
    "status" "TrainerApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    CONSTRAINT "TrainerApplication_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TrainerApplication_userId_createdAt_idx" ON "TrainerApplication"("userId", "createdAt");
CREATE INDEX "TrainerApplication_status_createdAt_idx" ON "TrainerApplication"("status", "createdAt");
CREATE INDEX "TrainerApplication_reviewedById_idx" ON "TrainerApplication"("reviewedById");
CREATE UNIQUE INDEX "TrainerApplication_one_pending_per_user_idx" ON "TrainerApplication"("userId")
WHERE "status" = 'PENDING';
ALTER TABLE "TrainerApplication"
ADD CONSTRAINT "TrainerApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TrainerApplication"
ADD CONSTRAINT "TrainerApplication_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE
SET NULL ON UPDATE CASCADE;