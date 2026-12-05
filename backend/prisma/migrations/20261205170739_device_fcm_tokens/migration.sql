-- CreateTable
CREATE TABLE "DeviceFcmToken" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "deviceId" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL DEFAULT 'android',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeviceFcmToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DeviceFcmToken_token_key" ON "DeviceFcmToken"("token");

-- CreateIndex
CREATE INDEX "DeviceFcmToken_userId_idx" ON "DeviceFcmToken"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "DeviceFcmToken_deviceId_platform_key" ON "DeviceFcmToken"("deviceId", "platform");

-- AddForeignKey
ALTER TABLE "DeviceFcmToken" ADD CONSTRAINT "DeviceFcmToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeviceFcmToken" ADD CONSTRAINT "DeviceFcmToken_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;
