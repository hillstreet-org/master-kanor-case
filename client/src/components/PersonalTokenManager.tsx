import { useEffect, useState } from "react";
import { Copy, KeyRound, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabaseClient";

type PersonalToken = {
  id: string;
  name: string;
  token_prefix: string;
  scopes: string[];
  expires_at: string | null;
  revoked_at: string | null;
  last_used_at: string | null;
  created_at: string;
};

const SCOPE_OPTIONS = [
  "read", "write", "admin", "cases", "evidence", "documents", "ai", "mcp", "agents", "integrations", "tokens", "deploy",
];

export function PersonalTokenManager() {
  const [tokens, setTokens] = useState<PersonalToken[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<string[]>(["read"]);
  const [expiresInDays, setExpiresInDays] = useState(30);
  const [newToken, setNewToken] = useState<string | null>(null);

  const refresh = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("personal_tokens").select("id,name,token_prefix,scopes,expires_at,revoked_at,last_used_at,created_at").order("created_at", { ascending: false });
    if (error) toast.error("Tokens could not be loaded", { description: error.message });
    else setTokens((data ?? []) as PersonalToken[]);
    setLoading(false);
  };
  useEffect(() => { void refresh(); }, []);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setNewToken(null);
    const { data, error } = await supabase.rpc("create_personal_token", {
      token_name: name.trim(),
      token_scopes: scopes,
      expires_in_days: expiresInDays,
    });
    setCreating(false);
    if (error) { toast.error("Token creation rejected", { description: error.message }); return; }
    const result = data as { token?: string } | null;
    if (result?.token) setNewToken(result.token);
    toast.success("Token created — copy it now. It will not be shown again.");
    setName(""); setScopes(["read"]); setExpiresInDays(30);
    await refresh();
  };

  const revoke = async (id: string) => {
    const { error } = await supabase.rpc("revoke_personal_token", { target_token_id: id });
    if (error) toast.error("Token revocation rejected", { description: error.message });
    else { toast.success("Token revoked"); await refresh(); }
  };

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  const toggleScope = (scope: string) =>
    setScopes(current => current.includes(scope) ? current.filter(s => s !== scope) : [...current, scope]);

  return (
    <section className="max-w-4xl space-y-5">
      <div className="border border-[#e4e4e7] bg-white p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><KeyRound className="h-4 w-4" /> Personal token</h2>
        <p className="mt-1 text-sm leading-6 text-[#71717a]">
          Generate secure API tokens (shown once). Only a SHA-256 hash and short prefix are stored. Never paste a token into chat, logs, or source control.
        </p>

        <form onSubmit={create} className="mt-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_140px_auto]">
            <Input placeholder="Token name (e.g. CLI, MCP client, automation)" required value={name} onChange={e => setName(e.target.value)} maxLength={120} />
            <select className="min-h-10 border border-[#e4e4e7] bg-white px-3 text-sm" value={expiresInDays} onChange={e => setExpiresInDays(Number(e.target.value))}>
              <option value={7}>7 days</option>
              <option value={30}>30 days</option>
              <option value={90}>90 days</option>
              <option value={365}>1 year</option>
              <option value={0}>No expiry</option>
            </select>
            <Button type="submit" disabled={creating} className="gap-2 bg-[#09090b]"><Plus className="h-4 w-4" /> Generate</Button>
          </div>
          <fieldset className="border border-[#e4e4e7] p-4">
            <legend className="text-xs font-bold uppercase tracking-[0.12em] text-[#4338ca]">Scopes</legend>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {SCOPE_OPTIONS.map(scope => (
                <label key={scope} className="flex min-h-9 items-center justify-between gap-2 border border-[#e4e4e7] px-3 text-xs capitalize">
                  {scope}<input type="checkbox" checked={scopes.includes(scope)} onChange={() => toggleScope(scope)} />
                </label>
              ))}
            </div>
          </fieldset>
        </form>

        {newToken && (
          <div className="mt-5 border border-[#4338ca] bg-[#eef2ff] p-4">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#4338ca]">Copy your token now — it won't be shown again</p>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 break-all border border-[#e4e4e7] bg-white p-3 font-mono text-xs">{newToken}</code>
              <Button type="button" variant="outline" onClick={() => void copy(newToken)}><Copy className="h-4 w-4" /></Button>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center p-8"><Loader2 className="h-5 w-5 animate-spin" /></div>
      ) : tokens.length === 0 ? (
        <p className="border border-[#e4e4e7] bg-white p-6 text-sm text-[#71717a]">No tokens generated.</p>
      ) : (
        <div className="space-y-3">
          {tokens.map(token => {
            const revoked = Boolean(token.revoked_at);
            const expired = token.expires_at ? new Date(token.expires_at).getTime() < Date.now() : false;
            return (
              <article key={token.id} className="flex flex-wrap items-center justify-between gap-3 border border-[#e4e4e7] bg-white p-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{token.name}</p>
                  <p className="mt-1 font-mono text-[11px] text-[#71717a]">{token.token_prefix}… · created {new Date(token.created_at).toLocaleDateString()}</p>
                  <p className="mt-1 text-[11px] text-[#71717a]">
                    {revoked ? "Revoked" : expired ? "Expired" : "Active"}
                    {token.expires_at && !revoked && !expired ? ` · expires ${new Date(token.expires_at).toLocaleDateString()}` : ""}
                    {token.scopes?.length ? ` · scopes: ${token.scopes.join(", ")}` : ""}
                  </p>
                </div>
                {!revoked && <Button type="button" variant="outline" size="sm" onClick={() => void revoke(token.id)}><Trash2 className="h-3.5 w-3.5" /> Revoke</Button>}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}