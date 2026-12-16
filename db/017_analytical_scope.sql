-- Normalized analytic grains, company lineage and database row isolation.
CREATE VIEW analytics_datasets WITH(security_invoker=true) AS
SELECT d.tenant_id,d.company_id,c.code AS company_code,d.dataset_code,d.kind AS dataset_kind,
 w.name AS company_name,w.kind AS company_kind,w.phase,w.active_tenant=d.tenant_id AS is_active,
 CASE WHEN w.active_tenant=d.tenant_id THEN w.content_kind ELSE v.content_kind END AS content_kind
FROM dataset_ownership d LEFT JOIN client_spaces w ON w.id=d.company_id LEFT JOIN company_identifiers c ON c.company_id=d.company_id LEFT JOIN space_versions v ON v.tenant_id=d.tenant_id;
CREATE VIEW analytics_orders WITH(security_invoker=true) AS
SELECT d.*,w.id AS order_id,w.business_code AS order_code,w.public_code AS legacy_order_code,w.customer_id,w.created_at,w.updated_at,
 w.office_id,o.name AS office,w.technician_id,t.label AS technician,w.brand_id,b.name AS brand,w.model_id,m.name AS model,
 f.stage,f.device_type,f.parts_state,f.approval_state,f.estimated_minutes,f.tests_passed,f.technical_closed,f.closure_outcome,f.received_at
FROM work_orders w JOIN analytics_datasets d ON d.tenant_id=w.tenant_id JOIN order_facts f ON f.tenant_id=w.tenant_id AND f.order_id=w.id
LEFT JOIN dataset_offices o ON o.tenant_id=w.tenant_id AND o.id=w.office_id LEFT JOIN technician_resources t ON t.tenant_id=w.tenant_id AND t.id=w.technician_id LEFT JOIN device_brands b ON b.tenant_id=w.tenant_id AND b.id=w.brand_id LEFT JOIN device_models m ON m.tenant_id=w.tenant_id AND m.id=w.model_id;
CREATE VIEW analytics_current_orders WITH(security_invoker=true) AS SELECT * FROM analytics_orders WHERE is_active AND dataset_kind='company';
CREATE VIEW analytics_issue_facts WITH(security_invoker=true) AS SELECT o.company_id,o.company_code,o.dataset_code,o.tenant_id,o.order_id,o.order_code,o.office_id,o.technician_id,o.brand_id,o.model_id,o.is_active,o.content_kind,i.id AS issue_id,i.position,i.reported,i.confirmed,i.resolved,i.requires_part,i.active FROM analytics_orders o JOIN order_issues i ON i.tenant_id=o.tenant_id AND i.order_id=o.order_id;
CREATE VIEW analytics_quote_items WITH(security_invoker=true) AS
SELECT d.*,q.id AS quote_id,q.business_code AS quote_code,q.order_id,q.revision,q.currency,q.status,q.total AS quoted_total,q.proposal IS NOT NULL AS preliminary,
 i.line_no,i.description,i.kind,i.quantity,i.unit_cost,i.markup_type,i.markup_value,i.line_total,i.issue_id,i.request_id,i.batch_id
FROM work_order_quotes q JOIN analytics_datasets d ON d.tenant_id=q.tenant_id JOIN quote_items i ON i.tenant_id=q.tenant_id AND i.quote_id=q.id;
CREATE VIEW analytics_stock WITH(security_invoker=true) AS
SELECT d.*,s.id AS batch_id,s.business_code AS batch_code,s.office_id,o.name AS office,s.supplier_id,p.name AS supplier,s.brand_id,s.model_id,s.part_id,k.name AS part,
 s.currency,s.unit_cost,s.cost_known,s.origin,s.on_hand,s.reserved,s.ordered_quantity,s.received_quantity,s.cancelled,s.created_at
