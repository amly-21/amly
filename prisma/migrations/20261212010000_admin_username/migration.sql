BEGIN;
ALTER TABLE "Admin" ADD COLUMN "username" TEXT;
CREATE UNIQUE INDEX "Admin_username_key" ON "Admin"("username");

DO $$
DECLARE
  account RECORD;
  base TEXT;
  candidate TEXT;
  suffix INTEGER;
BEGIN
  FOR account IN SELECT id, email FROM "Admin" ORDER BY "createdAt", id LOOP
    base := left(regexp_replace(lower(split_part(account.email, '@', 1)), '[^a-z0-9._-]', '', 'g'), 32);
    IF length(base) < 3 THEN base := 'admin'; END IF;
    candidate := base;
    suffix := 1;
    WHILE EXISTS (SELECT 1 FROM "Admin" WHERE username = candidate) LOOP
      suffix := suffix + 1;
      candidate := left(base, 31 - length(suffix::text)) || '-' || suffix;
    END LOOP;
    UPDATE "Admin" SET username = candidate WHERE id = account.id;
  END LOOP;
END $$;

ALTER TABLE "Admin" ALTER COLUMN "username" SET NOT NULL,
  ADD CONSTRAINT "Admin_username_format" CHECK (username ~ '^[a-z0-9._-]{3,32}$');
COMMIT;
