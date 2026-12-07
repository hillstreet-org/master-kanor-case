export const APEX_ORIGIN = "https://masterkanorcase.online";
export const APP_ORIGIN = "https://app.masterkanorcase.online";
export const ADMIN_ORIGIN = "https://admin.masterkanorcase.online";
export const AUTH_ORIGIN = "https://auth.masterkanorcase.online";
export const API_ORIGIN = "https://api.masterkanorcase.online";
export const MCP_ORIGIN = "https://mcp.masterkanorcase.online";
export const DOCS_ORIGIN = "https://docs.masterkanorcase.online";
export const STATUS_ORIGIN = "https://status.masterkanorcase.online";
export const SUPABASE_PROJECT_URL = "https://bftywnjdjyooyrbqahul.supabase.co";

export type HostKind =
  | "apex"
  | "app"
  | "admin"
  | "auth"
  | "api"
  | "mcp"
  | "docs"
  | "status"
  | "hooks"
  | "unknown";

export function classifyHost(hostname: string): HostKind {
  const host = hostname.toLowerCase().split(":")[0];
  switch (host) {
    case "masterkanorcase.online":
    case "www.masterkanorcase.online":
      return "apex";
    case "app.masterkanorcase.online":
      return "app";
    case "admin.masterkanorcase.online":
      return "admin";
    case "auth.masterkanorcase.online":
      return "auth";
    case "api.masterkanorcase.online":
      return "api";
    case "mcp.masterkanorcase.online":
      return "mcp";
    case "docs.masterkanorcase.online":
      return "docs";
    case "status.masterkanorcase.online":
      return "status";
    case "hooks.masterkanorcase.online":
      return "hooks";
    default:
      return "unknown";
  }
}

/** Returned when a request on the auth host must land on the canonical apex. */
export function authHostRedirect(pathname: string, search: string): string {
  const path = pathname === "/" ? "/login" : pathname;
  return `${APEX_ORIGIN}${path}${search}`;
}

const agentAuth = {
  skill: `${APEX_ORIGIN}/auth.md`,
  register_uri: `${SUPABASE_PROJECT_URL}/auth/v1/signup`,
  claim_uri: `${APEX_ORIGIN}/auth.md`,
  identity_types_supported: ["anonymous"],
  anonymous: {
    credential_types_supported: ["bearer"],
    claim_uri: `${APEX_ORIGIN}/auth.md`,
  },
};

export function openIdConfiguration() {
  return {
    issuer: APEX_ORIGIN,
    authorization_endpoint: `${SUPABASE_PROJECT_URL}/auth/v1/oauth/authorize`,
    token_endpoint: `${SUPABASE_PROJECT_URL}/auth/v1/oauth/token`,
    jwks_uri: `${SUPABASE_PROJECT_URL}/auth/v1/.well-known/jwks.json`,
    userinfo_endpoint: `${SUPABASE_PROJECT_URL}/auth/v1/oauth/userinfo`,
    revocation_endpoint: `${SUPABASE_PROJECT_URL}/auth/v1/logout`,
    scopes_supported: ["openid", "profile", "email", "phone", "offline_access"],
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256", "plain"],
    subject_types_supported: ["public"],
    id_token_signing_alg_values_supported: ["RS256", "HS256", "ES256"],
    agent_auth: agentAuth,
  };
}

export function oauthAuthorizationServer() {
  return {
    issuer: APEX_ORIGIN,
    authorization_endpoint: `${SUPABASE_PROJECT_URL}/auth/v1/oauth/authorize`,
    token_endpoint: `${SUPABASE_PROJECT_URL}/auth/v1/oauth/token`,
    jwks_uri: `${SUPABASE_PROJECT_URL}/auth/v1/.well-known/jwks.json`,
    userinfo_endpoint: `${SUPABASE_PROJECT_URL}/auth/v1/oauth/userinfo`,
    revocation_endpoint: `${SUPABASE_PROJECT_URL}/auth/v1/logout`,
    scopes_supported: ["openid", "profile", "email", "phone", "offline_access"],
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256", "plain"],
    agent_auth: agentAuth,
  };
}

export function protectedResourceMetadata(resource: string) {
  return {
    resource,
    authorization_servers: [APEX_ORIGIN],
    scopes_supported: ["openid", "profile", "email"],
    bearer_methods_supported: ["header"],
  };
}

export function apiCatalog() {
  return {
    linkset: [
      {
        anchor: `${API_ORIGIN}/`,
        "service-desc": [
          {
            href: `${APEX_ORIGIN}/openapi.json`,
            type: "application/vnd.oai.openapi+json;version=3.1",
          },
        ],
        "service-doc": [{ href: `${DOCS_ORIGIN}/` }],
        status: [{ href: `${STATUS_ORIGIN}/status.json` }],
      },
    ],
  };
}

export interface StatusComponent {
  name: string;
  status: "operational" | "degraded" | "down";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function statusPageHtml(components: StatusComponent[], generatedAt: string): string {
  const overall = components.some((c) => c.status === "down")
    ? "Service disruption"
    : components.some((c) => c.status === "degraded")
      ? "Partial degradation"
      : "All systems operational";
  const rows = components
    .map((c) => `<li><span>${escapeHtml(c.name)}</span><strong class="s-${c.status}">${c.status}</strong></li>`)
    .join("\n");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Master Kanor Case — Status</title>
<style>
body{font-family:system-ui,-apple-system,sans-serif;background:#f7f8fa;color:#151821;margin:0}
main{max-width:640px;margin:12vh auto;padding:0 20px}
h1{font-size:28px;margin:0 0 8px}
p{color:#49536b}
ul{list-style:none;padding:0;margin:24px 0;background:#fff;border:1px solid #e4e7ed;border-radius:14px}
li{display:flex;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #eef0f4}
li:last-child{border-bottom:0}
.s-operational{color:#356044}.s-degraded{color:#7d5b32}.s-down{color:#b42318}
small{color:#718089}
</style>
</head>
<body>
<main>
<h1>${overall}</h1>
<p>Public availability summary for masterkanorcase.online. Internal diagnostics are not published here.</p>
<ul>
${rows}
</ul>
<small>Checked ${escapeHtml(generatedAt)} · <a href="/status.json">JSON</a></small>
</main>
</body>
</html>`;
}
