import { useEffect, useState } from "react";
import { Loader2, Plus, Server, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabaseClient";
import { useAuthorization } from "@/hooks/useAuthorization";

type McpServer = {
  id: string;
  name: string;
  description: string;
  server_url: string | null;
  transport: "http" | "sse" | "stdio" | "websocket";
  command: string | null;
  args: string[];
  auth_type: "none" | "bearer" | "api_key" | "oauth" | "basic";
  secret_ref: string | null;
  scopes: string[];
  enabled: boolean;
  connection_status: "not_connected" | "connected" | "error" | "authorization_required" | "disabled";
  last_checked_at: string | null;
  last_error: string | null;
};

const EMPTY: Partial<McpServer> = {
  name: "", description: "", server_url: "", transport: "http", command: "", args: [],
  auth_type: "none", secret_ref: "", scopes: [], enabled: false, connection_status: "not_connected",
};

export function CustomMcpManager() {
  const [servers, setServers] = useState<McpServer[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Partial<McpServer>>(EMPTY);
  const [argsText, setArgsText] = useState("");
  const { profile } = useAuthorization();

  const refresh = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("custom_mcp_servers").select("*").order("created_at", { ascending: false });
    if (error) toast.error("MCP servers could not be loaded", { description: error.message });
    else setServers((data ?? []) as McpServer[]);
    setLoading(false);
  };
  useEffect(() => { void refresh(); }, []);

  const reset = () => { setForm(EMPTY); setArgsText(""); };

  const addServer = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name?.trim()) return;
    setSaving(true);
    const { error } = await supabase.from("custom_mcp_servers").insert({
      name: form.name.trim(),
      description: form.description?.trim() ?? "",
      server_url: form.server_url?.trim() || null,
      transport: form.transport ?? "http",
      command: form.command?.trim() || null,
      args: argsText.split("\n").map(s => s.trim()).filter(Boolean),
      auth_type: form.auth_type ?? "none",
      secret_ref: form.secret_ref?.trim() || null,
      enabled: Boolean(form.enabled),
      created_by: profile?.user_id ?? null,
    });
    setSaving(false);
    if (error) toast.error("Custom MCP server rejected", { description: error.message });
    else { toast.success("Custom MCP server registered"); reset(); await refresh(); }
  };

  const patch = async (id: string, fields: Partial<McpServer>) => {
    const { error } = await supabase.from("custom_mcp_servers").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) toast.error("MCP update rejected", { description: error.message });
    else await refresh();
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("custom_mcp_servers").delete().eq("id", id);
    if (error) toast.error("MCP server could not be removed", { description: error.message });
    else { toast.success("MCP server removed"); await refresh(); }
  };

  const testConnection = async (server: McpServer) => {
    if (!server.server_url) { toast.error("No server URL to test"); return; }
    setSaving(true);
    try {
      const response = await fetch(server.server_url, { method: "GET" });
      const ok = response.ok || response.status === 405; // MCP endpoints may reject GET
      await patch(server.id, {
        connection_status: ok ? "connected" : "error",
        last_checked_at: new Date().toISOString(),
        last_error: ok ? null : `HTTP ${response.status}`,
      });
      toast[ok ? "success" : "error"](ok ? "Server reachable" : `Server returned HTTP ${response.status}`);
    } catch (cause) {
      await patch(server.id, { connection_status: "error", last_checked_at: new Date().toISOString(), last_error: cause instanceof Error ? cause.message : "Unreachable" });
      toast.error("Server unreachable", { description: cause instanceof Error ? cause.message : undefined });
    } finally { setSaving(false); }
  };

  return (
    <section className="space-y-5">
      <div className="border border-[#e4e4e7] bg-white p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Server className="h-4 w-4" /> Custom MCP servers</h2>
        <p className="mt-1 text-sm leading-6 text-[#71717a]">
          Register Model Context Protocol servers. Store only secret <em>references</em> (vault names) — never paste raw API keys or tokens.
        </p>

        <form onSubmit={addServer} className="mt-5 grid gap-3 sm:grid-cols-2">
          <Input placeholder="Server name" required value={form.name ?? ""} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
          <Input placeholder="Description" value={form.description ?? ""} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          <select className="min-h-10 border border-[#e4e4e7] bg-white px-3 text-sm" value={form.transport} onChange={e => setForm(f => ({ ...f, transport: e.target.value as McpServer["transport"] }))}>
            <option value="http">HTTP</option>
            <option value="sse">SSE</option>
            <option value="stdio">stdio</option>
            <option value="websocket">WebSocket</option>
          </select>
          <select className="min-h-10 border border-[#e4e4e7] bg-white px-3 text-sm" value={form.auth_type} onChange={e => setForm(f => ({ ...f, auth_type: e.target.value as McpServer["auth_type"] }))}>
            <option value="none">No auth</option>
            <option value="bearer">Bearer token</option>
            <option value="api_key">API key</option>
            <option value="oauth">OAuth</option>
            <option value="basic">Basic auth</option>
          </select>
          {form.transport === "stdio" ? (
            <>
              <Input placeholder="Command (e.g. npx)" value={form.command ?? ""} onChange={e => setForm(f => ({ ...f, command: e.target.value }))} />
              <div className="sm:col-span-2">
                <textarea className="min-h-20 w-full border border-[#e4e4e7] bg-white p-3 text-sm" placeholder="Arguments, one per line" value={argsText} onChange={e => setArgsText(e.target.value)} />
              </div>
            </>
          ) : (
            <Input className="sm:col-span-2" type="url" placeholder="Server URL (https://…/mcp)" value={form.server_url ?? ""} onChange={e => setForm(f => ({ ...f, server_url: e.target.value }))} />
          )}
          <Input placeholder="Secret reference (vault key name, not the secret)" value={form.secret_ref ?? ""} onChange={e => setForm(f => ({ ...f, secret_ref: e.target.value }))} />
          <label className="flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" checked={Boolean(form.enabled)} onChange={e => setForm(f => ({ ...f, enabled: e.target.checked }))} /> Enable for agents
          </label>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={saving} className="gap-2 bg-[#09090b]"><Plus className="h-4 w-4" /> Add MCP server</Button>
          </div>
        </form>
      </div>

      {loading ? (
        <div className="flex justify-center p-8"><Loader2 className="h-5 w-5 animate-spin" /></div>
      ) : servers.length === 0 ? (
        <p className="border border-[#e4e4e7] bg-white p-6 text-sm text-[#71717a]">No custom MCP servers registered.</p>
      ) : (
        <div className="space-y-3">
          {servers.map(server => (
            <article key={server.id} className="border border-[#e4e4e7] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold">{server.name}</h3>
                  <p className="mt-1 text-xs text-[#71717a]">{server.description}</p>
                  <p className="mt-1 break-all font-mono text-[11px] text-[#71717a]">{server.server_url ?? server.command ?? "—"}</p>
                  {server.last_error && <p className="mt-1 text-xs text-red-600">{server.last_error}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={server.enabled} onChange={e => void patch(server.id, { enabled: e.target.checked })} /> Enabled</label>
                  {server.transport !== "stdio" && <Button type="button" variant="outline" size="sm" onClick={() => void testConnection(server)} disabled={saving}>Test</Button>}
                  <Button type="button" variant="outline" size="sm" onClick={() => void remove(server.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-[10px] uppercase tracking-[0.1em] text-[#71717a]">
                <span className="border border-[#e4e4e7] px-2 py-1">{server.transport}</span>
                <span className="border border-[#e4e4e7] px-2 py-1">auth: {server.auth_type}</span>
                <span className="border border-[#e4e4e7] px-2 py-1">{server.connection_status}</span>
                {server.secret_ref && <span className="border border-[#e4e4e7] px-2 py-1">secret ref: {server.secret_ref}</span>}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}