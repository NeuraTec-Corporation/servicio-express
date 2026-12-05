CREATE TABLE technical_cases(id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES organizations,source_key text NOT NULL,content jsonb NOT NULL,review_state text NOT NULL DEFAULT 'draft' CHECK(review_state IN ('draft','reviewed','archived')),version integer NOT NULL DEFAULT 1,reviewed_by text,reviewed_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(tenant_id,source_key));
CREATE TABLE workshop_assessments(id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES organizations,order_id uuid NOT NULL REFERENCES work_orders,content jsonb NOT NULL,version integer NOT NULL DEFAULT 1,quote_id uuid REFERENCES work_order_quotes,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(tenant_id,order_id));
ALTER TABLE work_order_quotes ADD COLUMN proposal jsonb;
CREATE INDEX se_technical_cases_tenant_review ON technical_cases(tenant_id,review_state);
CREATE TRIGGER se_revision AFTER INSERT OR UPDATE OR DELETE ON technical_cases FOR EACH ROW EXECUTE FUNCTION se_data_changed();
CREATE TRIGGER se_revision AFTER INSERT OR UPDATE OR DELETE ON workshop_assessments FOR EACH ROW EXECUTE FUNCTION se_data_changed();
