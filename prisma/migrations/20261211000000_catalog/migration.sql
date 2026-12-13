-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SizeUnit" AS ENUM ('G', 'KG');

-- CreateTable
CREATE TABLE "Admin" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Admin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoginRate" (
    "key" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LoginRate_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "titleFr" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "descriptionFr" TEXT NOT NULL,
    "descriptionAr" TEXT NOT NULL,
    "status" "ProductStatus" NOT NULL DEFAULT 'DRAFT',
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductImage" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "secureUrl" TEXT NOT NULL,
    "publicId" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "altFr" TEXT NOT NULL,
    "altAr" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "primary" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ProductImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductVariant" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "sizeValue" DECIMAL(8,3) NOT NULL,
    "sizeUnit" "SizeUnit" NOT NULL,
    "grams" INTEGER NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "compareAtPrice" DECIMAL(10,2),
    "stock" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImageCleanup" (
    "publicId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "availableAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ImageCleanup_pkey" PRIMARY KEY ("publicId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Admin_email_key" ON "Admin"("email");

-- CreateIndex
CREATE INDEX "LoginRate_expiresAt_idx" ON "LoginRate"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");

-- CreateIndex
CREATE INDEX "Product_status_featured_createdAt_idx" ON "Product"("status", "featured", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProductImage_publicId_key" ON "ProductImage"("publicId");

-- CreateIndex
CREATE INDEX "ProductImage_productId_position_idx" ON "ProductImage"("productId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_sku_key" ON "ProductVariant"("sku");

-- CreateIndex
CREATE INDEX "ProductVariant_productId_active_idx" ON "ProductVariant"("productId", "active");

-- CreateIndex
CREATE INDEX "ProductVariant_active_stock_idx" ON "ProductVariant"("active", "stock");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_productId_grams_key" ON "ProductVariant"("productId", "grams");

-- CreateIndex
CREATE INDEX "ImageCleanup_availableAt_idx" ON "ImageCleanup"("availableAt");

-- AddForeignKey
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "Admin" ADD CONSTRAINT "Admin_normalized_email" CHECK (email = lower(btrim(email)));

ALTER TABLE "ProductVariant"
  ADD CONSTRAINT "ProductVariant_stock_range" CHECK (stock BETWEEN 0 AND 1000000),
  ADD CONSTRAINT "ProductVariant_positive_price" CHECK (price > 0),
  ADD CONSTRAINT "ProductVariant_compare_at_price" CHECK ("compareAtPrice" IS NULL OR "compareAtPrice" > price),
  ADD CONSTRAINT "ProductVariant_equivalent_weight" CHECK (
    grams BETWEEN 1 AND 1000000 AND
    grams = CASE WHEN "sizeUnit" = 'KG' THEN "sizeValue" * 1000 ELSE "sizeValue" END
  );

ALTER TABLE "ProductImage"
  ADD CONSTRAINT "ProductImage_dimensions" CHECK (width > 0 AND height > 0 AND position >= 0);
CREATE UNIQUE INDEX "ProductImage_single_primary" ON "ProductImage" ("productId") WHERE "primary";

-- Defer checking so the product and its variants can be created or edited in one transaction.
CREATE FUNCTION require_product_variant() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  product_id text;
BEGIN
  IF TG_TABLE_NAME = 'Product' THEN
    product_id := NEW.id;
  ELSE
    product_id := OLD."productId";
  END IF;
  PERFORM 1 FROM "Product" WHERE id = product_id FOR UPDATE;
  IF FOUND AND NOT EXISTS (SELECT 1 FROM "ProductVariant" WHERE "productId" = product_id) THEN
    RAISE EXCEPTION 'Product requires a variant' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "Product_require_variant"
  AFTER INSERT ON "Product" DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION require_product_variant();
CREATE CONSTRAINT TRIGGER "ProductVariant_require_variant"
  AFTER DELETE OR UPDATE OF "productId" ON "ProductVariant" DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION require_product_variant();
