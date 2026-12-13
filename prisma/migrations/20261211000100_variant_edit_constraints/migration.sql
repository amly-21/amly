BEGIN;

ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_normalized_sku"
  CHECK (sku ~ '^[A-Z0-9][A-Z0-9_-]{0,63}$');

-- Allow swapping sizes or SKUs in one save while retaining uniqueness at commit.
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_sku_key"
  UNIQUE USING INDEX "ProductVariant_sku_key" DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_productId_grams_key"
  UNIQUE USING INDEX "ProductVariant_productId_grams_key" DEFERRABLE INITIALLY IMMEDIATE;

COMMIT;
