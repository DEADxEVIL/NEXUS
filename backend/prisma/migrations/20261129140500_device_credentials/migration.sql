-- Additive migration: device-bound credential storage.
-- No data is dropped or rewritten. Existing rows remain valid (nullable columns).

ALTER TABLE "Device"
  ADD COLUMN "credentialHash" TEXT,
  ADD COLUMN "credentialIssuedAt" TIMESTAMP(3),
  ADD COLUMN "credentialExpiresAt" TIMESTAMP(3);

-- Verification lookups are by primary key (device id), so no extra index is required.
-- A partial index on active credentials would not be selective enough to justify it.