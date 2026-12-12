CREATE TYPE "TrainerApplicationDemoAssetStatus" AS ENUM (
    'UPLOADING',
    'ACTIVE',
    'DELETE_PENDING',
    'DELETED'
);

ALTER TABLE "TrainerApplication"
    ADD COLUMN "professionalBio" TEXT,
    ADD COLUMN "linkedinUrl" VARCHAR(2048),
    ADD COLUMN "githubUrl" VARCHAR(2048),
    ADD COLUMN "websiteUrl" VARCHAR(2048),
    ADD COLUMN "teachingExperienceDuration" VARCHAR(100),
    ADD COLUMN "teachingExperienceDescription" TEXT,
    ADD COLUMN "expertise" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0,
    ALTER COLUMN "status" SET DEFAULT 'DRAFT';

CREATE TABLE "TrainerApplicationEducation" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "institution" VARCHAR(200) NOT NULL,
    "degree" VARCHAR(200) NOT NULL,
    "fieldOfStudy" VARCHAR(200),
    "graduationYear" INTEGER,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "TrainerApplicationEducation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TrainerApplicationWorkExperience" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "company" VARCHAR(200) NOT NULL,
    "position" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "startDate" DATE NOT NULL,
    "endDate" DATE,
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "TrainerApplicationWorkExperience_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TrainerApplicationPortfolio" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "projectUrl" VARCHAR(2048) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "TrainerApplicationPortfolio_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TrainerApplicationDemoAsset" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT,
    "publicId" TEXT NOT NULL,
    "status" "TrainerApplicationDemoAssetStatus" NOT NULL DEFAULT 'UPLOADING',
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "bytes" INTEGER,
    "format" VARCHAR(20),
    "durationSeconds" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TrainerApplicationDemoAsset_pkey" PRIMARY KEY ("id")
);

DROP INDEX "TrainerApplication_one_pending_per_user_idx";
CREATE UNIQUE INDEX "TrainerApplication_one_active_per_user_idx"
    ON "TrainerApplication"("userId")
    WHERE "status" IN ('DRAFT', 'PENDING');

CREATE INDEX "TrainerApplicationEducation_applicationId_sortOrder_idx"
    ON "TrainerApplicationEducation"("applicationId", "sortOrder");
CREATE INDEX "TrainerApplicationWorkExperience_applicationId_sortOrder_idx"
    ON "TrainerApplicationWorkExperience"("applicationId", "sortOrder");
CREATE INDEX "TrainerApplicationPortfolio_applicationId_sortOrder_idx"
    ON "TrainerApplicationPortfolio"("applicationId", "sortOrder");
CREATE UNIQUE INDEX "TrainerApplicationDemoAsset_publicId_key"
    ON "TrainerApplicationDemoAsset"("publicId");
CREATE INDEX "TrainerApplicationDemoAsset_applicationId_isCurrent_idx"
    ON "TrainerApplicationDemoAsset"("applicationId", "isCurrent");
CREATE INDEX "TrainerApplicationDemoAsset_status_updatedAt_idx"
    ON "TrainerApplicationDemoAsset"("status", "updatedAt");
CREATE UNIQUE INDEX "TrainerApplicationDemoAsset_one_current_per_application_idx"
    ON "TrainerApplicationDemoAsset"("applicationId")
    WHERE "isCurrent" = true AND "applicationId" IS NOT NULL;

ALTER TABLE "TrainerApplicationEducation"
    ADD CONSTRAINT "TrainerApplicationEducation_applicationId_fkey"
    FOREIGN KEY ("applicationId") REFERENCES "TrainerApplication"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TrainerApplicationWorkExperience"
    ADD CONSTRAINT "TrainerApplicationWorkExperience_applicationId_fkey"
    FOREIGN KEY ("applicationId") REFERENCES "TrainerApplication"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TrainerApplicationPortfolio"
    ADD CONSTRAINT "TrainerApplicationPortfolio_applicationId_fkey"
    FOREIGN KEY ("applicationId") REFERENCES "TrainerApplication"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TrainerApplicationDemoAsset"
    ADD CONSTRAINT "TrainerApplicationDemoAsset_applicationId_fkey"
    FOREIGN KEY ("applicationId") REFERENCES "TrainerApplication"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
