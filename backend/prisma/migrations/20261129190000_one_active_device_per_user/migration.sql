
CREATE UNIQUE INDEX "one_registered_device_per_user"
ON "Device" ("userId")
WHERE "status" IN (
    'PENDING',
    'ACTIVE',
    'TEMP_BANNED',
    'BLOCKED',
    'PERMANENTLY_BANNED'
);
