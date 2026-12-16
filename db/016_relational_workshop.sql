-- Relational current-state tables; compatibility documents remain transactional snapshots.
SET LOCAL se.migrating='on';
CREATE TABLE workflow_stages(code text PRIMARY KEY);
INSERT INTO workflow_stages VALUES('received'),('diagnosis'),('repair'),('drying'),('assembly'),('repaired'),('pre_delivery'),('cleaning'),('testing'),('ready'),('front_desk'),('delivered');
CREATE TABLE order_facts(
 tenant_id uuid NOT NULL,order_id uuid NOT NULL,stage text NOT NULL REFERENCES workflow_stages,
 device_type text NOT NULL CHECK(device_type IN ('phone','tablet','laptop','desktop','other')),
 reported_fault text NOT NULL,diagnosis text NOT NULL,parts_state text NOT NULL,approval_state text NOT NULL,
 estimated_minutes integer CHECK(estimated_minutes>=0),tests_passed boolean NOT NULL,technical_closed boolean NOT NULL,
 closure_outcome text CHECK(closure_outcome IN ('repaired','unrepaired')),received_at timestamptz,
 PRIMARY KEY(tenant_id,order_id),FOREIGN KEY(tenant_id,order_id) REFERENCES work_orders(tenant_id,id) ON DELETE CASCADE
);
CREATE TABLE order_issues(
 tenant_id uuid NOT NULL,order_id uuid NOT NULL,id uuid NOT NULL,position integer NOT NULL CHECK(position>0),
 reported text NOT NULL,preliminary text NOT NULL,diagnosis text NOT NULL,solution text NOT NULL,
 requires_part boolean NOT NULL,evidence_required boolean NOT NULL,confirmed boolean NOT NULL,resolved boolean NOT NULL,final_diagnosis text NOT NULL,active boolean NOT NULL DEFAULT true,
 PRIMARY KEY(tenant_id,order_id,id),FOREIGN KEY(tenant_id,order_id) REFERENCES work_orders(tenant_id,id) ON DELETE CASCADE
);
CREATE TABLE order_part_requests(
 tenant_id uuid NOT NULL,order_id uuid NOT NULL,id uuid NOT NULL,issue_id uuid NOT NULL,
 description text NOT NULL,sku text NOT NULL,quantity integer NOT NULL CHECK(quantity>0),unit_cost numeric(14,2) NOT NULL CHECK(unit_cost>=0),currency text NOT NULL CHECK(currency~'^[A-Z]{3}$'),
 source text NOT NULL CHECK(source IN ('stock','supplier')),batch_id uuid,supplier_link_id uuid,supplier_id uuid,
 received_quantity integer NOT NULL CHECK(received_quantity>=0),nonconforming_quantity integer NOT NULL CHECK(nonconforming_quantity>=0),
 status text NOT NULL CHECK(status IN ('planned','ordered','partial','received','rejected','cancelled')),supplier_reference text NOT NULL,condition text NOT NULL,active boolean NOT NULL DEFAULT true,
 PRIMARY KEY(tenant_id,order_id,id),CHECK(received_quantity<=quantity),
 FOREIGN KEY(tenant_id,order_id,issue_id) REFERENCES order_issues(tenant_id,order_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(tenant_id,order_id) REFERENCES work_orders(tenant_id,id) ON DELETE CASCADE,
 FOREIGN KEY(tenant_id,batch_id) REFERENCES stock_batches(tenant_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(tenant_id,supplier_link_id) REFERENCES workshop_suppliers(tenant_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(tenant_id,supplier_id) REFERENCES supplier_directory(tenant_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE order_authorizations(
 tenant_id uuid NOT NULL,order_id uuid NOT NULL,quote_id uuid NOT NULL,plan_revision integer NOT NULL,
 shared_status text NOT NULL CHECK(shared_status IN ('approved','declined','pending')),
 PRIMARY KEY(tenant_id,order_id),FOREIGN KEY(tenant_id,order_id) REFERENCES work_orders(tenant_id,id) ON DELETE CASCADE,
 FOREIGN KEY(tenant_id,order_id,quote_id) REFERENCES work_order_quotes(tenant_id,order_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE order_issue_decisions(
 tenant_id uuid NOT NULL,order_id uuid NOT NULL,issue_id uuid NOT NULL,decision text NOT NULL CHECK(decision IN ('approved','declined','pending')),
 PRIMARY KEY(tenant_id,order_id,issue_id),FOREIGN KEY(tenant_id,order_id,issue_id) REFERENCES order_issues(tenant_id,order_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(tenant_id,order_id) REFERENCES order_authorizations(tenant_id,order_id) ON DELETE CASCADE
);
CREATE FUNCTION se_sync_order() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE d jsonb:=NEW.data;w jsonb:=coalesce(NEW.data->'workflow','{}');a jsonb;v jsonb;n integer:=0;s uuid;
BEGIN
 INSERT INTO order_facts VALUES(NEW.tenant_id,NEW.id,d->>'stage',d->>'device_type',d->>'reported_fault',coalesce(d->>'diagnosis',''),coalesce(d->>'parts_state','not_required'),coalesce(d->>'approval_state','pos'),(d->>'estimated_minutes')::int,coalesce((d->>'tests_passed')::boolean,false),coalesce((w->>'technical_closed')::boolean,false),w->>'closure_outcome',(w->>'received_at')::timestamptz)
 ON CONFLICT(tenant_id,order_id) DO UPDATE SET stage=EXCLUDED.stage,device_type=EXCLUDED.device_type,reported_fault=EXCLUDED.reported_fault,diagnosis=EXCLUDED.diagnosis,parts_state=EXCLUDED.parts_state,approval_state=EXCLUDED.approval_state,estimated_minutes=EXCLUDED.estimated_minutes,tests_passed=EXCLUDED.tests_passed,technical_closed=EXCLUDED.technical_closed,closure_outcome=EXCLUDED.closure_outcome,received_at=EXCLUDED.received_at;
 UPDATE order_issues SET active=false WHERE tenant_id=NEW.tenant_id AND order_id=NEW.id;
 FOR v IN SELECT value FROM jsonb_array_elements(coalesce(w->'issues','[]')) LOOP n:=n+1;
 INSERT INTO order_issues VALUES(NEW.tenant_id,NEW.id,(v->>'id')::uuid,n,v->>'reported',coalesce(v->>'preliminary',''),coalesce(v->>'diagnosis',''),coalesce(v->>'solution',''),coalesce((v->>'requires_part')::boolean,true),coalesce((v->>'evidence_required')::boolean,false),coalesce((v->>'confirmed')::boolean,false),coalesce((v->>'resolved')::boolean,false),coalesce(v->>'final_diagnosis',''),true)
 ON CONFLICT(tenant_id,order_id,id) DO UPDATE SET position=EXCLUDED.position,reported=EXCLUDED.reported,preliminary=EXCLUDED.preliminary,diagnosis=EXCLUDED.diagnosis,solution=EXCLUDED.solution,requires_part=EXCLUDED.requires_part,evidence_required=EXCLUDED.evidence_required,confirmed=EXCLUDED.confirmed,resolved=EXCLUDED.resolved,final_diagnosis=EXCLUDED.final_diagnosis,active=true;
 END LOOP;
 UPDATE order_part_requests SET active=false WHERE tenant_id=NEW.tenant_id AND order_id=NEW.id;
 FOR v IN SELECT value FROM jsonb_array_elements(coalesce(w->'requests','[]')) LOOP
 s:=NULL;IF v->>'supplier_id' IS NOT NULL THEN SELECT supplier_id INTO s FROM workshop_suppliers WHERE tenant_id=NEW.tenant_id AND id=(v->>'supplier_id')::uuid;IF s IS NULL THEN RAISE EXCEPTION 'Part request supplier is outside this company';END IF;END IF;
 INSERT INTO order_part_requests VALUES(NEW.tenant_id,NEW.id,(v->>'id')::uuid,(v->>'issue_id')::uuid,v->>'description',coalesce(v->>'sku',''),(v->>'quantity')::int,(v->>'unit_cost')::numeric,v->>'currency',v->>'source',(v->>'batch_id')::uuid,(v->>'supplier_id')::uuid,s,coalesce((v->>'received_quantity')::int,CASE WHEN v->>'status'='received' THEN (v->>'quantity')::int ELSE 0 END),coalesce((v->>'nonconforming_quantity')::int,0),coalesce(v->>'status','planned'),coalesce(v->>'supplier_reference',''),coalesce(v->>'condition','new'),true)
 ON CONFLICT(tenant_id,order_id,id) DO UPDATE SET issue_id=EXCLUDED.issue_id,description=EXCLUDED.description,sku=EXCLUDED.sku,quantity=EXCLUDED.quantity,unit_cost=EXCLUDED.unit_cost,currency=EXCLUDED.currency,source=EXCLUDED.source,batch_id=EXCLUDED.batch_id,supplier_link_id=EXCLUDED.supplier_link_id,supplier_id=EXCLUDED.supplier_id,received_quantity=EXCLUDED.received_quantity,nonconforming_quantity=EXCLUDED.nonconforming_quantity,status=EXCLUDED.status,supplier_reference=EXCLUDED.supplier_reference,condition=EXCLUDED.condition,active=true;
 END LOOP;
 DELETE FROM order_issue_decisions WHERE tenant_id=NEW.tenant_id AND order_id=NEW.id;
 a:=w->'authorization';
 IF a IS NOT NULL AND a<>'null'::jsonb THEN
 INSERT INTO order_authorizations VALUES(NEW.tenant_id,NEW.id,(a->>'quote_id')::uuid,(a->>'revision')::int,a->>'shared_status') ON CONFLICT(tenant_id,order_id) DO UPDATE SET quote_id=EXCLUDED.quote_id,plan_revision=EXCLUDED.plan_revision,shared_status=EXCLUDED.shared_status;
 FOR v IN SELECT value FROM jsonb_array_elements(coalesce(a->'items','[]')) LOOP INSERT INTO order_issue_decisions VALUES(NEW.tenant_id,NEW.id,(v->>'issue_id')::uuid,v->>'status');END LOOP;
 ELSE DELETE FROM order_authorizations WHERE tenant_id=NEW.tenant_id AND order_id=NEW.id;END IF;
 RETURN NEW;END $$;
CREATE TRIGGER se_sync_order AFTER INSERT OR UPDATE OF data ON work_orders FOR EACH ROW EXECUTE FUNCTION se_sync_order();
UPDATE work_orders SET data=data;
CREATE TABLE quote_items(
 tenant_id uuid NOT NULL,order_id uuid NOT NULL,quote_id uuid NOT NULL,line_no integer NOT NULL CHECK(line_no>0),description text NOT NULL,kind text NOT NULL CHECK(kind IN ('part','labor')),
 quantity integer NOT NULL CHECK(quantity>0),unit_cost numeric(14,2) NOT NULL CHECK(unit_cost>=0),markup_type text NOT NULL CHECK(markup_type IN ('fixed','percent')),markup_value numeric(14,2) NOT NULL,line_total numeric(18,2) NOT NULL CHECK(line_total>=0),
 batch_id uuid,request_id uuid,issue_id uuid,
 PRIMARY KEY(tenant_id,quote_id,line_no),FOREIGN KEY(tenant_id,order_id,quote_id) REFERENCES work_order_quotes(tenant_id,order_id,id) ON DELETE CASCADE,
 FOREIGN KEY(tenant_id,batch_id) REFERENCES stock_batches(tenant_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(tenant_id,order_id,request_id) REFERENCES order_part_requests(tenant_id,order_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(tenant_id,order_id,issue_id) REFERENCES order_issues(tenant_id,order_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE quote_issue_decisions(
 tenant_id uuid NOT NULL,order_id uuid NOT NULL,quote_id uuid NOT NULL,issue_id uuid NOT NULL,decision text NOT NULL CHECK(decision IN ('approved','declined','pending')),
 PRIMARY KEY(tenant_id,quote_id,issue_id),FOREIGN KEY(tenant_id,order_id,quote_id) REFERENCES work_order_quotes(tenant_id,order_id,id) ON DELETE CASCADE,
 FOREIGN KEY(tenant_id,order_id,issue_id) REFERENCES order_issues(tenant_id,order_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE FUNCTION se_sync_quote() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE v jsonb;n int:=0;price numeric;BEGIN
 DELETE FROM quote_items WHERE tenant_id=NEW.tenant_id AND quote_id=NEW.id;
 FOR v IN SELECT value FROM jsonb_array_elements(NEW.lines) LOOP n:=n+1;
 price:=CASE WHEN v->>'markup_type'='fixed' THEN (v->>'unit_cost')::numeric+(v->>'markup_value')::numeric ELSE round((v->>'unit_cost')::numeric*(1+(v->>'markup_value')::numeric/100),2) END;
 INSERT INTO quote_items VALUES(NEW.tenant_id,NEW.order_id,NEW.id,n,v->>'description',v->>'kind',(v->>'quantity')::int,(v->>'unit_cost')::numeric,v->>'markup_type',(v->>'markup_value')::numeric,round(price*(v->>'quantity')::int,2),(v->>'batch_id')::uuid,(v->>'request_id')::uuid,(v->>'issue_id')::uuid);
 END LOOP;
 DELETE FROM quote_issue_decisions WHERE tenant_id=NEW.tenant_id AND quote_id=NEW.id;
 FOR v IN SELECT value FROM jsonb_array_elements(coalesce(NEW.issue_authorization->'items','[]')) LOOP INSERT INTO quote_issue_decisions VALUES(NEW.tenant_id,NEW.order_id,NEW.id,(v->>'issue_id')::uuid,v->>'status');END LOOP;
 RETURN NEW;END $$;
CREATE TRIGGER se_sync_quote AFTER INSERT OR UPDATE OF lines,issue_authorization ON work_order_quotes FOR EACH ROW EXECUTE FUNCTION se_sync_quote();
UPDATE work_order_quotes SET lines=lines;
CREATE TABLE inventory_count_items(
 tenant_id uuid NOT NULL,count_id uuid NOT NULL,id uuid NOT NULL,line_no integer NOT NULL,part_id uuid NOT NULL,brand_id uuid,model_id uuid,batch_id uuid,batch_version integer,
 barcode text NOT NULL,sku text NOT NULL,quantity integer NOT NULL CHECK(quantity>=0),condition text NOT NULL,unit_cost numeric(14,2) CHECK(unit_cost>=0),currency text NOT NULL CHECK(currency~'^[A-Z]{3}$'),checked boolean NOT NULL,
 PRIMARY KEY(tenant_id,count_id,id),UNIQUE(tenant_id,count_id,line_no),FOREIGN KEY(tenant_id,count_id) REFERENCES inventory_counts(tenant_id,id) ON DELETE CASCADE,
 FOREIGN KEY(tenant_id,part_id) REFERENCES part_definitions(tenant_id,id),FOREIGN KEY(tenant_id,brand_id) REFERENCES device_brands(tenant_id,id),FOREIGN KEY(tenant_id,model_id) REFERENCES device_models(tenant_id,id),FOREIGN KEY(tenant_id,batch_id) REFERENCES stock_batches(tenant_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE FUNCTION se_sync_count() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE v jsonb;n int:=0;b uuid;BEGIN
 DELETE FROM inventory_count_items WHERE tenant_id=NEW.tenant_id AND count_id=NEW.id;
 FOR v IN SELECT value FROM jsonb_array_elements(NEW.lines) LOOP n:=n+1;b:=se_named_master(NEW.tenant_id,'brand',v->>'brand');
 INSERT INTO inventory_count_items VALUES(NEW.tenant_id,NEW.id,(v->>'id')::uuid,n,se_named_master(NEW.tenant_id,'part',v->>'part'),b,se_named_master(NEW.tenant_id,'model',v->>'model',b),(v->>'batch_id')::uuid,(v->>'batch_version')::int,coalesce(v->>'barcode',''),coalesce(v->>'sku',''),(v->>'quantity')::int,v->>'condition',(v->>'unit_cost')::numeric,v->>'currency',coalesce((v->>'checked')::boolean,false));END LOOP;RETURN NEW;END $$;
CREATE TRIGGER se_sync_count AFTER INSERT OR UPDATE OF lines ON inventory_counts FOR EACH ROW EXECUTE FUNCTION se_sync_count();
UPDATE inventory_counts SET lines=lines;
CREATE TABLE stock_model_compatibilities(tenant_id uuid NOT NULL,batch_id uuid NOT NULL,model_id uuid NOT NULL,PRIMARY KEY(tenant_id,batch_id,model_id),FOREIGN KEY(tenant_id,batch_id) REFERENCES stock_batches(tenant_id,id) ON DELETE CASCADE,FOREIGN KEY(tenant_id,model_id) REFERENCES device_models(tenant_id,id));
CREATE FUNCTION se_sync_compatibility() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE n text;BEGIN
 DELETE FROM stock_model_compatibilities WHERE tenant_id=NEW.tenant_id AND batch_id=NEW.id;
 FOR n IN SELECT jsonb_array_elements_text(NEW.compatible_models) LOOP IF trim(n)<>'' THEN INSERT INTO stock_model_compatibilities VALUES(NEW.tenant_id,NEW.id,se_named_master(NEW.tenant_id,'model',n,NEW.brand_id)) ON CONFLICT DO NOTHING;END IF;END LOOP;RETURN NEW;END $$;
CREATE TRIGGER se_sync_compatibility AFTER INSERT OR UPDATE OF compatible_models,brand,model ON stock_batches FOR EACH ROW EXECUTE FUNCTION se_sync_compatibility();
UPDATE stock_batches SET compatible_models=compatible_models;
ALTER TABLE work_order_media ADD CONSTRAINT se_media_issue_scope FOREIGN KEY(tenant_id,order_id,issue_id) REFERENCES order_issues(tenant_id,order_id,id) DEFERRABLE INITIALLY DEFERRED,ADD CONSTRAINT se_media_request_scope FOREIGN KEY(tenant_id,order_id,request_id) REFERENCES order_part_requests(tenant_id,order_id,id) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE permission_definitions(code text PRIMARY KEY,label_es text NOT NULL,label_en text NOT NULL);
CREATE TABLE role_permission_defaults(role text NOT NULL CHECK(role IN ('it','owner','manager','technician','staff')),permission text NOT NULL REFERENCES permission_definitions,allowed boolean NOT NULL,PRIMARY KEY(role,permission));
CREATE TABLE profile_permission_grants(space_id uuid NOT NULL,profile_id uuid NOT NULL,permission text NOT NULL REFERENCES permission_definitions,allowed boolean NOT NULL,PRIMARY KEY(space_id,profile_id,permission),FOREIGN KEY(space_id,profile_id) REFERENCES permission_profiles(space_id,id) ON DELETE CASCADE);
CREATE TABLE member_permission_grants(space_id uuid NOT NULL,user_id uuid NOT NULL,permission text NOT NULL REFERENCES permission_definitions,allowed boolean NOT NULL,PRIMARY KEY(space_id,user_id,permission),FOREIGN KEY(space_id,user_id) REFERENCES space_members(space_id,user_id) ON DELETE CASCADE);
ALTER TABLE company_offices ADD CONSTRAINT se_office_company_scope UNIQUE(space_id,id);
CREATE TABLE membership_offices(space_id uuid NOT NULL,user_id uuid NOT NULL,office_id uuid NOT NULL,is_primary boolean NOT NULL,PRIMARY KEY(space_id,user_id,office_id),FOREIGN KEY(space_id,user_id) REFERENCES space_members(space_id,user_id) ON DELETE CASCADE,FOREIGN KEY(space_id,office_id) REFERENCES company_offices(space_id,id));
CREATE FUNCTION se_sync_profile_permissions() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ BEGIN
 DELETE FROM profile_permission_grants WHERE space_id=NEW.space_id AND profile_id=NEW.id;
 INSERT INTO profile_permission_grants SELECT NEW.space_id,NEW.id,key,value::boolean FROM jsonb_each_text(NEW.permissions);RETURN NEW;END $$;
CREATE FUNCTION se_sync_member_permissions() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE n text;o uuid;BEGIN
 DELETE FROM member_permission_grants WHERE space_id=NEW.space_id AND user_id=NEW.user_id;
 INSERT INTO member_permission_grants SELECT NEW.space_id,NEW.user_id,key,value::boolean FROM jsonb_each_text(NEW.permission_overrides);
 DELETE FROM membership_offices WHERE space_id=NEW.space_id AND user_id=NEW.user_id;
 FOR n IN SELECT DISTINCT x FROM (SELECT jsonb_array_elements_text(NEW.offices) x UNION SELECT NEW.office) names WHERE trim(x)<>'' LOOP
 SELECT id INTO o FROM company_offices WHERE space_id=NEW.space_id AND lower(trim(name))=lower(trim(n)) ORDER BY active DESC,id LIMIT 1;
 IF o IS NULL THEN INSERT INTO company_offices(id,space_id,name) VALUES(gen_random_uuid(),NEW.space_id,trim(n)) RETURNING id INTO o;END IF;
 INSERT INTO membership_offices VALUES(NEW.space_id,NEW.user_id,o,lower(trim(n))=lower(trim(NEW.office))) ON CONFLICT DO NOTHING;
 END LOOP;RETURN NEW;END $$;
CREATE TRIGGER se_sync_profile_permissions AFTER INSERT OR UPDATE ON permission_profiles FOR EACH ROW EXECUTE FUNCTION se_sync_profile_permissions();
CREATE TRIGGER se_sync_member_permissions AFTER INSERT OR UPDATE ON space_members FOR EACH ROW EXECUTE FUNCTION se_sync_member_permissions();
-- Permission definitions/defaults and backfill are appended by the release generator.

INSERT INTO permission_definitions VALUES
('suppliers.read','Consultar proveedores','View suppliers'),
('suppliers.manage','Crear y corregir proveedores','Create and edit suppliers'),
('knowledge.read','Consultar conocimiento técnico','View technical knowledge'),
('knowledge.manage','Incorporar y revisar conocimiento','Import and review knowledge'),
('knowledge.assess','Evaluar y emitir proformas preliminares','Assess and issue preliminary estimates'),
('spaces.prepare','Preparar demo, cargar y recuperar versiones','Prepare demo, load and recover versions'),
('catalog.read','Consultar catálogo','View catalog'),
('catalog.import','Importar y publicar listas','Import and publish lists'),
('catalog.price','Modificar recargos','Edit markups'),
('management.read','Consultar dashboard gerencial','View management dashboard'),
('management.write','Registrar operaciones gerenciales','Record business operations'),
('workshop.read','Consultar taller y TV','View workshop and TV'),
('workshop.receive','Recibir y editar órdenes','Receive and edit orders'),
('workshop.technical','Diagnóstico y reparación','Diagnosis and repair'),
('inventory.read','Consultar inventario','View inventory'),
('inventory.manage','Administrar inventario y proveedores','Manage inventory and suppliers'),
('system.diagnostics','Consultar diagnóstico del sistema','View system diagnostics'),
('reports.read','Estadísticas del taller','Workshop statistics'),
('files.read','Consultar evidencias','View evidence'),
('files.write','Adjuntar evidencias','Attach evidence'),
('customers.read','Buscar clientes por teléfono','Find customers by phone'),
('backups.request','Solicitar respaldo externo','Request external backup'),
('recovery.export','Exportar respaldo cifrado','Export encrypted backup'),
('scope.all_offices','Ver todas las oficinas de esta empresa','View all offices in this company'),
('workshop.all_orders','Ver órdenes de otros técnicos de oficinas autorizadas','View other technicians in authorized offices');
INSERT INTO role_permission_defaults VALUES
('it','suppliers.read',true),
('it','suppliers.manage',true),
('it','knowledge.read',true),
('it','knowledge.manage',true),
('it','knowledge.assess',true),
('it','spaces.prepare',true),
('it','catalog.read',true),
('it','catalog.import',true),
('it','catalog.price',true),
('it','management.read',true),
('it','management.write',true),
('it','workshop.read',true),
('it','workshop.receive',true),
('it','workshop.technical',true),
('it','inventory.read',true),
('it','inventory.manage',true),
('it','system.diagnostics',true),
('it','reports.read',true),
('it','files.read',true),
('it','files.write',true),
('it','customers.read',true),
('it','backups.request',true),
('it','recovery.export',true),
('it','scope.all_offices',true),
('it','workshop.all_orders',true);
INSERT INTO role_permission_defaults VALUES
('owner','suppliers.read',true),
('owner','suppliers.manage',true),
('owner','knowledge.read',true),
('owner','knowledge.manage',true),
('owner','knowledge.assess',true),
('owner','spaces.prepare',true),
('owner','catalog.read',true),
('owner','catalog.import',true),
('owner','catalog.price',true),
('owner','management.read',true),
('owner','management.write',true),
('owner','workshop.read',true),
('owner','workshop.receive',true),
('owner','workshop.technical',true),
('owner','inventory.read',true),
('owner','inventory.manage',true),
('owner','system.diagnostics',true),
('owner','reports.read',true),
('owner','files.read',true),
('owner','files.write',true),
('owner','customers.read',true),
('owner','backups.request',true),
('owner','recovery.export',true),
('owner','scope.all_offices',true),
('owner','workshop.all_orders',true);
INSERT INTO role_permission_defaults VALUES
('manager','suppliers.read',true),
('manager','suppliers.manage',true),
('manager','knowledge.read',true),
('manager','knowledge.manage',true),
('manager','knowledge.assess',true),
('manager','spaces.prepare',true),
('manager','catalog.read',true),
('manager','catalog.import',true),
('manager','catalog.price',true),
('manager','management.read',true),
('manager','management.write',true),
('manager','workshop.read',true),
('manager','workshop.receive',true),
('manager','workshop.technical',true),
('manager','inventory.read',true),
('manager','inventory.manage',true),
('manager','system.diagnostics',true),
('manager','reports.read',true),
('manager','files.read',true),
('manager','files.write',true),
('manager','customers.read',true),
('manager','backups.request',true),
('manager','recovery.export',true),
('manager','scope.all_offices',true),
('manager','workshop.all_orders',true);
INSERT INTO role_permission_defaults VALUES
('technician','suppliers.read',true),
('technician','suppliers.manage',false),
('technician','knowledge.read',true),
('technician','knowledge.manage',true),
('technician','knowledge.assess',true),
('technician','spaces.prepare',false),
('technician','catalog.read',true),
('technician','catalog.import',false),
('technician','catalog.price',false),
('technician','management.read',false),
('technician','management.write',false),
('technician','workshop.read',true),
('technician','workshop.receive',true),
('technician','workshop.technical',true),
('technician','inventory.read',true),
('technician','inventory.manage',false),
('technician','system.diagnostics',false),
('technician','reports.read',true),
('technician','files.read',true),
('technician','files.write',true),
('technician','customers.read',true),
('technician','backups.request',false),
('technician','recovery.export',false),
('technician','scope.all_offices',false),
('technician','workshop.all_orders',false);
INSERT INTO role_permission_defaults VALUES
('staff','suppliers.read',true),
('staff','suppliers.manage',false),
('staff','knowledge.read',true),
('staff','knowledge.manage',false),
('staff','knowledge.assess',false),
('staff','spaces.prepare',false),
('staff','catalog.read',true),
('staff','catalog.import',false),
('staff','catalog.price',false),
('staff','management.read',false),
('staff','management.write',false),
('staff','workshop.read',true),
('staff','workshop.receive',true),
('staff','workshop.technical',false),
('staff','inventory.read',true),
('staff','inventory.manage',false),
('staff','system.diagnostics',false),
('staff','reports.read',true),
('staff','files.read',true),
('staff','files.write',true),
('staff','customers.read',true),
('staff','backups.request',false),
('staff','recovery.export',false),
('staff','scope.all_offices',false),
('staff','workshop.all_orders',false);
UPDATE permission_profiles SET permissions=permissions;
UPDATE space_members SET office=office;
