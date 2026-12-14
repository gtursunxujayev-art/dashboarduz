-- "Qayerdan": the channels a customer can come from, edited per workspace in Settings and picked on each new sale.

CREATE TABLE "sale_sources" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "sale_sources_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sale_sources_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "sale_sources_tenantId_name_key" ON "sale_sources"("tenantId", "name");
CREATE UNIQUE INDEX "sale_sources_tenantId_id_key" ON "sale_sources"("tenantId", "id");
CREATE INDEX "sale_sources_tenantId_isActive_sortOrder_idx" ON "sale_sources"("tenantId", "isActive", "sortOrder");

ALTER TABLE "sale_sources" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sale_sources_isolation_policy ON "sale_sources";
CREATE POLICY sale_sources_isolation_policy ON "sale_sources"
  FOR ALL
  USING ("tenantId"::uuid = app.current_tenant_id())
  WITH CHECK ("tenantId"::uuid = app.current_tenant_id());

-- Nullable: sales made before this column existed, and repayments, have no source.
ALTER TABLE "incomes" ADD COLUMN "saleSourceId" TEXT;
ALTER TABLE "incomes" ADD CONSTRAINT "incomes_saleSourceId_fkey"
  FOREIGN KEY ("saleSourceId") REFERENCES "sale_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "incomes_tenantId_saleSourceId_entryDate_idx" ON "incomes"("tenantId", "saleSourceId", "entryDate");
