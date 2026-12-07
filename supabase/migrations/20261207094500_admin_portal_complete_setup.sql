-- Admin portal complete setup: landing page, client details, personal tokens,
-- connectors, custom MCP servers, custom AI agents.

-- ============ Landing page ============
CREATE TABLE IF NOT EXISTS public.landing_page_config (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  hero_badge text NOT NULL DEFAULT 'Restricted access',
  hero_title text NOT NULL DEFAULT 'A private portal for controlled case review.',
  hero_subtitle text NOT NULL DEFAULT 'Private case materials are not displayed on the public gateway. Authorized reviewers receive only the cases, documents, and actions assigned to their account.',
  primary_cta_label text NOT NULL DEFAULT 'Sign in securely',
  primary_cta_href text NOT NULL DEFAULT '/auth',
  secondary_cta_label text NOT NULL DEFAULT '',
  secondary_cta_href text NOT NULL DEFAULT '',
  feature_cards jsonb NOT NULL DEFAULT '[]'::jsonb,
  footer_text text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id)
);
ALTER TABLE public.landing_page_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY landing_page_public_read ON public.landing_page_config FOR SELECT USING (true);
CREATE POLICY landing_page_admin_write ON public.landing_page_config FOR ALL USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());
GRANT SELECT ON public.landing_page_config TO anon, authenticated;
GRANT INSERT, UPDATE ON public.landing_page_config TO authenticated;
INSERT INTO public.landing_page_config (id) VALUES (true) ON CONFLICT DO NOTHING;

-- ============ Client details ============
CREATE TABLE IF NOT EXISTS public.client_details (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text, email text, phone text, organization text, title text,
  address_line1 text, address_line2 text, city text, region text, postal_code text, country text,
  website text, notes text, preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.client_details ENABLE ROW LEVEL SECURITY;
CREATE POLICY client_details_self_read ON public.client_details FOR SELECT USING (user_id = auth.uid() OR is_admin_or_owner());
CREATE POLICY client_details_self_insert ON public.client_details FOR INSERT WITH CHECK (user_id = auth.uid() OR is_admin_or_owner());
CREATE POLICY client_details_self_update ON public.client_details FOR UPDATE USING (user_id = auth.uid() OR is_admin_or_owner()) WITH CHECK (user_id = auth.uid() OR is_admin_or_owner());
CREATE POLICY client_details_admin_delete ON public.client_details FOR DELETE USING (is_admin_or_owner());
GRANT SELECT, INSERT, UPDATE ON public.client_details TO authenticated;

-- ============ Personal tokens ============
CREATE TABLE IF NOT EXISTS public.personal_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  token_prefix text NOT NULL,
  token_hash text NOT NULL,
  scopes jsonb NOT NULL DEFAULT '[]'::jsonb,
  expires_at timestamptz,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.personal_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY personal_tokens_self_read ON public.personal_tokens FOR SELECT USING (user_id = auth.uid() OR is_admin_or_owner());
CREATE POLICY personal_tokens_admin_all ON public.personal_tokens FOR ALL USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());
GRANT SELECT ON public.personal_tokens TO authenticated;

CREATE OR REPLACE FUNCTION public.create_personal_token(
  token_name text, token_scopes jsonb DEFAULT '[]'::jsonb, expires_in_days integer DEFAULT 30
) RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  raw_token text;
  token_id uuid;
  prefix text;
  expires_at timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF coalesce(trim(token_name), '') = '' THEN RAISE EXCEPTION 'Token name required'; END IF;
  raw_token := 'mk_' || encode(gen_random_bytes(32), 'hex');
  prefix := left(raw_token, 12);
  expires_at := CASE WHEN expires_in_days IS NULL OR expires_in_days <= 0 THEN NULL ELSE now() + make_interval(days => expires_in_days) END;
  INSERT INTO public.personal_tokens (user_id, name, token_prefix, token_hash, scopes, expires_at)
  VALUES (auth.uid(), trim(token_name), prefix, encode(digest(raw_token, 'sha256'), 'hex'), coalesce(token_scopes, '[]'::jsonb), expires_at)
  RETURNING id INTO token_id;
  RETURN json_build_object('id', token_id, 'token', raw_token, 'prefix', prefix, 'expires_at', expires_at);
