import { useEffect, useState } from "react";
import { Bot, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabaseClient";
import { useAuthorization } from "@/hooks/useAuthorization";

type Connector = { id: string; name: string };
type McpServer = { id: string; name: string };
type CustomAgent = {
  id: string;
  name: string;
  description: string;
  instructions: string;
  model_provider: string | null;
  model_name: string | null;
  tools: string[];
  connector_ids: string[];
  mcp_server_ids: string[];
  knowledge_sources: string[];
  skills: string[];
  temperature: number | null;
  max_tokens: number | null;
  enabled: boolean;
  visibility: "private" | "team" | "client";
};

const EMPTY = {
  name: "", description: "", instructions: "", model_provider: "openrouter", model_name: "",
  tools: [] as string[], connector_ids: [] as string[], mcp_server_ids: [] as string[],
  knowledge_sources: [] as string[], skills: [] as string[], temperature: null as number | null,
  max_tokens: null as number | null, enabled: false, visibility: "private" as const,
};

const BUILT_IN_TOOLS = [
  "case_workspace", "evidence_reader", "document_reader", "testimony_reader",
  "timeline_reader", "knowledge_search", "web_search", "code_execution",
  "file_analysis", "report_writer", "email_draft", "notification",
];

export function AiAgentsManager() {
  const [agents, setAgents] = useState<CustomAgent[]>([]);
  const [connectors, setConnectors] = useState<Connector[]>([]);
  const [mcpServers, setMcpServers] = useState<McpServer[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<typeof EMPTY>(EMPTY);
  const { profile } = useAuthorization();

  const refresh = async () => {
    setLoading(true);
    const [a, c, m] = await Promise.all([
      supabase.from("custom_ai_agents").select("*").order("created_at", { ascending: false }),
      supabase.from("connectors").select("id,name").eq("enabled", true).order("name"),
      supabase.from("custom_mcp_servers").select("id,name").eq("enabled", true).order("name"),
    ]);
    if (a.error) toast.error("Agents could not be loaded", { description: a.error.message });
    else setAgents((a.data ?? []) as CustomAgent[]);
    if (c.data) setConnectors((c.data ?? []) as Connector[]);
    if (m.data) setMcpServers((m.data ?? []) as McpServer[]);
    setLoading(false);
  };
  useEffect(() => { void refresh(); }, []);

  const reset = () => setForm(EMPTY);

  const addAgent = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    const { error } = await supabase.from("custom_ai_agents").insert({
      ...form,
      name: form.name.trim(),
      description: form.description.trim(),
      instructions: form.instructions,
      model_provider: form.model_provider?.trim() || null,
      model_name: form.model_name?.trim() || null,
      created_by: profile?.user_id ?? null,
    });
    setSaving(false);
    if (error) toast.error("AI agent rejected", { description: error.message });
    else { toast.success("AI agent created"); reset(); await refresh(); }
  };

  const patch = async (id: string, fields: Partial<CustomAgent>) => {
    const { error } = await supabase.from("custom_ai_agents").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) toast.error("Agent update rejected", { description: error.message });
    else await refresh();
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("custom_ai_agents").delete().eq("id", id);
    if (error) toast.error("Agent could not be removed", { description: error.message });
    else { toast.success("Agent removed"); await refresh(); }
  };

  const toggleInList = (list: string[], value: string) =>
    list.includes(value) ? list.filter(v => v !== value) : [...list, value];

  return (
    <section className="space-y-5">
      <div className="border border-[#e4e4e7] bg-white p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Bot className="h-4 w-4" /> AI agents</h2>
        <p className="mt-1 text-sm leading-6 text-[#71717a]">
          Build custom agents with instructions, model routing, connectors, MCP servers, knowledge sources, skills, and limits. Credentials remain server-side.
        </p>

        <form onSubmit={addAgent} className="mt-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input placeholder="Agent name" required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            <Input placeholder="Short description" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            <Input placeholder="Model provider (openrouter, nvidia, gemini, mistral, ollama)" value={form.model_provider ?? ""} onChange={e => setForm(f => ({ ...f, model_provider: e.target.value }))} />
            <Input placeholder="Model name (e.g. google/gemini-2.0-flash-lite)" value={form.model_name ?? ""} onChange={e => setForm(f => ({ ...f, model_name: e.target.value }))} />
          </div>
          <div>
            <span className="text-sm font-semibold">Instructions (system prompt)</span>
            <textarea
              className="mt-1 min-h-32 w-full border border-[#e4e4e7] bg-white p-3 text-sm outline-none focus:border-[#4338ca]"
              placeholder="Define role, constraints, output format, safety rules…"
              value={form.instructions}
              onChange={e => setForm(f => ({ ...f, instructions: e.target.value }))}
            />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <fieldset className="border border-[#e4e4e7] p-4">
              <legend className="text-xs font-bold uppercase tracking-[0.12em] text-[#4338ca]">Built-in tools</legend>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {BUILT_IN_TOOLS.map(tool => (
                  <label key={tool} className="flex min-h-9 items-center justify-between gap-2 border border-[#e4e4e7] px-3 text-xs capitalize">
                    {tool.replaceAll("_", " ")}
                    <input type="checkbox" checked={form.tools.includes(tool)} onChange={() => setForm(f => ({ ...f, tools: toggleInList(f.tools, tool) }))} />
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="border border-[#e4e4e7] p-4">
              <legend className="text-xs font-bold uppercase tracking-[0.12em] text-[#4338ca]">Connectors</legend>
              <div className="mt-3 max-h-48 space-y-1 overflow-y-auto">
                {connectors.length === 0 && <p className="text-xs text-[#71717a]">No enabled connectors. Enable them in Integrations.</p>}
                {connectors.map(c => (
                  <label key={c.id} className="flex min-h-9 items-center justify-between gap-2 border border-[#e4e4e7] px-3 text-xs">
                    {c.name}<input type="checkbox" checked={form.connector_ids.includes(c.id)} onChange={() => setForm(f => ({ ...f, connector_ids: toggleInList(f.connector_ids, c.id) }))} />
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="border border-[#e4e4e7] p-4">
              <legend className="text-xs font-bold uppercase tracking-[0.12em] text-[#4338ca]">Custom MCP servers</legend>
              <div className="mt-3 max-h-48 space-y-1 overflow-y-auto">
                {mcpServers.length === 0 && <p className="text-xs text-[#71717a]">No enabled MCP servers.</p>}
                {mcpServers.map(m => (
                  <label key={m.id} className="flex min-h-9 items-center justify-between gap-2 border border-[#e4e4e7] px-3 text-xs">
                    {m.name}<input type="checkbox" checked={form.mcp_server_ids.includes(m.id)} onChange={() => setForm(f => ({ ...f, mcp_server_ids: toggleInList(f.mcp_server_ids, m.id) }))} />
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="border border-[#e4e4e7] p-4">
              <legend className="text-xs font-bold uppercase tracking-[0.12em] text-[#4338ca]">Knowledge & skills</legend>
              <div className="mt-3 space-y-3">
                <textarea className="min-h-20 w-full border border-[#e4e4e7] bg-white p-3 text-xs" placeholder="Knowledge sources, one per line" value={form.knowledge_sources.join("\n")} onChange={e => setForm(f => ({ ...f, knowledge_sources: e.target.value.split("\n").map(s => s.trim()).filter(Boolean) }))} />
                <textarea className="min-h-20 w-full border border-[#e4e4e7] bg-white p-3 text-xs" placeholder="Skills, one per line" value={form.skills.join("\n")} onChange={e => setForm(f => ({ ...f, skills: e.target.value.split("\n").map(s => s.trim()).filter(Boolean) }))} />
              </div>
            </fieldset>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="text-xs">Temperature<Input type="number" min={0} max={2} step={0.1} value={form.temperature ?? ""} onChange={e => setForm(f => ({ ...f, temperature: e.target.value === "" ? null : Number(e.target.value) }))} /></label>
            <label className="text-xs">Max tokens<Input type="number" min={1} value={form.max_tokens ?? ""} onChange={e => setForm(f => ({ ...f, max_tokens: e.target.value === "" ? null : Number(e.target.value) }))} /></label>
            <label className="text-xs">Visibility
              <select className="mt-1 min-h-10 w-full border border-[#e4e4e7] bg-white px-3 text-sm" value={form.visibility} onChange={e => setForm(f => ({ ...f, visibility: e.target.value as typeof EMPTY.visibility }))}>
                <option value="private">Private (owner/admin)</option>
                <option value="team">Team</option>
                <option value="client">Client</option>
              </select>
            </label>
            <label className="flex items-end gap-2 pb-2 text-xs"><input type="checkbox" checked={form.enabled} onChange={e => setForm(f => ({ ...f, enabled: e.target.checked }))} /> Enabled</label>
          </div>
          <Button type="submit" disabled={saving} className="gap-2 bg-[#09090b]"><Plus className="h-4 w-4" /> Create agent</Button>
        </form>
      </div>

      {loading ? (
        <div className="flex justify-center p-8"><Loader2 className="h-5 w-5 animate-spin" /></div>
      ) : agents.length === 0 ? (
        <p className="border border-[#e4e4e7] bg-white p-6 text-sm text-[#71717a]">No custom AI agents yet.</p>
      ) : (
        <div className="space-y-3">
          {agents.map(agent => (
            <article key={agent.id} className="border border-[#e4e4e7] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold">{agent.name}</h3>
                  <p className="mt-1 text-xs text-[#71717a]">{agent.description}</p>
                  <p className="mt-1 font-mono text-[11px] text-[#71717a]">{agent.model_provider ?? "—"} · {agent.model_name ?? "—"}</p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={agent.enabled} onChange={e => void patch(agent.id, { enabled: e.target.checked })} /> Enabled</label>
                  <Button type="button" variant="outline" size="sm" onClick={() => void remove(agent.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-[10px] uppercase tracking-[0.1em] text-[#71717a]">
                <span className="border border-[#e4e4e7] px-2 py-1">{agent.visibility}</span>
                <span className="border border-[#e4e4e7] px-2 py-1">{(agent.tools ?? []).length} tools</span>
                <span className="border border-[#e4e4e7] px-2 py-1">{(agent.connector_ids ?? []).length} connectors</span>
                <span className="border border-[#e4e4e7] px-2 py-1">{(agent.mcp_server_ids ?? []).length} MCP</span>
                <span className="border border-[#e4e4e7] px-2 py-1">{(agent.skills ?? []).length} skills</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}