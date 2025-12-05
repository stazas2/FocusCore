-- AlterTable
ALTER TABLE "TelegramLink"
  ALTER COLUMN "telegramUsername" DROP NOT NULL,
  ADD COLUMN     "telegramId" TEXT,
  ADD COLUMN     "linkCode" TEXT,
  ADD COLUMN     "linkCodeExpiresAt" TIMESTAMP(3),
  ADD COLUMN     "botAccessToken" TEXT,
  ADD COLUMN     "lastPingAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "TelegramLink_telegramId_key" ON "TelegramLink"("telegramId");
CREATE UNIQUE INDEX IF NOT EXISTS "TelegramLink_linkCode_key" ON "TelegramLink"("linkCode");
CREATE UNIQUE INDEX IF NOT EXISTS "TelegramLink_botAccessToken_key" ON "TelegramLink"("botAccessToken");