END; $$;
REVOKE ALL ON FUNCTION public.create_personal_token(text, jsonb, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_personal_token(text, jsonb, integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.revoke_personal_token(target_token_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  UPDATE public.personal_tokens SET revoked_at = now() WHERE id = target_token_id AND (user_id = auth.uid() OR is_admin_or_owner());
END; $$;
REVOKE ALL ON FUNCTION public.revoke_personal_token(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.revoke_personal_token(uuid) TO authenticated;

-- ============ Connectors ============
CREATE TABLE IF NOT EXISTS public.connectors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connector_key text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'apps',
  icon text,
  enabled boolean NOT NULL DEFAULT false,
  connection_status text NOT NULL DEFAULT 'not_connected' CHECK (connection_status IN ('not_connected','connected','error','authorization_required','disabled')),
  scopes jsonb NOT NULL DEFAULT '[]'::jsonb,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  secret_ref text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.connectors ENABLE ROW LEVEL SECURITY;
CREATE POLICY connectors_admin_all ON public.connectors FOR ALL USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.connectors TO authenticated;

INSERT INTO public.connectors (connector_key, name, description, category, scopes) VALUES
  ('github','GitHub','Repositories, issues, pull requests, actions','developer','["repo","read:user"]'),
  ('slack','Slack','Channels, messages, notifications','communication','["chat:write","channels:read"]'),
  ('gmail','Gmail','Email read, draft, send','communication','["gmail.readonly","gmail.send"]'),
  ('google_drive','Google Drive','Files, folders, documents','storage','["drive.readonly"]'),
  ('google_calendar','Google Calendar','Calendar events, scheduling','productivity','["calendar.events"]'),
  ('notion','Notion','Pages, databases, knowledge','knowledge','["read_content","update_content"]'),
  ('linear','Linear','Issues, projects, cycles','developer','["read","write"]'),
  ('sentry','Sentry','Errors, traces, releases','observability','["project:read","event:read"]'),
  ('supabase','Supabase','Database, auth, storage, edge functions','infrastructure','["database","storage"]'),
  ('cloudflare','Cloudflare','Workers, Pages, DNS, Zero Trust','infrastructure','["workers","pages","dns"]'),
  ('composio','Composio','1,000+ apps via Composio','integration','["all"]'),
  ('zapier','Zapier','10,000+ apps via Zapier','integration','["all"]'),
  ('discord','Discord','Bots, channels, messages','communication','["bot","messages.read"]'),
  ('microsoft_teams','Microsoft Teams','Teams channels, messages','communication','["Chat.Read","Chat.Write"]'),
  ('stripe','Stripe','Payments, customers, invoices','business','["read_write"]'),
  ('resend','Resend','Transactional email, templates','communication','["send","read"]'),
  ('openai','OpenAI','Models, embeddings, assistants','ai','["models","embeddings"]'),
  ('anthropic','Anthropic','Claude models','ai','["messages"]'),
  ('openrouter','OpenRouter','Multi-provider model routing','ai','["chat","models"]'),
  ('nvidia','NVIDIA NIM','GPU-accelerated inference','ai','["inference"]'),
  ('databricks','Databricks','Lakehouse, jobs, SQL','data','["sql","jobs"]'),
  ('jira','Jira','Issues, projects, sprints','developer','["read:jira-work","write:jira-work"]'),
  ('hubspot','HubSpot','CRM, contacts, deals','business','["crm.objects.contacts.read","crm.objects.contacts.write"]'),
  ('salesforce','Salesforce','CRM, accounts, leads','business','["api","refresh_token"]'),
  ('twilio','Twilio','SMS, voice, verification','communication','["messaging"]'),
  ('custom_webhook','Custom Webhook','Outbound webhooks','integration','["webhook"]')
ON CONFLICT (connector_key) DO NOTHING;

-- ============ Custom MCP servers ============
CREATE TABLE IF NOT EXISTS public.custom_mcp_servers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  server_url text,
  transport text NOT NULL DEFAULT 'http' CHECK (transport IN ('http','sse','stdio','websocket')),
  command text,
  args jsonb NOT NULL DEFAULT '[]'::jsonb,
  auth_type text NOT NULL DEFAULT 'none' CHECK (auth_type IN ('none','bearer','api_key','oauth','basic')),
  secret_ref text,
  scopes jsonb NOT NULL DEFAULT '[]'::jsonb,
  enabled boolean NOT NULL DEFAULT false,
  connection_status text NOT NULL DEFAULT 'not_connected' CHECK (connection_status IN ('not_connected','connected','error','authorization_required','disabled')),
  last_checked_at timestamptz,
  last_error text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.custom_mcp_servers ENABLE ROW LEVEL SECURITY;
CREATE POLICY custom_mcp_admin_all ON public.custom_mcp_servers FOR ALL USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.custom_mcp_servers TO authenticated;

-- ============ Custom AI agents ============
CREATE TABLE IF NOT EXISTS public.custom_ai_agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  instructions text NOT NULL DEFAULT '',
  model_provider text,
  model_name text,
  tools jsonb NOT NULL DEFAULT '[]'::jsonb,
  connector_ids uuid[] NOT NULL DEFAULT '{}',
  mcp_server_ids uuid[] NOT NULL DEFAULT '{}',
  knowledge_sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  skills jsonb NOT NULL DEFAULT '[]'::jsonb,
  temperature numeric,
  max_tokens integer,
  enabled boolean NOT NULL DEFAULT false,
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','team','client')),
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.custom_ai_agents ENABLE ROW LEVEL SECURITY;
CREATE POLICY custom_ai_agents_admin_all ON public.custom_ai_agents FOR ALL USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.custom_ai_agents TO authenticated;
