CREATE TYPE "ProductCategory" AS ENUM ('AMLOU', 'HONEY', 'OIL');
ALTER TABLE "Product" ADD COLUMN category "ProductCategory" NOT NULL DEFAULT 'AMLOU',
  ADD COLUMN "localPhoto" TEXT;
ALTER TYPE "SizeUnit" ADD VALUE 'ML';
ALTER TABLE "OrderItem" ADD COLUMN "sizeUnit" "SizeUnit" NOT NULL DEFAULT 'G';
