CREATE TABLE daily_health_reports(tenant_id uuid NOT NULL REFERENCES organizations,day date NOT NULL,report jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,day));
