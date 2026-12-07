-- GLOBETAILS CONTRACT MANAGER — initial schema (phase 1)
-- Additive only. No file/binary storage columns.
-- gen_random_uuid() is available in Postgres 13+ and PGlite without pgcrypto.

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cursor_sub text NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  display_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin', 'manager')),
  is_active boolean NOT NULL DEFAULT true,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE SEQUENCE contract_management_number_seq START 1;

CREATE TABLE contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  management_number text NOT NULL UNIQUE,
  title text NOT NULL,
  counterparty_name text NOT NULL,
  contract_type text,
  form text NOT NULL CHECK (form IN ('paper', 'electronic', 'hybrid')),
  status text NOT NULL CHECK (
    status IN (
      'drafting',
      'internal_review',
      'counterparty_review',
      'awaiting_seal',
      'signed',
      'ended'
    )
  ),
  signed_on date,
  start_on date,
  end_on date,
  auto_renew text NOT NULL DEFAULT 'unknown' CHECK (auto_renew IN ('yes', 'no', 'unknown')),
  renewal_period_months integer,
  notice_period_days integer,
  notice_deadline_on date,
  owner_user_id uuid REFERENCES users (id),
  notes text,
  is_sample boolean NOT NULL DEFAULT false,
  deleted_at timestamptz,
  created_by uuid REFERENCES users (id),
  updated_by uuid REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX contracts_active_end_on_idx ON contracts (deleted_at, end_on);
CREATE INDEX contracts_active_status_idx ON contracts (deleted_at, status);
CREATE INDEX contracts_active_notice_idx ON contracts (deleted_at, notice_deadline_on);
CREATE INDEX contracts_counterparty_idx ON contracts (counterparty_name);
CREATE INDEX contracts_sample_idx ON contracts (is_sample) WHERE is_sample = true;

CREATE TABLE contract_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES contracts (id) ON DELETE RESTRICT,
  location_kind text NOT NULL CHECK (location_kind IN ('electronic', 'paper')),
  -- electronic
  storage_type text,
  storage_url text,
  folder_name text,
  file_name text,
  e_contract_service_name text,
  service_management_number text,
  -- paper
  storage_place text,
  cabinet_number text,
  shelf_number text,
  file_number text,
  original_or_copy text CHECK (
    original_or_copy IS NULL OR original_or_copy IN ('original', 'copy')
  ),
  -- common
  notes text,
  is_primary boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX contract_locations_contract_idx ON contract_locations (contract_id, deleted_at);

CREATE TABLE contract_change_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES contracts (id),
  change_type text NOT NULL CHECK (
    change_type IN (
      'created',
      'updated',
      'status_changed',
      'renewed',
      'terminated',
      'location_changed',
      'restored',
      'soft_deleted'
    )
  ),
  summary text NOT NULL,
  before_json jsonb,
  after_json jsonb,
  changed_by uuid REFERENCES users (id),
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX contract_change_logs_contract_idx ON contract_change_logs (contract_id, changed_at DESC);

CREATE TABLE activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES users (id),
  actor_sub text,
  action text NOT NULL,
  entity_type text,
  entity_id uuid,
  ip text,
  meta_json jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX activity_logs_created_idx ON activity_logs (created_at DESC);
CREATE INDEX activity_logs_entity_idx ON activity_logs (entity_type, entity_id);

-- App settings (bootstrap flag, etc.)
CREATE TABLE app_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO app_settings (key, value) VALUES ('bootstrap_admin_claimed', 'false');