FROM stock_batches s JOIN analytics_datasets d ON d.tenant_id=s.tenant_id LEFT JOIN dataset_offices o ON o.tenant_id=s.tenant_id AND o.id=s.office_id LEFT JOIN supplier_directory p ON p.tenant_id=s.tenant_id AND p.id=s.supplier_id LEFT JOIN part_definitions k ON k.tenant_id=s.tenant_id AND k.id=s.part_id;
CREATE VIEW analytics_management WITH(security_invoker=true) AS
SELECT d.*,m.id AS entry_id,m.business_code AS entry_code,m.entry_type,m.category,m.occurred_on,m.office_id,m.supplier_id,m.technician_id,m.brand_id,m.model_id,m.part_id,m.quantity,m.unit_cost,m.unit_price,m.currency
FROM management_entries m JOIN analytics_datasets d ON d.tenant_id=m.tenant_id;
CREATE VIEW analytics_consumption WITH(security_invoker=true) AS
SELECT d.*,p.id AS allocation_id,p.business_code AS allocation_code,p.order_id,p.batch_id,p.state,p.quantity,p.unit_cost,p.currency,p.created_at,p.updated_at
FROM work_order_parts p JOIN analytics_datasets d ON d.tenant_id=p.tenant_id;
CREATE VIEW analytics_effective_permissions WITH(security_invoker=true) AS
SELECT m.space_id,m.user_id,m.role,m.profile_id,p.code AS permission,coalesce(x.allowed,g.allowed,r.allowed,false) AS allowed
FROM space_members m CROSS JOIN permission_definitions p LEFT JOIN permission_profiles f ON f.space_id=m.space_id AND f.id=m.profile_id
LEFT JOIN role_permission_defaults r ON r.role=coalesce(f.base_role,m.role) AND r.permission=p.code
LEFT JOIN profile_permission_grants g ON g.space_id=m.space_id AND g.profile_id=m.profile_id AND g.permission=p.code
LEFT JOIN member_permission_grants x ON x.space_id=m.space_id AND x.user_id=m.user_id AND x.permission=p.code;
CREATE FUNCTION se_scope_allows(t uuid,writing boolean DEFAULT false) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT t=ANY(coalesce(nullif(current_setting(CASE WHEN writing THEN 'se.write_tenants' ELSE 'se.read_tenants' END,true),''),'{}')::uuid[])
$$;
CREATE FUNCTION se_install_company_policy(t text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN
 IF t !~ '^[a-z][a-z0-9_]+$' OR NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=t AND column_name='tenant_id') THEN RAISE EXCEPTION 'Company table required';END IF;
 EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('CREATE POLICY se_read ON %I FOR SELECT USING (se_scope_allows(tenant_id,false))',t);
 EXECUTE format('CREATE POLICY se_insert ON %I FOR INSERT WITH CHECK (se_scope_allows(tenant_id,true))',t);
 EXECUTE format('CREATE POLICY se_update ON %I FOR UPDATE USING (se_scope_allows(tenant_id,true)) WITH CHECK (se_scope_allows(tenant_id,true))',t);
 EXECUTE format('CREATE POLICY se_delete ON %I FOR DELETE USING (se_scope_allows(tenant_id,true))',t);
END $$;
DO $$ DECLARE t text;BEGIN
 FOR t IN SELECT table_name FROM information_schema.columns WHERE table_schema='public' AND column_name='tenant_id' AND table_name NOT IN ('app_users','app_sessions','backup_agents','app_data_revision','dataset_ownership','login_attempts') AND table_name IN (SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE') LOOP PERFORM se_install_company_policy(t);END LOOP;
END $$;
-- Normalized detail tables are maintained by SECURITY DEFINER triggers, not edited independently.
CREATE TABLE relational_contract(version text PRIMARY KEY,description text NOT NULL,installed_at timestamptz NOT NULL DEFAULT now());
INSERT INTO relational_contract VALUES('enterprise-v1','UUID keys; company business codes; scoped references; transactional normalized detail; RLS-scoped runtime',now());
