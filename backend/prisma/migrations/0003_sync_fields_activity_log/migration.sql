CREATE TYPE "SyncStatus" AS ENUM ('idle', 'pending', 'failed');

ALTER TABLE "Task"
  ADD COLUMN "syncStatus" "SyncStatus" NOT NULL DEFAULT 'pending',
  ADD COLUMN "syncVersion" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "lastSyncError" TEXT;

CREATE INDEX "Task_userId_status_idx" ON "Task"("userId", "status");
CREATE INDEX "Task_userId_completedAt_idx" ON "Task"("userId", "completedAt");

CREATE TABLE "ActivityLog" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ActivityLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "ActivityLog_userId_createdAt_idx" ON "ActivityLog"("userId", "createdAt");
