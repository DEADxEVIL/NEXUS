CREATE TYPE "VpnPeerStatus" AS ENUM (
    'PENDING',
    'ACTIVE',
    'REVOKED',
    'FAILED'
);

CREATE TABLE "VpnPeer" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "deviceId" UUID NOT NULL,
    "serverId" UUID NOT NULL,
    "publicKey" TEXT NOT NULL,
    "assignedAddress" TEXT,
    "status" "VpnPeerStatus" NOT NULL DEFAULT 'PENDING',
    "provisionedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VpnPeer_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "VpnPeer_publicKey_key"
ON "VpnPeer"("publicKey");

CREATE UNIQUE INDEX "VpnPeer_deviceId_serverId_key"
ON "VpnPeer"("deviceId", "serverId");

CREATE INDEX "VpnPeer_userId_status_idx"
ON "VpnPeer"("userId", "status");

CREATE INDEX "VpnPeer_serverId_status_idx"
ON "VpnPeer"("serverId", "status");

ALTER TABLE "VpnPeer"
ADD CONSTRAINT "VpnPeer_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "VpnPeer"
ADD CONSTRAINT "VpnPeer_deviceId_fkey"
FOREIGN KEY ("deviceId") REFERENCES "Device"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "VpnPeer"
ADD CONSTRAINT "VpnPeer_serverId_fkey"
FOREIGN KEY ("serverId") REFERENCES "VpnServer"("id")
ON DELETE CASCADE ON UPDATE CASCADE;