import pg from "pg";

let pool;

export function getDatabaseUrl() {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }

  const host = process.env.DB_HOST;
  const user = process.env.DB_USER;
  const password = process.env.DB_PASSWORD;
  if (!host || !user || !password) {
    return null;
  }

  const port = process.env.DB_PORT || "5432";
  const database = process.env.DB_NAME || "ternigo";
  return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${database}`;
}

export function getPool() {
  const connectionString = getDatabaseUrl();
  if (!connectionString) {
    return null;
  }

  if (!pool) {
    const useSsl =
      process.env.DB_SSL === "true" ||
      process.env.NODE_ENV === "production" ||
      connectionString.includes("neon.tech");
    pool = new pg.Pool({
      connectionString,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    });
  }

  return pool;
}

export async function initDb() {
  const client = getPool();
  if (!client) {
    return;
  }

  await client.query(`
    CREATE TABLE IF NOT EXISTS journey_inquiries (
      id UUID PRIMARY KEY,
      destination TEXT NOT NULL,
      travel_style TEXT NOT NULL,
      duration TEXT NOT NULL,
      full_name TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    ALTER TABLE journey_inquiries ADD COLUMN IF NOT EXISTS full_name TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE journey_inquiries ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE journey_inquiries ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE journey_inquiries ADD COLUMN IF NOT EXISTS notes TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE journey_inquiries ADD COLUMN IF NOT EXISTS package_slug TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE journey_inquiries ADD COLUMN IF NOT EXISTS package_label TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE journey_inquiries ADD COLUMN IF NOT EXISTS itinerary_day_count INTEGER;
  `);
  await client.query(`
    ALTER TABLE journey_inquiries ADD COLUMN IF NOT EXISTS trip_context JSONB NOT NULL DEFAULT '{}'::jsonb;
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS site_config (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      password_hash TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
  `);

  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique
    ON users (LOWER(email))
    WHERE email <> '';
  `);

  await client.query(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_code TEXT;
  `);

  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS users_referral_code_unique
    ON users (referral_code)
    WHERE referral_code IS NOT NULL AND referral_code <> '';
  `);

  await client.query(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS referred_by_user_id UUID REFERENCES users(id);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS journey_bookings (
      id UUID PRIMARY KEY,
      destination_slug TEXT NOT NULL,
      destination_name TEXT NOT NULL,
      travel_style TEXT NOT NULL,
      duration TEXT NOT NULL,
      start_date DATE,
      travelers INTEGER NOT NULL,
      itinerary JSONB NOT NULL,
      contact JSONB NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    ALTER TABLE journey_bookings ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id);
  `);
  await client.query(`
    ALTER TABLE journey_bookings ADD COLUMN IF NOT EXISTS share_token TEXT UNIQUE;
  `);
  await client.query(`
    ALTER TABLE journey_bookings ADD COLUMN IF NOT EXISTS itinerary_meta JSONB NOT NULL DEFAULT '{}'::jsonb;
  `);
  await client.query(`
    ALTER TABLE journey_bookings ADD COLUMN IF NOT EXISTS finalized_at TIMESTAMPTZ;
  `);

  await client.query(`
    UPDATE journey_bookings
    SET share_token = gen_random_uuid()::text
    WHERE share_token IS NULL;
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_requests (
      id UUID PRIMARY KEY,
      request_number INTEGER NOT NULL,
      source_type TEXT NOT NULL,
      source_id UUID,
      booking_id UUID,
      status TEXT NOT NULL DEFAULT 'fresh',
      contact_name TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      contact_phone TEXT NOT NULL DEFAULT '',
      destination_label TEXT NOT NULL DEFAULT '',
      travel_style TEXT NOT NULL DEFAULT '',
      duration TEXT NOT NULL DEFAULT '',
      travelers INTEGER,
      start_date DATE,
      assigned_to TEXT NOT NULL DEFAULT '',
      requirements JSONB NOT NULL DEFAULT '{}'::jsonb,
      closure_reason TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      next_follow_up_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      status_changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS crm_requests_source_unique
    ON crm_requests (source_type, source_id)
    WHERE source_id IS NOT NULL;
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_request_events (
      id UUID PRIMARY KEY,
      request_id UUID NOT NULL REFERENCES crm_requests(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      from_status TEXT,
      to_status TEXT,
      action TEXT,
      message TEXT NOT NULL DEFAULT '',
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_request_events_request_id_idx
    ON crm_request_events (request_id, created_at DESC);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS deals (
      id UUID PRIMARY KEY,
      deal_number INTEGER NOT NULL,
      source_type TEXT NOT NULL,
      source_id UUID,
      inquiry_id UUID,
      booking_id UUID,
      status TEXT NOT NULL DEFAULT 'NEW_INGESTED',
      contact_name TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      contact_phone TEXT NOT NULL DEFAULT '',
      destination_label TEXT NOT NULL DEFAULT '',
      travel_style TEXT NOT NULL DEFAULT '',
      duration TEXT NOT NULL DEFAULT '',
      travelers INTEGER,
      departure_date DATE,
      assigned_to TEXT NOT NULL DEFAULT '',
      team_lead_id TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      snooze_note TEXT NOT NULL DEFAULT '',
      loss_reason TEXT NOT NULL DEFAULT '',
      requirements JSONB NOT NULL DEFAULT '{}'::jsonb,
      first_contact_made_at TIMESTAMPTZ,
      next_follow_up_at TIMESTAMPTZ,
      wake_up_date TIMESTAMPTZ,
      ingested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      sla_breach_count INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      status_changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS deals_source_unique
    ON deals (source_type, source_id)
    WHERE source_id IS NOT NULL;
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS deals_next_follow_up_idx
    ON deals (next_follow_up_at)
    WHERE next_follow_up_at IS NOT NULL;
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS deal_events (
      id UUID PRIMARY KEY,
      deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      from_status TEXT,
      to_status TEXT,
      message TEXT NOT NULL DEFAULT '',
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS deal_communications (
      id UUID PRIMARY KEY,
      deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
      channel TEXT NOT NULL DEFAULT 'call',
      direction TEXT NOT NULL DEFAULT 'outbound',
      note TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    ALTER TABLE deals ADD COLUMN IF NOT EXISTS sla_warning_at TIMESTAMPTZ;
  `);
  await client.query(`
    ALTER TABLE deals ADD COLUMN IF NOT EXISTS sla_first_touch_breached_at TIMESTAMPTZ;
  `);
  await client.query(`
    ALTER TABLE deals ADD COLUMN IF NOT EXISTS at_risk_at TIMESTAMPTZ;
  `);
  await client.query(`
    ALTER TABLE deals ADD COLUMN IF NOT EXISTS last_customer_activity_at TIMESTAMPTZ;
  `);
  await client.query(`
    ALTER TABLE deals ADD COLUMN IF NOT EXISTS package_slug TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE deals ADD COLUMN IF NOT EXISTS package_label TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE deals ADD COLUMN IF NOT EXISTS itinerary_day_count INTEGER;
  `);
  await client.query(`
    ALTER TABLE deals ADD COLUMN IF NOT EXISTS trip_context JSONB NOT NULL DEFAULT '{}'::jsonb;
  `);
  await client.query(`
    ALTER TABLE deals ADD COLUMN IF NOT EXISTS attribution JSONB NOT NULL DEFAULT '{}'::jsonb;
  `);

  await client.query(`
    ALTER TABLE deals ADD COLUMN IF NOT EXISTS lead_score_base INTEGER;
  `);
  await client.query(`
    ALTER TABLE deals ADD COLUMN IF NOT EXISTS lead_score_final INTEGER;
  `);
  await client.query(`
    ALTER TABLE deals ADD COLUMN IF NOT EXISTS lead_combo_flag TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE deals ADD COLUMN IF NOT EXISTS lead_tier TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE deals ADD COLUMN IF NOT EXISTS lead_sla TEXT NOT NULL DEFAULT '';
  `);

  await client.query(`
    ALTER TABLE journey_inquiries ADD COLUMN IF NOT EXISTS attribution JSONB NOT NULL DEFAULT '{}'::jsonb;
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS deal_proposals (
      id UUID PRIMARY KEY,
      deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
      version INTEGER NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL DEFAULT '',
      amount_paise INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL DEFAULT 'DRAFT',
      booking_id UUID,
      sent_at TIMESTAMPTZ,
      accepted_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS deal_proposals_deal_version_unique
    ON deal_proposals (deal_id, version);
  `);

  await client.query(`
    ALTER TABLE deal_proposals ADD COLUMN IF NOT EXISTS quote_number TEXT;
    ALTER TABLE deal_proposals ADD COLUMN IF NOT EXISTS cost_paise INTEGER;
    ALTER TABLE deal_proposals ADD COLUMN IF NOT EXISTS discount_percent NUMERIC(6,2);
    ALTER TABLE deal_proposals ADD COLUMN IF NOT EXISTS margin_percent NUMERIC(6,2);
    ALTER TABLE deal_proposals ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'none';
    ALTER TABLE deal_proposals ADD COLUMN IF NOT EXISTS approval_note TEXT NOT NULL DEFAULT '';
    ALTER TABLE deal_proposals ADD COLUMN IF NOT EXISTS frozen_at TIMESTAMPTZ;
    ALTER TABLE deal_proposals ADD COLUMN IF NOT EXISTS public_token TEXT;
    ALTER TABLE deal_proposals ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
    ALTER TABLE deal_proposals ADD COLUMN IF NOT EXISTS view_count INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE deal_proposals ADD COLUMN IF NOT EXISTS first_viewed_at TIMESTAMPTZ;
    ALTER TABLE deal_proposals ADD COLUMN IF NOT EXISTS last_viewed_at TIMESTAMPTZ;
    ALTER TABLE deal_proposals ADD COLUMN IF NOT EXISTS change_request_at TIMESTAMPTZ;
    ALTER TABLE deal_proposals ADD COLUMN IF NOT EXISTS change_request_note TEXT NOT NULL DEFAULT '';
  `);

  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS deal_proposals_public_token_unique
    ON deal_proposals (public_token)
    WHERE public_token IS NOT NULL;
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS deal_itinerary_options (
      id UUID PRIMARY KEY,
      deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
      booking_id UUID NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'DRAFT',
      package_slug TEXT NOT NULL DEFAULT '',
      package_label TEXT NOT NULL DEFAULT '',
      itinerary_day_count INTEGER,
      first_shared_at TIMESTAMPTZ,
      last_shared_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS deal_itinerary_options_deal_booking_unique
    ON deal_itinerary_options (deal_id, booking_id);
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS deal_itinerary_options_deal_id_idx
    ON deal_itinerary_options (deal_id, sort_order ASC);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS deal_payments (
      id UUID PRIMARY KEY,
      deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
      proposal_id UUID REFERENCES deal_proposals(id) ON DELETE SET NULL,
      amount_paise INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL DEFAULT 'PENDING',
      razorpay_payment_link_id TEXT NOT NULL DEFAULT '',
      payment_link_url TEXT NOT NULL DEFAULT '',
      paid_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS deal_payments_deal_id_idx ON deal_payments (deal_id);
  `);

  await client.query(`
    ALTER TABLE deal_payments ADD COLUMN IF NOT EXISTS receipt_number TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE deal_payments ADD COLUMN IF NOT EXISTS receipt_fy_year INTEGER;
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS trip_operations (
      id UUID PRIMARY KEY,
      op_number INTEGER NOT NULL,
      deal_id UUID NOT NULL UNIQUE REFERENCES deals(id) ON DELETE CASCADE,
      booking_id UUID,
      status TEXT NOT NULL DEFAULT 'C1_HANDOVER',
      assigned_ops TEXT NOT NULL DEFAULT '',
      contact_name TEXT NOT NULL DEFAULT '',
      destination_label TEXT NOT NULL DEFAULT '',
      departure_date DATE,
      travelers INTEGER,
      handover_notes TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      status_changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS trip_operation_events (
      id UUID PRIMARY KEY,
      trip_operation_id UUID NOT NULL REFERENCES trip_operations(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      from_status TEXT,
      to_status TEXT,
      message TEXT NOT NULL DEFAULT '',
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS trip_operation_events_op_id_idx
    ON trip_operation_events (trip_operation_id, created_at DESC);
  `);

  await client.query(`
    ALTER TABLE trip_operations ADD COLUMN IF NOT EXISTS ops_pipeline_status TEXT NOT NULL DEFAULT 'ITINERARY_ACCEPTED';
  `);
  await client.query(`
    ALTER TABLE trip_operations ADD COLUMN IF NOT EXISTS token_paid_paise INTEGER NOT NULL DEFAULT 0;
  `);
  await client.query(`
    ALTER TABLE trip_operations ADD COLUMN IF NOT EXISTS total_selling_paise INTEGER NOT NULL DEFAULT 0;
  `);
  await client.query(`
    ALTER TABLE trip_operations ADD COLUMN IF NOT EXISTS booking_confirmed_at TIMESTAMPTZ;
  `);
  await client.query(`
    ALTER TABLE trip_operations ADD COLUMN IF NOT EXISTS voucher_generated_at TIMESTAMPTZ;
  `);
  await client.query(`
    ALTER TABLE trip_operations ADD COLUMN IF NOT EXISTS ops_pipeline_changed_at TIMESTAMPTZ;
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS ops_tasks (
      id UUID PRIMARY KEY,
      trip_operation_id UUID NOT NULL REFERENCES trip_operations(id) ON DELETE CASCADE,
      task_type TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      due_at TIMESTAMPTZ,
      escalated_at TIMESTAMPTZ,
      assigned_to TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      completed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS ops_tasks_trip_status_due_idx
    ON ops_tasks (trip_operation_id, status, due_at);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS ops_installments (
      id UUID PRIMARY KEY,
      trip_operation_id UUID NOT NULL REFERENCES trip_operations(id) ON DELETE CASCADE,
      due_date DATE NOT NULL,
      amount_paise INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      payment_method TEXT NOT NULL DEFAULT '',
      paid_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    ALTER TABLE ops_installments ADD COLUMN IF NOT EXISTS receipt_number TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE ops_installments ADD COLUMN IF NOT EXISTS utr_reference TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE ops_installments ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'na';
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS journey_partner_lines (
      id UUID PRIMARY KEY,
      journey_id UUID NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
      deal_id UUID REFERENCES deals(id) ON DELETE SET NULL,
      category TEXT NOT NULL DEFAULT 'dmc',
      partner_name TEXT NOT NULL DEFAULT '',
      amount_paise INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'requested',
      voucher_ready_at TIMESTAMPTZ,
      notes TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS journey_partner_lines_journey_idx
    ON journey_partner_lines (journey_id, sort_order ASC);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_travel_partner_roster (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'dmc',
      destination_label TEXT NOT NULL DEFAULT '',
      contact_name TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      contract_status TEXT NOT NULL DEFAULT 'active',
      rating NUMERIC(4, 1),
      notes TEXT NOT NULL DEFAULT '',
      active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_travel_partner_roster_cat_idx
    ON crm_travel_partner_roster (category, destination_label);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_agents (
      id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL DEFAULT '',
      is_team_lead BOOLEAN NOT NULL DEFAULT false,
      is_active BOOLEAN NOT NULL DEFAULT true,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
  `);
  await client.query(`
    ALTER TABLE crm_agents ADD COLUMN IF NOT EXISTS max_active_leads INTEGER;
  `);
  await client.query(`
    ALTER TABLE crm_agents ADD COLUMN IF NOT EXISTS auto_assign_enabled BOOLEAN NOT NULL DEFAULT true;
  `);
  await client.query(`
    ALTER TABLE crm_agents ADD COLUMN IF NOT EXISTS weight INTEGER NOT NULL DEFAULT 1;
  `);
  await client.query(`
    ALTER TABLE crm_agents ADD COLUMN IF NOT EXISTS assignment_pool_id TEXT NOT NULL DEFAULT 'default';
  `);
  await client.query(`
    ALTER TABLE crm_agents ADD COLUMN IF NOT EXISTS allowed_destinations JSONB NOT NULL DEFAULT '[]'::jsonb;
  `);
  await client.query(`
    ALTER TABLE crm_agents ADD COLUMN IF NOT EXISTS excluded_destinations JSONB NOT NULL DEFAULT '[]'::jsonb;
  `);
  await client.query(`
    ALTER TABLE crm_agents ADD COLUMN IF NOT EXISTS allowed_lead_tiers JSONB NOT NULL DEFAULT '[]'::jsonb;
  `);
  await client.query(`
    ALTER TABLE crm_agents ADD COLUMN IF NOT EXISTS agent_level TEXT NOT NULL DEFAULT 'any';
  `);
  await client.query(`
    ALTER TABLE crm_agents ADD COLUMN IF NOT EXISTS locale TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE crm_agents ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE crm_agents ADD COLUMN IF NOT EXISTS shift_start TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE crm_agents ADD COLUMN IF NOT EXISTS shift_end TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE crm_agents ADD COLUMN IF NOT EXISTS ooo_from TIMESTAMPTZ;
  `);
  await client.query(`
    ALTER TABLE crm_agents ADD COLUMN IF NOT EXISTS ooo_to TIMESTAMPTZ;
  `);
  await client.query(`
    ALTER TABLE crm_agents ADD COLUMN IF NOT EXISTS backup_agent_id TEXT NOT NULL DEFAULT '';
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_assignment_pools (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL DEFAULT '',
      strategy TEXT,
      allowed_lead_tiers JSONB NOT NULL DEFAULT '[]'::jsonb,
      min_agent_level TEXT NOT NULL DEFAULT 'any',
      allowed_destinations JSONB NOT NULL DEFAULT '[]'::jsonb,
      is_active BOOLEAN NOT NULL DEFAULT true,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_round_robin_state (
      id TEXT PRIMARY KEY,
      last_index INTEGER NOT NULL DEFAULT 0
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_teams (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS travellers (
      id UUID PRIMARY KEY,
      legacy_deal_id UUID UNIQUE REFERENCES deals(id) ON DELETE SET NULL,
      owner_id TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL DEFAULT '',
      phone_e164 TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      whatsapp_opt_in BOOLEAN NOT NULL DEFAULT false,
      stage TEXT NOT NULL DEFAULT 'PRE_QUALIFIED',
      status TEXT NOT NULL DEFAULT 'Untouched',
      score INTEGER,
      next_follow_up_at TIMESTAMPTZ,
      first_contact_at TIMESTAMPTZ,
      lead_source TEXT NOT NULL DEFAULT '',
      source_class TEXT NOT NULL DEFAULT 'company',
      destination_label TEXT NOT NULL DEFAULT '',
      budget_band TEXT NOT NULL DEFAULT '',
      trip_summary TEXT NOT NULL DEFAULT '',
      version INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_by TEXT NOT NULL DEFAULT '',
      updated_by TEXT NOT NULL DEFAULT ''
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS travellers_owner_next_follow_up_idx
    ON travellers (owner_id, next_follow_up_at);
  `);

  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS travellers_phone_unique
    ON travellers (phone_e164) WHERE phone_e164 <> '';
  `);

  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS travellers_email_unique
    ON travellers (LOWER(email)) WHERE email <> '';
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS journeys (
      id UUID PRIMARY KEY,
      journey_number TEXT NOT NULL UNIQUE,
      traveller_id UUID NOT NULL REFERENCES travellers(id) ON DELETE CASCADE,
      legacy_deal_id UUID UNIQUE REFERENCES deals(id) ON DELETE SET NULL,
      owner_id TEXT NOT NULL DEFAULT '',
      destination_label TEXT NOT NULL DEFAULT '',
      journey_status TEXT NOT NULL DEFAULT 'Planning',
      departure_date DATE,
      return_date DATE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_quotes (
      id UUID PRIMARY KEY,
      deal_id UUID NOT NULL UNIQUE REFERENCES deals(id) ON DELETE CASCADE,
      journey_id UUID REFERENCES journeys(id) ON DELETE SET NULL,
      traveller_id UUID REFERENCES travellers(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_quote_versions (
      id UUID PRIMARY KEY,
      quote_id UUID NOT NULL REFERENCES crm_quotes(id) ON DELETE CASCADE,
      legacy_proposal_id UUID UNIQUE REFERENCES deal_proposals(id) ON DELETE SET NULL,
      version INTEGER NOT NULL,
      quote_number TEXT,
      title TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL DEFAULT '',
      amount_paise INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      cost_paise INTEGER,
      discount_percent NUMERIC(6,2),
      margin_percent NUMERIC(6,2),
      approval_status TEXT NOT NULL DEFAULT 'none',
      approval_note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'DRAFT',
      frozen_at TIMESTAMPTZ,
      sent_at TIMESTAMPTZ,
      accepted_at TIMESTAMPTZ,
      public_token TEXT,
      expires_at TIMESTAMPTZ,
      view_count INTEGER NOT NULL DEFAULT 0,
      first_viewed_at TIMESTAMPTZ,
      last_viewed_at TIMESTAMPTZ,
      change_request_at TIMESTAMPTZ,
      change_request_note TEXT NOT NULL DEFAULT '',
      booking_id UUID,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS crm_quote_versions_quote_version_unique
    ON crm_quote_versions (quote_id, version);
  `);

  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS crm_quote_versions_public_token_unique
    ON crm_quote_versions (public_token)
    WHERE public_token IS NOT NULL;
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_quote_versions_quote_id_idx
    ON crm_quote_versions (quote_id, version DESC);
  `);

  await client.query(`
    ALTER TABLE crm_quotes ADD COLUMN IF NOT EXISTS active_version_id UUID
      REFERENCES crm_quote_versions(id) ON DELETE SET NULL;
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_quote_options (
      id UUID PRIMARY KEY,
      quote_version_id UUID NOT NULL REFERENCES crm_quote_versions(id) ON DELETE CASCADE,
      option_code TEXT NOT NULL,
      deal_itinerary_option_id UUID REFERENCES deal_itinerary_options(id) ON DELETE SET NULL,
      booking_id UUID NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      package_label TEXT NOT NULL DEFAULT '',
      itinerary_day_count INTEGER,
      amount_paise INTEGER,
      cost_paise INTEGER,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_recommended BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (quote_version_id, option_code)
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_quote_options_version_idx
    ON crm_quote_options (quote_version_id, sort_order ASC);
  `);

  await client.query(`
    ALTER TABLE crm_quote_options ADD COLUMN IF NOT EXISTS margin_percent NUMERIC(6,2);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_quote_line_items (
      id UUID PRIMARY KEY,
      quote_version_id UUID NOT NULL REFERENCES crm_quote_versions(id) ON DELETE CASCADE,
      quote_option_id UUID REFERENCES crm_quote_options(id) ON DELETE CASCADE,
      booking_id UUID NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      day_number INTEGER,
      activity_key TEXT NOT NULL DEFAULT '',
      label TEXT NOT NULL DEFAULT '',
      cost_paise INTEGER,
      sell_paise INTEGER,
      margin_percent NUMERIC(6,2),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (quote_option_id, day_number, activity_key)
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_quote_line_items_version_idx
    ON crm_quote_line_items (quote_version_id, sort_order ASC);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS journey_portal_uploads (
      id UUID PRIMARY KEY,
      deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
      journey_id UUID REFERENCES journeys(id) ON DELETE SET NULL,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      document_type TEXT NOT NULL,
      storage_key TEXT NOT NULL,
      original_filename TEXT NOT NULL DEFAULT '',
      mime_type TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'submitted',
      reviewer_note TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS journey_portal_uploads_deal_doc_idx
    ON journey_portal_uploads (deal_id, document_type, created_at DESC);
  `);

  await client.query(`
    ALTER TABLE journey_portal_uploads
    ADD COLUMN IF NOT EXISTS ocr_status TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE journey_portal_uploads
    ADD COLUMN IF NOT EXISTS ocr_json JSONB NOT NULL DEFAULT '{}'::jsonb;
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS journey_daily_check_ins (
      id UUID PRIMARY KEY,
      journey_id UUID NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
      deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      check_in_date DATE NOT NULL,
      mood TEXT NOT NULL DEFAULT 'ok',
      note TEXT NOT NULL DEFAULT '',
      needs_help BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (journey_id, check_in_date)
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS journey_daily_check_ins_deal_date_idx
    ON journey_daily_check_ins (deal_id, check_in_date DESC);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_id_sequences (
      seq_key TEXT NOT NULL,
      seq_year INTEGER NOT NULL,
      last_value INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (seq_key, seq_year)
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_activities (
      id UUID PRIMARY KEY,
      traveller_id UUID NOT NULL REFERENCES travellers(id) ON DELETE CASCADE,
      journey_id UUID REFERENCES journeys(id) ON DELETE SET NULL,
      channel TEXT NOT NULL,
      direction TEXT NOT NULL DEFAULT 'outbound',
      outcome TEXT NOT NULL DEFAULT '',
      reason TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      author_id TEXT NOT NULL DEFAULT '',
      automated BOOLEAN NOT NULL DEFAULT false,
      status_before JSONB,
      status_after JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_activities_traveller_created_idx
    ON crm_activities (traveller_id, created_at DESC);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_tasks (
      id UUID PRIMARY KEY,
      task_type TEXT NOT NULL DEFAULT 'Follow-up',
      title TEXT NOT NULL,
      due_at TIMESTAMPTZ,
      reminder TEXT NOT NULL DEFAULT 'none',
      priority TEXT NOT NULL DEFAULT 'normal',
      owner_id TEXT NOT NULL DEFAULT '',
      traveller_id UUID REFERENCES travellers(id) ON DELETE SET NULL,
      journey_id UUID REFERENCES journeys(id) ON DELETE SET NULL,
      channel TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      cancel_reason TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      completed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_by TEXT NOT NULL DEFAULT '',
      updated_by TEXT NOT NULL DEFAULT ''
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_tasks_owner_due_idx
    ON crm_tasks (owner_id, status, due_at);
  `);

  await client.query(`
    ALTER TABLE travellers ADD COLUMN IF NOT EXISTS departure_date DATE;
  `);
  await client.query(`
    ALTER TABLE travellers ADD COLUMN IF NOT EXISTS travelers_count INTEGER;
  `);
  await client.query(`
    ALTER TABLE travellers ADD COLUMN IF NOT EXISTS decision_maker TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE travellers ADD COLUMN IF NOT EXISTS assignment_reason TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE travellers ADD COLUMN IF NOT EXISTS handoff_status TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE travellers ADD COLUMN IF NOT EXISTS handoff_to_id TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE travellers ADD COLUMN IF NOT EXISTS handoff_note TEXT NOT NULL DEFAULT '';
  `);
  await client.query(`
    ALTER TABLE travellers ADD COLUMN IF NOT EXISTS handoff_sent_at TIMESTAMPTZ;
  `);
  await client.query(`
    ALTER TABLE travellers ADD COLUMN IF NOT EXISTS handoff_accepted_at TIMESTAMPTZ;
  `);
  await client.query(`
    ALTER TABLE travellers ADD COLUMN IF NOT EXISTS handoff_rating INTEGER;
  `);
  await client.query(`
    ALTER TABLE travellers ADD COLUMN IF NOT EXISTS sla_warning_at TIMESTAMPTZ;
  `);
  await client.query(`
    ALTER TABLE travellers ADD COLUMN IF NOT EXISTS sla_first_touch_breached_at TIMESTAMPTZ;
  `);
  await client.query(`
    ALTER TABLE travellers ADD COLUMN IF NOT EXISTS sla_breach_count INTEGER NOT NULL DEFAULT 0;
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_audit_entries (
      id UUID PRIMARY KEY,
      actor_id TEXT NOT NULL DEFAULT '',
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      before_state JSONB,
      after_state JSONB,
      ip TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_audit_entity_idx
    ON crm_audit_entries (entity_type, entity_id, created_at DESC);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_assign_events (
      id UUID PRIMARY KEY,
      deal_id UUID REFERENCES deals(id) ON DELETE SET NULL,
      traveller_id UUID REFERENCES travellers(id) ON DELETE SET NULL,
      agent_id TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT '',
      reason TEXT NOT NULL DEFAULT '',
      rule_label TEXT NOT NULL DEFAULT '',
      destination_label TEXT NOT NULL DEFAULT '',
      lead_tier TEXT NOT NULL DEFAULT '',
      score INTEGER,
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_assign_events_created_idx
    ON crm_assign_events (created_at DESC);
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_assign_events_rule_day_idx
    ON crm_assign_events (rule_label, created_at DESC);
  `);

  await client.query(`
    ALTER TABLE crm_assign_events ADD COLUMN IF NOT EXISTS assign_latency_ms INTEGER;
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_reward_redemptions (
      id UUID PRIMARY KEY,
      username TEXT NOT NULL,
      reward_id TEXT NOT NULL,
      reward_title TEXT NOT NULL DEFAULT '',
      xp_spent INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'requested',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_reward_redemptions_user_idx
    ON crm_reward_redemptions (username, created_at DESC);
  `);

  await client.query(`
    ALTER TABLE crm_reward_redemptions ADD COLUMN IF NOT EXISTS fulfilled_by TEXT;
    ALTER TABLE crm_reward_redemptions ADD COLUMN IF NOT EXISTS fulfilled_at TIMESTAMPTZ;
    ALTER TABLE crm_reward_redemptions ADD COLUMN IF NOT EXISTS admin_note TEXT NOT NULL DEFAULT '';
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_reward_redemptions_status_idx
    ON crm_reward_redemptions (status, created_at DESC);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_automations (
      code TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      phase TEXT NOT NULL DEFAULT 'P1',
      stage_group TEXT NOT NULL DEFAULT '',
      schedule_kind TEXT NOT NULL DEFAULT 'every_tick',
      enabled BOOLEAN NOT NULL DEFAULT true,
      test_mode BOOLEAN NOT NULL DEFAULT false,
      implementation_status TEXT NOT NULL DEFAULT 'planned',
      config JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_automation_runs (
      id UUID PRIMARY KEY,
      automation_code TEXT NOT NULL REFERENCES crm_automations(code),
      idempotency_key TEXT,
      trigger_kind TEXT NOT NULL DEFAULT 'scheduled',
      status TEXT NOT NULL DEFAULT 'running',
      result JSONB,
      error_message TEXT NOT NULL DEFAULT '',
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      finished_at TIMESTAMPTZ,
      traveller_id UUID REFERENCES travellers(id) ON DELETE SET NULL
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_automation_runs_code_started_idx
    ON crm_automation_runs (automation_code, started_at DESC);
  `);

  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS crm_automation_runs_idempotency_unique
    ON crm_automation_runs (idempotency_key)
    WHERE idempotency_key IS NOT NULL AND status = 'succeeded';
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_message_templates (
      code TEXT PRIMARY KEY,
      channel TEXT NOT NULL DEFAULT 'whatsapp',
      name TEXT NOT NULL,
      body TEXT NOT NULL,
      whatsapp_approved BOOLEAN NOT NULL DEFAULT false,
      fallback_channel TEXT NOT NULL DEFAULT 'email',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_automation_pauses (
      automation_code TEXT NOT NULL REFERENCES crm_automations(code) ON DELETE CASCADE,
      scope_type TEXT NOT NULL,
      scope_id TEXT NOT NULL DEFAULT '',
      paused_until TIMESTAMPTZ,
      reason TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (automation_code, scope_type, scope_id)
    );
  `);

  await client.query(`
    INSERT INTO crm_teams (id, name)
    VALUES ('00000000-0000-4000-8000-000000000001', 'Default')
    ON CONFLICT (id) DO NOTHING;
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id UUID PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      is_super_admin BOOLEAN NOT NULL DEFAULT false,
      is_active BOOLEAN NOT NULL DEFAULT true,
      permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS admin_users_username_lower_unique
    ON admin_users (LOWER(username));
  `);

  await client.query(`
    ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS crm_role TEXT NOT NULL DEFAULT 'travel_expert';
  `);
  await client.query(`
    ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS team_id UUID REFERENCES crm_teams(id);
  `);
  await client.query(`
    ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS employment_type TEXT NOT NULL DEFAULT 'full_time';
  `);
  await client.query(`
    UPDATE admin_users SET team_id = '00000000-0000-4000-8000-000000000001'
    WHERE team_id IS NULL;
  `);
  await client.query(`
    UPDATE admin_users SET crm_role = 'admin' WHERE is_super_admin = true AND crm_role = 'travel_expert';
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS traveler_wallets (
      user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      balance_paise INTEGER NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS traveler_wallet_ledger (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      delta_paise INTEGER NOT NULL,
      balance_after_paise INTEGER NOT NULL,
      entry_type TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      booking_id UUID,
      admin_id TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS traveler_wallet_ledger_user_id_idx
    ON traveler_wallet_ledger (user_id, created_at DESC);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS traveler_notifications (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL DEFAULT 'general',
      title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      href TEXT,
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      read_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS traveler_notifications_user_created_idx
    ON traveler_notifications (user_id, created_at DESC);
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS traveler_notifications_user_unread_idx
    ON traveler_notifications (user_id) WHERE read_at IS NULL;
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_xp_ledger (
      id UUID PRIMARY KEY,
      username TEXT NOT NULL,
      event_type TEXT NOT NULL,
      points INTEGER NOT NULL,
      reference_id TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      reversed_at TIMESTAMPTZ
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_xp_ledger_username_created_idx
    ON crm_xp_ledger (username, created_at DESC);
  `);

  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS crm_xp_ledger_idempotency_unique
    ON crm_xp_ledger (username, event_type, reference_id)
    WHERE reference_id <> '' AND reversed_at IS NULL;
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_xp_totals (
      username TEXT PRIMARY KEY,
      total_xp INTEGER NOT NULL DEFAULT 0,
      level INTEGER NOT NULL DEFAULT 1,
      streak_days INTEGER NOT NULL DEFAULT 0,
      last_activity_date DATE,
      streak_paused_until DATE,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_incentive_plans (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      plan_type TEXT NOT NULL DEFAULT 'threshold_rate',
      config JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_incentive_accruals (
      id UUID PRIMARY KEY,
      username TEXT NOT NULL,
      journey_id UUID REFERENCES journeys(id) ON DELETE SET NULL,
      deal_id UUID,
      plan_id UUID REFERENCES crm_incentive_plans(id) ON DELETE SET NULL,
      amount_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
      margin_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      note TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_incentive_accruals_username_idx
    ON crm_incentive_accruals (username, status);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_journey_feedback (
      journey_id UUID PRIMARY KEY REFERENCES journeys(id) ON DELETE CASCADE,
      nps INTEGER,
      summary TEXT NOT NULL DEFAULT '',
      ratings JSONB NOT NULL DEFAULT '{}'::jsonb,
      next_trip_interest TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'staff',
      captured_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_journey_change_requests (
      id UUID PRIMARY KEY,
      journey_id UUID NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
      kind TEXT NOT NULL DEFAULT 'other',
      status TEXT NOT NULL DEFAULT 'open',
      title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL DEFAULT '',
      resolved_by TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_journey_change_requests_journey_idx
    ON crm_journey_change_requests (journey_id, created_at DESC);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_journey_trip_issues (
      id UUID PRIMARY KEY,
      issue_number TEXT NOT NULL UNIQUE,
      journey_id UUID NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
      category TEXT NOT NULL DEFAULT 'other',
      severity TEXT NOT NULL DEFAULT 'day_affected',
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      reported_via TEXT NOT NULL DEFAULT 'phone',
      partner_name TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      owner_id TEXT NOT NULL DEFAULT '',
      resolution TEXT NOT NULL DEFAULT '',
      timeline JSONB NOT NULL DEFAULT '[]'::jsonb,
      sla_due_at TIMESTAMPTZ,
      sla_met BOOLEAN,
      escalated_at TIMESTAMPTZ,
      resolved_at TIMESTAMPTZ,
      created_by TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_journey_trip_issues_journey_idx
    ON crm_journey_trip_issues (journey_id, created_at DESC);
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_journey_trip_issues_status_idx
    ON crm_journey_trip_issues (status, sla_due_at);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_journey_co_travellers (
      id UUID PRIMARY KEY,
      journey_id UUID NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
      display_name TEXT NOT NULL,
      relationship TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      passport_name TEXT NOT NULL DEFAULT '',
      date_of_birth DATE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS crm_journey_co_travellers_journey_idx
    ON crm_journey_co_travellers (journey_id, sort_order ASC);
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS crm_incentive_plan_approvals (
      id UUID PRIMARY KEY,
      plan_id UUID NOT NULL REFERENCES crm_incentive_plans(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending',
      proposed_by TEXT NOT NULL,
      approved_by TEXT NOT NULL DEFAULT '',
      proposed_config JSONB NOT NULL DEFAULT '{}'::jsonb,
      note TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      decided_at TIMESTAMPTZ
    );
  `);

  await client.query(`
    INSERT INTO crm_incentive_plans (id, name, status, plan_type, config)
    VALUES (
      '00000000-0000-4000-8000-000000000010',
      'Default TE threshold',
      'live',
      'threshold_rate',
      '{"marginThresholdPct":8,"ratePct":5,"payAfterTravel":true,"leadSourceRates":{"inbound":5,"referral":7}}'::jsonb
    )
    ON CONFLICT (id) DO NOTHING;
  `);
}

export async function checkDb() {
  const client = getPool();
  if (!client) {
    return "not_configured";
  }

  try {
    await client.query("SELECT 1");
    return "connected";
  } catch {
    return "error";
  }
}
