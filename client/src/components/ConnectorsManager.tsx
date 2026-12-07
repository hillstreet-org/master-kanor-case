import { useEffect, useMemo, useState } from "react";
import { Loader2, Plug, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabaseClient";

type Connector = {
  id: string;
  connector_key: string;
  name: string;
  description: string;
  category: string;
  enabled: boolean;
  connection_status: "not_connected" | "connected" | "error" | "authorization_required" | "disabled";
  scopes: string[];
  config: Record<string, unknown>;
  secret_ref: string | null;
};

const statusLabels: Record<Connector["connection_status"], string> = {
  not_connected: "Not connected",
  connected: "Connected",
  error: "Error",
  authorization_required: "Authorization required",
  disabled: "Disabled",
};

export function ConnectorsManager() {
  const [connectors, setConnectors] = useState<Connector[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("connectors").select("*").order("category").order("name");
    if (error) toast.error("Connectors could not be loaded", { description: error.message });
    else setConnectors((data ?? []) as Connector[]);
    setLoading(false);
  };
  useEffect(() => { void refresh(); }, []);

  const categories = useMemo(() => ["all", ...Array.from(new Set(connectors.map(c => c.category)))], [connectors]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return connectors.filter(c =>
      (category === "all" || c.category === category) &&
      (!q || c.name.toLowerCase().includes(q) || c.connector_key.includes(q) || c.description.toLowerCase().includes(q))
    );
  }, [connectors, query, category]);

  const patch = async (id: string, fields: Partial<Connector>) => {
    setBusy(id);
    const { error } = await supabase.from("connectors").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", id);
    setBusy(null);
    if (error) toast.error("Connector update rejected", { description: error.message });
    else { toast.success("Connector updated"); await refresh(); }
  };

  return (
    <section className="border border-[#e4e4e7] bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold"><Plug className="h-4 w-4" /> Connectors — apps & integrations</h2>
          <p className="mt-1 text-sm text-[#71717a]">Enable connector entries for agents. Secrets are stored only in server-side vault references, never in the browser.</p>
        </div>
        <Button variant="outline" className="gap-2" onClick={() => void refresh()} disabled={loading}>
          <RefreshCw className="h-4 w-4" /> Refresh
        </Button>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717a]" />
          <Input className="pl-9" placeholder="Search apps and integrations" value={query} onChange={e => setQuery(e.target.value)} />
        </div>
        <select className="min-h-10 border border-[#e4e4e7] bg-white px-3 text-sm" value={category} onChange={e => setCategory(e.target.value)}>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center p-12"><Loader2 className="h-5 w-5 animate-spin" /></div>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map(connector => (
            <article key={connector.id} className={`border p-4 ${connector.enabled ? "border-[#4338ca] bg-[#eef2ff]" : "border-[#e4e4e7]"}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold">{connector.name}</h3>
                  <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#71717a]">{connector.category}</p>
                </div>
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[#4338ca]"
                  checked={connector.enabled}
                  disabled={busy === connector.id}
                  onChange={e => void patch(connector.id, { enabled: e.target.checked, connection_status: e.target.checked ? connector.connection_status : "disabled" })}
                />
              </div>
              <p className="mt-2 line-clamp-3 text-xs leading-5 text-[#71717a]">{connector.description}</p>
              <div className="mt-4 flex items-center justify-between border-t border-[#e4e4e7] pt-3">
                <span className="text-[11px] text-[#71717a]">{statusLabels[connector.connection_status]}</span>
                <select
                  className="min-h-8 border border-[#e4e4e7] bg-white px-2 text-[11px]"
                  value={connector.connection_status}
                  disabled={busy === connector.id}
                  onChange={e => void patch(connector.id, { connection_status: e.target.value as Connector["connection_status"] })}
                >
                  {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}