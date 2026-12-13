-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED');

-- CreateTable
CREATE TABLE "CustomerOrder" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "total" DECIMAL(14,2) NOT NULL,
    "payment" TEXT NOT NULL DEFAULT 'COD',
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "orderId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "titleFr" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "grams" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("orderId","variantId")
);

-- CreateIndex
CREATE UNIQUE INDEX "CustomerOrder_reference_key" ON "CustomerOrder"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerOrder_requestId_key" ON "CustomerOrder"("requestId");

-- CreateIndex
CREATE INDEX "CustomerOrder_createdAt_id_idx" ON "CustomerOrder"("createdAt", "id");

-- CreateIndex
CREATE INDEX "CustomerOrder_status_createdAt_id_idx" ON "CustomerOrder"("status", "createdAt", "id");

-- CreateIndex
CREATE INDEX "OrderItem_variantId_idx" ON "OrderItem"("variantId");

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "CustomerOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CustomerOrder" ADD CONSTRAINT "order_total_positive" CHECK ("total" > 0);
ALTER TABLE "OrderItem" ADD CONSTRAINT "order_item_values" CHECK ("quantity" BETWEEN 1 AND 20 AND "grams" > 0 AND "unitPrice" > 0);
