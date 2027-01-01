-- DropIndex
DROP INDEX "FeeInvoice_invoiceNumber_key";

-- DropIndex
DROP INDEX "FeePayment_receiptNumber_key";

-- AlterTable
ALTER TABLE "FeePayment" ADD COLUMN     "gatewayPaymentId" TEXT;

-- AlterTable
ALTER TABLE "PlatformInvoice" ADD COLUMN     "gatewayPaymentId" TEXT;

-- CreateTable
CREATE TABLE "NumberSequence" (
    "schoolId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "last" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "NumberSequence_pkey" PRIMARY KEY ("schoolId","kind","year")
);

-- CreateTable
CREATE TABLE "StoredFile" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT,
    "ownerId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoredFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StoredFile_key_key" ON "StoredFile"("key");

-- CreateIndex
CREATE INDEX "StoredFile_schoolId_idx" ON "StoredFile"("schoolId");

-- CreateIndex
CREATE INDEX "StoredFile_ownerId_idx" ON "StoredFile"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "FeeInvoice_schoolId_invoiceNumber_key" ON "FeeInvoice"("schoolId", "invoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "FeePayment_gatewayPaymentId_key" ON "FeePayment"("gatewayPaymentId");

-- CreateIndex
CREATE UNIQUE INDEX "FeePayment_schoolId_receiptNumber_key" ON "FeePayment"("schoolId", "receiptNumber");

-- CreateIndex
CREATE UNIQUE INDEX "PlatformInvoice_gatewayPaymentId_key" ON "PlatformInvoice"("gatewayPaymentId");

-- AddForeignKey
ALTER TABLE "NumberSequence" ADD CONSTRAINT "NumberSequence_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Existing data

-- Online payments already recorded: keep the Razorpay id where the database can enforce it.
-- If one was ever recorded twice, only the first record gets the id.
UPDATE "FeePayment" p
SET "gatewayPaymentId" = p."transactionRef"
WHERE p."paymentMethod" = 'ONLINE'
  AND p."transactionRef" LIKE 'pay\_%'
  AND p."id" = (
    SELECT f."id" FROM "FeePayment" f
    WHERE f."transactionRef" = p."transactionRef"
    ORDER BY f."createdAt", f."id"
    LIMIT 1
  );

-- Continue numbering after the highest number each school has used.
INSERT INTO "NumberSequence" ("schoolId", "kind", "year", "last")
SELECT "schoolId", "kind", "year", MAX("n")
FROM (
  SELECT "schoolId", 'INV' AS "kind", split_part("invoiceNumber", '-', 2)::int AS "year", split_part("invoiceNumber", '-', 3)::int AS "n"
  FROM "FeeInvoice" WHERE "invoiceNumber" ~ '^INV-\d{4}-\d{1,9}$'
  UNION ALL
  SELECT "schoolId", 'REC', split_part("receiptNumber", '-', 2)::int, split_part("receiptNumber", '-', 3)::int
  FROM "FeePayment" WHERE "receiptNumber" ~ '^REC-\d{4}-\d{1,9}$'
) used
GROUP BY "schoolId", "kind", "year";

-- A suspended student's sign-in is suspended too.
UPDATE "User" u SET "status" = s."status"
FROM "Student" s
WHERE s."userId" = u."id" AND s."status" <> 'ACTIVE' AND u."status" = 'ACTIVE';
