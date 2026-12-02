-- Additive: existing spaces remain separate companies; no business records move.
CREATE TABLE business_groups(id uuid PRIMARY KEY,name text NOT NULL CHECK(length(name) BETWEEN 1 AND 160),created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE client_spaces ADD COLUMN group_id uuid REFERENCES business_groups;
INSERT INTO business_groups(id,name) SELECT id,name FROM client_spaces;
UPDATE client_spaces SET group_id=id;
ALTER TABLE client_spaces ALTER COLUMN group_id SET NOT NULL;
CREATE FUNCTION se_default_company_group() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.group_id IS NULL THEN
  INSERT INTO business_groups(id,name) VALUES(NEW.id,NEW.name) ON CONFLICT DO NOTHING;
  NEW.group_id:=NEW.id;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER se_company_group_default BEFORE INSERT ON client_spaces FOR EACH ROW EXECUTE FUNCTION se_default_company_group();
CREATE TABLE group_owners(group_id uuid NOT NULL REFERENCES business_groups,user_id uuid NOT NULL REFERENCES app_users,PRIMARY KEY(group_id,user_id));
INSERT INTO group_owners SELECT DISTINCT w.group_id,m.user_id FROM client_spaces w JOIN space_members m ON m.space_id=w.id WHERE m.role='owner';
CREATE TABLE company_offices(id uuid PRIMARY KEY,space_id uuid NOT NULL REFERENCES client_spaces,name text NOT NULL CHECK(length(name) BETWEEN 1 AND 160),active boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(space_id,name));
INSERT INTO company_offices(id,space_id,name) SELECT gen_random_uuid(),space_id,office FROM (SELECT space_id,office FROM space_members UNION SELECT w.id,data->>'office' FROM client_spaces w JOIN work_orders o ON o.tenant_id=w.active_tenant UNION SELECT w.id,office FROM client_spaces w JOIN stock_batches b ON b.tenant_id=w.active_tenant) x WHERE length(trim(coalesce(office,'')))>0;
INSERT INTO company_offices(id,space_id,name) SELECT gen_random_uuid(),w.id,'Principal' FROM client_spaces w WHERE NOT EXISTS(SELECT 1 FROM company_offices f WHERE f.space_id=w.id);
CREATE TABLE permission_profiles(id uuid PRIMARY KEY,space_id uuid NOT NULL REFERENCES client_spaces,name text NOT NULL CHECK(length(name) BETWEEN 1 AND 160),base_role text NOT NULL CHECK(base_role IN ('owner','manager','technician','staff')),permissions jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(permissions)='object'),version integer NOT NULL DEFAULT 1,UNIQUE(space_id,name),UNIQUE(space_id,id));
ALTER TABLE space_members ADD COLUMN profile_id uuid,ADD COLUMN permission_overrides jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(permission_overrides)='object'),ADD COLUMN offices jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(offices)='array'),ADD COLUMN access_version integer NOT NULL DEFAULT 1;
ALTER TABLE space_members ADD FOREIGN KEY(space_id,profile_id) REFERENCES permission_profiles(space_id,id);
UPDATE space_members SET offices=jsonb_build_array(office);
ALTER TABLE external_backups ADD COLUMN verification_attempted_at timestamptz;
CREATE INDEX se_backup_verification_queue ON external_backups(status,verification_attempted_at,copied_at) WHERE status='copied';
CREATE INDEX se_orders_phone ON work_orders(tenant_id,(data->>'customer_phone'));
CREATE INDEX se_orders_office_updated ON work_orders(tenant_id,(data->>'office'),updated_at DESC,id);
CREATE INDEX se_stock_office_created ON stock_batches(tenant_id,office,created_at DESC,id);
CREATE INDEX se_work_events_order_created ON work_order_events(tenant_id,order_id,created_at,id);
