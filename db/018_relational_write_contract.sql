-- Writes into normalized details originate from the root document writer or an audited restore.
CREATE FUNCTION se_detail_write_guard() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF pg_trigger_depth()<2 AND coalesce(current_setting('se.restoring',true),'')<>'on' AND coalesce(current_setting('se.migrating',true),'')<>'on' THEN RAISE EXCEPTION 'Use the transactional entity writer';END IF;
 IF TG_OP='DELETE' THEN RETURN OLD;END IF;
 IF TG_TABLE_NAME='order_part_requests' THEN IF NEW.supplier_link_id IS NOT NULL THEN
 SELECT supplier_id INTO NEW.supplier_id FROM workshop_suppliers WHERE tenant_id=NEW.tenant_id AND id=NEW.supplier_link_id;
 IF NEW.supplier_id IS NULL THEN RAISE EXCEPTION 'Historical supplier link outside this company';END IF;
 END IF;END IF;
 RETURN NEW;
END $$;
DO $$ DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['order_facts','order_issues','order_part_requests','order_authorizations','order_issue_decisions','quote_items','quote_issue_decisions','inventory_count_items','stock_model_compatibilities','profile_permission_grants','member_permission_grants','membership_offices'] LOOP
 EXECUTE format('CREATE TRIGGER se_detail_write_guard BEFORE INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION se_detail_write_guard()',t);
 END LOOP;END $$;
CREATE FUNCTION se_master_write_guard() RETURNS trigger LANGUAGE plpgsql AS $$ DECLARE c uuid;o uuid;BEGIN
 IF TG_OP='UPDATE' AND (NEW.id<>OLD.id OR NEW.tenant_id<>OLD.tenant_id OR NEW.business_code<>OLD.business_code) THEN RAISE EXCEPTION 'Master identity is immutable';END IF;
 IF TG_TABLE_NAME='dataset_offices' THEN
 SELECT company_id INTO c FROM dataset_ownership WHERE tenant_id=NEW.tenant_id;
 IF c IS NULL THEN NEW.company_office_id:=NULL;ELSE
 SELECT id INTO o FROM company_offices WHERE space_id=c AND lower(trim(name))=lower(trim(NEW.name)) ORDER BY active DESC,id LIMIT 1;
 IF o IS NULL THEN INSERT INTO company_offices(id,space_id,name) VALUES(gen_random_uuid(),c,NEW.name) RETURNING id INTO o;END IF;
 NEW.company_office_id:=o;END IF;
 END IF;RETURN NEW;END $$;
DO $$ DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['device_brands','device_models','part_definitions','dataset_offices','technician_resources'] LOOP
 EXECUTE format('CREATE TRIGGER se_master_write_guard BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION se_master_write_guard()',t);
 EXECUTE format('CREATE UNIQUE INDEX %I ON %I(tenant_id,business_code)','se_'||t||'_code',t);
 EXECUTE format('CREATE TRIGGER se_revision AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION se_data_changed()',t);
 END LOOP;END $$;
CREATE FUNCTION se_ownership_guard() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF NEW.tenant_id<>OLD.tenant_id OR NEW.company_id IS DISTINCT FROM OLD.company_id OR NEW.kind<>OLD.kind OR NEW.dataset_code<>OLD.dataset_code THEN RAISE EXCEPTION 'Dataset ownership is immutable';END IF;RETURN NEW;END $$;
CREATE TRIGGER se_ownership_guard BEFORE UPDATE ON dataset_ownership FOR EACH ROW EXECUTE FUNCTION se_ownership_guard();

DO $$ DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['device_brands','device_models','part_definitions','dataset_offices','technician_resources','supplier_directory','order_facts','order_issues','order_part_requests','order_authorizations','order_issue_decisions','quote_items','quote_issue_decisions','inventory_count_items','stock_model_compatibilities'] LOOP
 EXECUTE format('CREATE TRIGGER se_space_version_guard BEFORE INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION se_guard_space_version()',t);
 END LOOP;END $$;

CREATE FUNCTION se_audit_append_only() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Audit history is append-only';END $$;
CREATE TRIGGER se_audit_append_only BEFORE UPDATE OR DELETE ON audit_events FOR EACH ROW EXECUTE FUNCTION se_audit_append_only();

-- Prefix format is enforced in storage, not just in the interface.
DO $$ DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['device_brands','device_models','part_definitions','dataset_offices','technician_resources','supplier_directory','workshop_catalog','workshop_suppliers','customers','variants','sources','offers','purchases','sales','management_entries','work_orders','stock_batches','work_order_quotes','inventory_counts','stock_reorder_rules','work_order_parts','work_order_media','technical_cases','workshop_assessments'] LOOP
 EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I CHECK(business_code ~ %L)',t,'se_'||t||'_code_format','^(SE-EMP-[0-9]{6}|SE-TPL-[0-9]{9})-[A-Z]{2,3}-[0-9]{9}$');
 END LOOP;END $$;
