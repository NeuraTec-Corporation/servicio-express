-- Replace the remaining polymorphic financial source with checked, scoped relationships.
ALTER TABLE workshop_ledger_links ADD COLUMN batch_id uuid,ADD COLUMN order_id uuid;
UPDATE workshop_ledger_links SET batch_id=CASE WHEN kind='receive' THEN source_id END,order_id=CASE WHEN kind='settle' THEN source_id END;
SET CONSTRAINTS ALL IMMEDIATE;
ALTER TABLE workshop_ledger_links
 ADD CONSTRAINT se_ledger_batch_scope FOREIGN KEY(tenant_id,batch_id) REFERENCES stock_batches(tenant_id,id) DEFERRABLE INITIALLY DEFERRED,
 ADD CONSTRAINT se_ledger_order_scope FOREIGN KEY(tenant_id,order_id) REFERENCES work_orders(tenant_id,id) DEFERRABLE INITIALLY DEFERRED,
 ADD CONSTRAINT se_ledger_typed_source CHECK((kind='receive' AND batch_id=source_id AND order_id IS NULL) OR(kind='settle' AND order_id=source_id AND batch_id IS NULL));
CREATE FUNCTION se_financial_source() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF TG_OP='UPDATE' AND(NEW.tenant_id<>OLD.tenant_id OR NEW.entry_id<>OLD.entry_id OR NEW.source_id<>OLD.source_id OR NEW.kind<>OLD.kind) THEN RAISE EXCEPTION 'Financial source identity is immutable';END IF;
 IF NEW.kind='receive' THEN NEW.batch_id:=NEW.source_id;NEW.order_id:=NULL;
 ELSIF NEW.kind='settle' THEN NEW.order_id:=NEW.source_id;NEW.batch_id:=NULL;
 ELSE RAISE EXCEPTION 'Unknown financial source kind';END IF;
 RETURN NEW;END $$;
CREATE TRIGGER se_financial_source BEFORE INSERT OR UPDATE ON workshop_ledger_links FOR EACH ROW EXECUTE FUNCTION se_financial_source();
