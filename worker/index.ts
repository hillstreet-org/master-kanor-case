import {
  json,
  requireAuth,
  type AuthContext,
  type Env as SharedEnv,
} from "../functions/_shared/supabase";
import {
  apiCatalog,
  authHostRedirect,
  classifyHost,
  oauthAuthorizationServer,
  openIdConfiguration,
  protectedResourceMetadata,
  statusPageHtml,
  type StatusComponent,
} from "../client/src/lib/hostRouting";

interface WorkerEnv extends SharedEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

function wellKnownResponse(request: Request, env: WorkerEnv): Response | null {
  const { pathname } = new URL(request.url);
  const host = classifyHost(new URL(request.url).hostname);
  const resource =
    host === "api" ? "https://api.masterkanorcase.online" : "https://masterkanorcase.online";
  switch (pathname) {
    case "/.well-known/openid-configuration":
      return json(request, env, openIdConfiguration());
    case "/.well-known/oauth-authorization-server":
      return json(request, env, oauthAuthorizationServer());
    case "/.well-known/oauth-protected-resource":
      return json(request, env, protectedResourceMetadata(resource));
    case "/.well-known/api-catalog":
      return new Response(JSON.stringify(apiCatalog()), {
        headers: { "Content-Type": "application/linkset+json; charset=utf-8", "Cache-Control": "no-store" },
      });
    default:
      return null;
  }
}

async function supabaseHealth(env: WorkerEnv): Promise<boolean> {
  if (!env.SUPABASE_URL) return false;
  try {
    const base = env.SUPABASE_URL.replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "");
    const res = await fetch(`${base}/auth/v1/health`, {
      headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY },
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function handleStatus(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const authUp = await supabaseHealth(env);
  const components: StatusComponent[] = [
    { name: "Public web portal", status: "operational" },
    { name: "Client sign-in (auth)", status: authUp ? "operational" : "down" },
    { name: "Application API", status: "operational" },
    { name: "Documentation", status: "operational" },
  ];
  const payload = {
    service: "master-kanor-case",
    overall: components.some((c) => c.status === "down") ? "down" : "operational",
    components,
    checkedAt: new Date().toISOString(),
  };
  if (url.pathname === "/status.json" || url.pathname === "/healthz") {
    return json(request, env, payload, payload.overall === "operational" ? 200 : 503);
  }
  if (url.pathname === "/" || url.pathname === "") {
    return new Response(statusPageHtml(components, payload.checkedAt), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  return json(request, env, { code: "NOT_FOUND", message: "Not found." }, 404);
}

const MCP_TOOLS = [
  {
    name: "ping",
    description: "Health check for the Master Kanor Case MCP server. Requires an active provisioned account token.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "service_status",
    description: "Public availability summary (web, auth, api). Requires an active provisioned account token.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "my_permissions",
    description: "Returns the caller's provisioned role, status, and granted permissions. Requires an active provisioned account token.",
    inputSchema: { type: "object", properties: {} },
  },
];

function rpcResult(id: unknown, result: unknown): Response {
  return jsonRpc(id, result);
}

function jsonRpc(id: unknown, result: unknown, error?: { code: number; message: string }): Response {
  const body: Record<string, unknown> = { jsonrpc: "2.0", id: id ?? null };
  if (error) body.error = error;
  else body.result = result;
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

async function handleMcp(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname !== "/mcp" && url.pathname !== "" && url.pathname !== "/") {
    return json(request, env, { code: "NOT_FOUND", message: "Not found." }, 404);
  }
  if (request.method === "GET") {
    return json(request, env, {
      service: "master-kanor-case-mcp",
      transport: "streamable-http",
      auth: "Authorization: Bearer <Supabase access token for an active provisioned account>",
    });
  }
  if (request.method === "OPTIONS") return json(request, env, null, 204);
  if (request.method !== "POST") {
    return json(request, env, { code: "METHOD_NOT_ALLOWED", message: "Method not allowed." }, 405);
  }

  const auth = await requireAuth(request, env);
  if (auth instanceof Response) return auth;
  const caller: AuthContext = auth;

  let payload: { id?: unknown; method?: string; params?: { name?: string } };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return jsonRpc(null, null, { code: -32700, message: "Parse error." });
  }

  const { id, method } = payload;
  switch (method) {
    case "initialize":
      return rpcResult(id, {
        protocolVersion: "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: { name: "master-kanor-case", version: "1.0.0" },
      });
    case "notifications/initialized":
      return new Response(null, { status: 204 });
    case "ping":
      return rpcResult(id, {});
    case "tools/list":
      return rpcResult(id, { tools: MCP_TOOLS });
    case "tools/call": {
      const tool = payload.params?.name;
      if (tool === "ping") return rpcResult(id, { content: [{ type: "text", text: "pong" }] });
      if (tool === "service_status") {
        const up = await supabaseHealth(env);
        return rpcResult(id, {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                web: "operational",
                api: "operational",
                auth: up ? "operational" : "down",
              }),
            },
          ],
        });
      }
      if (tool === "my_permissions") {
        return rpcResult(id, {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                userId: caller.userId,
                role: caller.profile.role,
                status: caller.profile.status,
                permissions: caller.permissions,
              }),
            },
          ],
        });
      }
      return jsonRpc(id, null, { code: -32602, message: `Unknown tool: ${String(tool)}` });
    }
    default:
      return jsonRpc(id, null, { code: -32601, message: `Method not found: ${String(method)}` });
  }
}

async function handleApi(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const wellKnown = wellKnownResponse(request, env);
  if (wellKnown) return wellKnown;

  const path = url.pathname === "/api" ? "/" : url.pathname.replace(/^\/api(?=\/|$)/, "") || "/";
  if (request.method === "OPTIONS") return json(request, env, null, 204);

  if (path === "/health" || path === "/") {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return json(request, env, { code: "METHOD_NOT_ALLOWED", message: "Method not allowed." }, 405);
    }
    return json(request, env, { ok: true, service: "master-kanor-case-api" });
  }

  if (path === "/me") {
    if (request.method !== "GET") {
      return json(request, env, { code: "METHOD_NOT_ALLOWED", message: "Method not allowed." }, 405);
    }
    const auth = await requireAuth(request, env);
    if (auth instanceof Response) return auth;
    return json(request, env, {
      userId: auth.userId,
      email: auth.email,
      profile: auth.profile,
      permissions: auth.permissions,
    });
  }

  return json(request, env, { code: "NOT_FOUND", message: "Not found." }, 404);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const kind = classifyHost(url.hostname);

    switch (kind) {
      case "auth": {
        const wellKnown = wellKnownResponse(request, env);
        if (wellKnown) return wellKnown;
        return Response.redirect(authHostRedirect(url.pathname, url.search), 302);
      }
      case "api":
        return handleApi(request, env);
      case "mcp":
        return handleMcp(request, env);
      case "status":
        return handleStatus(request, env);
      case "docs": {
        const wellKnown = wellKnownResponse(request, env);
        if (wellKnown) return wellKnown;
        if (url.pathname === "/" || url.pathname === "/docs") {
          return env.ASSETS.fetch(new Request(new URL("/api-docs.html", url.origin), request));
        }
        return env.ASSETS.fetch(request);
      }
      case "hooks":
        return json(request, env, { code: "WEBHOOK_HOST", message: "Webhook endpoints are handled by the provider webhook worker." }, 404);
      default:
        return env.ASSETS.fetch(request);
    }
  },
};
