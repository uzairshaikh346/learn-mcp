-- Step 08: pgvector passages table (1024-dim bge-m3 embeddings) under forced RLS.

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS passages (
  id SERIAL PRIMARY KEY,
  org_id TEXT NOT NULL,
  source TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  embedding vector(1024) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_passages_org ON passages(org_id);

ALTER TABLE passages ENABLE ROW LEVEL SECURITY;
ALTER TABLE passages FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON passages;
CREATE POLICY tenant_isolation ON passages
  USING (org_id = NULLIF(current_setting('app.tenant_id', true), ''))
  WITH CHECK (org_id = NULLIF(current_setting('app.tenant_id', true), ''));

GRANT SELECT, INSERT, DELETE ON TABLE passages TO stockroom_connector;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO stockroom_connector;
