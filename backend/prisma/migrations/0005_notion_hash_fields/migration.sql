-- AlterTable
ALTER TABLE "Task"
  ADD COLUMN     "notionLastHash" TEXT,
  ADD COLUMN     "notionLastEditedAt" TIMESTAMP(3);

ALTER TABLE "NotionIntegration"
  ADD COLUMN     "lastCursor" TEXT;
