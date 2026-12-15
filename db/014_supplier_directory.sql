-- Additive master directory. Existing transactional names and prices are preserved.
CREATE TABLE supplier_directory (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL REFERENCES organizations,
 name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 160),
 contact text NOT NULL DEFAULT '',phone text NOT NULL DEFAULT '',email text NOT NULL DEFAULT '',
 website text NOT NULL DEFAULT '',notes text NOT NULL DEFAULT '',
 category text NOT NULL DEFAULT 'other' CHECK(category IN ('phones','parts','services','other')),
 pending boolean NOT NULL DEFAULT false,active boolean NOT NULL DEFAULT true,
 version integer NOT NULL DEFAULT 1,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX supplier_directory_name ON supplier_directory(tenant_id,lower(trim(name)));
INSERT INTO supplier_directory(tenant_id,name,pending)
SELECT tenant_id,min(trim(name)),bool_or(lower(name) LIKE '%identificar%' OR lower(name) LIKE '%pending%')
FROM (SELECT tenant_id,supplier AS name FROM sources UNION ALL SELECT tenant_id,supplier FROM offers
 UNION ALL SELECT tenant_id,supplier FROM purchases UNION ALL SELECT tenant_id,supplier FROM stock_batches
 UNION ALL SELECT tenant_id,supplier FROM management_entries UNION ALL SELECT tenant_id,name FROM workshop_suppliers) s
WHERE length(trim(name)) BETWEEN 1 AND 160 GROUP BY tenant_id,lower(trim(name));
CREATE FUNCTION se_register_supplier() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE supplier_name text;
BEGIN
 supplier_name:=trim(CASE WHEN TG_TABLE_NAME='workshop_suppliers' THEN to_jsonb(NEW)->>'name' ELSE to_jsonb(NEW)->>'supplier' END);
 IF length(supplier_name) BETWEEN 1 AND 160 THEN
  INSERT INTO supplier_directory(tenant_id,name,pending) VALUES(NEW.tenant_id,supplier_name,lower(supplier_name) LIKE '%identificar%' OR lower(supplier_name) LIKE '%pending%') ON CONFLICT(tenant_id,(lower(trim(name)))) DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['sources','offers','purchases','stock_batches','management_entries','workshop_suppliers'] LOOP
  EXECUTE format('CREATE TRIGGER se_register_supplier AFTER INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION se_register_supplier()',t);
 END LOOP;
END $$;
CREATE TRIGGER se_revision AFTER INSERT OR UPDATE OR DELETE ON supplier_directory FOR EACH ROW EXECUTE FUNCTION se_data_changed();
