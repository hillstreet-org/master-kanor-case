import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabaseClient";
import { useAuthorization } from "@/hooks/useAuthorization";

export type ClientDetailsRow = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  organization: string | null;
  title: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  region: string | null;
  postal_code: string | null;
  country: string | null;
  website: string | null;
  notes: string | null;
  preferences: Record<string, unknown>;
};

const EMPTY_FIELDS = {
  full_name: "", email: "", phone: "", organization: "", title: "",
  address_line1: "", address_line2: "", city: "", region: "", postal_code: "", country: "",
  website: "", notes: "",
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="text-sm font-semibold">{label}</span><span className="mt-1 block">{children}</span></label>;
}

export function ClientDetailsForm({ userId, admin = false }: { userId: string; admin?: boolean }) {
  const [form, setForm] = useState(EMPTY_FIELDS);
  const [preferencesText, setPreferencesText] = useState("{}");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { profile } = useAuthorization();
  const canManage = admin || profile?.user_id === userId;

  useEffect(() => {
    if (!userId) return;
    void supabase.from("client_details").select("*").eq("user_id", userId).maybeSingle().then(({ data }) => {
      if (data) {
        setForm({
          full_name: data.full_name ?? "", email: data.email ?? "", phone: data.phone ?? "",
          organization: data.organization ?? "", title: data.title ?? "",
          address_line1: data.address_line1 ?? "", address_line2: data.address_line2 ?? "",
          city: data.city ?? "", region: data.region ?? "", postal_code: data.postal_code ?? "",
          country: data.country ?? "", website: data.website ?? "", notes: data.notes ?? "",
        });
        setPreferencesText(JSON.stringify(data.preferences ?? {}, null, 2));
      }
      setLoading(false);
    });
  }, [userId]);

  const set = (key: keyof typeof EMPTY_FIELDS, value: string) => setForm(f => ({ ...f, [key]: value }));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canManage) return;
    let preferences: Record<string, unknown> = {};
    try { preferences = JSON.parse(preferencesText || "{}") as Record<string, unknown>; }
    catch { toast.error("Preferences must be valid JSON"); return; }
    setSaving(true);
    const { error } = await supabase.from("client_details").upsert({
      user_id: userId, ...form, preferences, updated_at: new Date().toISOString(),
    });
    setSaving(false);
    if (error) toast.error("Client details could not be saved", { description: error.message });
    else toast.success("Client details saved");
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="h-5 w-5 animate-spin" /></div>;

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="border border-[#e4e4e7] bg-white p-6">
        <h2 className="text-lg font-semibold">Client profile</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Full name"><Input value={form.full_name} onChange={e => set("full_name", e.target.value)} maxLength={200} /></Field>
          <Field label="Email"><Input type="email" value={form.email} onChange={e => set("email", e.target.value)} maxLength={200} /></Field>
          <Field label="Phone"><Input value={form.phone} onChange={e => set("phone", e.target.value)} maxLength={50} /></Field>
          <Field label="Organization"><Input value={form.organization} onChange={e => set("organization", e.target.value)} maxLength={200} /></Field>
          <Field label="Title / role"><Input value={form.title} onChange={e => set("title", e.target.value)} maxLength={120} /></Field>
          <Field label="Website"><Input value={form.website} onChange={e => set("website", e.target.value)} maxLength={300} /></Field>
        </div>
      </div>
      <div className="border border-[#e4e4e7] bg-white p-6">
        <h2 className="text-lg font-semibold">Address</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Address line 1"><Input value={form.address_line1} onChange={e => set("address_line1", e.target.value)} maxLength={200} /></Field>
          <Field label="Address line 2"><Input value={form.address_line2} onChange={e => set("address_line2", e.target.value)} maxLength={200} /></Field>
          <Field label="City"><Input value={form.city} onChange={e => set("city", e.target.value)} maxLength={100} /></Field>
          <Field label="Region / province"><Input value={form.region} onChange={e => set("region", e.target.value)} maxLength={100} /></Field>
          <Field label="Postal code"><Input value={form.postal_code} onChange={e => set("postal_code", e.target.value)} maxLength={30} /></Field>
          <Field label="Country"><Input value={form.country} onChange={e => set("country", e.target.value)} maxLength={100} /></Field>
        </div>
      </div>
      <div className="border border-[#e4e4e7] bg-white p-6">
        <h2 className="text-lg font-semibold">Notes & preferences</h2>
        <div className="mt-5 space-y-4">
          <Field label="Notes"><textarea className="min-h-28 w-full border border-[#e4e4e7] bg-white p-3 text-sm" value={form.notes} onChange={e => set("notes", e.target.value)} maxLength={5000} /></Field>
          <Field label="Preferences (JSON)"><textarea className="min-h-24 w-full border border-[#e4e4e7] bg-white p-3 font-mono text-xs" value={preferencesText} onChange={e => setPreferencesText(e.target.value)} /></Field>
        </div>
      </div>
      <Button type="submit" disabled={saving || !canManage} className="gap-2 bg-[#09090b]">{saving && <Loader2 className="h-4 w-4 animate-spin" />} Save client details</Button>
    </form>
  );
}

export function ClientsManager() {
  const [clients, setClients] = useState<Array<{ user_id: string; display_name: string | null; role: string; status: string }>>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    void supabase.from("profiles").select("user_id,display_name,role,status").order("created_at").then(({ data }) => {
      setClients((data ?? []) as typeof clients);
      setLoading(false);
    });
  }, []);

  const filtered = clients.filter(c =>
    !query.trim() || (c.display_name ?? "").toLowerCase().includes(query.toLowerCase()) || c.user_id.includes(query)
  );

  return (
    <div className="grid min-h-[600px] overflow-hidden border border-[#e4e4e7] bg-white lg:grid-cols-[300px_1fr]">
      <aside className="border-b border-[#e4e4e7] bg-[#fafafa] lg:border-b-0 lg:border-r">
        <div className="p-4"><Input placeholder="Search clients" value={query} onChange={e => setQuery(e.target.value)} /></div>
        <div className="max-h-[520px] overflow-y-auto">
          {loading ? <div className="flex justify-center p-8"><Loader2 className="h-5 w-5 animate-spin" /></div> : filtered.map(client => (
            <button key={client.user_id} onClick={() => setSelectedId(client.user_id)} className={`flex w-full items-center gap-3 border-t border-[#dde3e6] p-4 text-left ${selectedId === client.user_id ? "bg-white" : "hover:bg-white/70"}`}>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#09090b] text-xs font-bold text-white">{(client.display_name || "U").slice(0, 1).toUpperCase()}</span>
              <span className="min-w-0"><strong className="block truncate text-sm">{client.display_name || "Unnamed account"}</strong><span className="text-[11px] uppercase text-[#71717a]">{client.role} · {client.status}</span></span>
            </button>
          ))}
        </div>
      </aside>
      <section className="p-5 sm:p-7">
        {selectedId ? <ClientDetailsForm userId={selectedId} admin /> : <p className="text-sm text-[#71717a]">Select a client to view or edit full details.</p>}
      </section>
    </div>
  );
}