import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/lib/supabaseClient";

export default function SetPassword() {
  const [, setLocation] = useLocation();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setReady(Boolean(data.session));
      setChecking(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
      setChecking(false);
    });
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (password.length < 10) { setError("Choose a password with at least 10 characters."); return; }
    if (password !== confirmation) { setError("The passwords do not match."); return; }
    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setMessage("Password saved. Verifying your authorized access…");
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new Error("No authenticated session was found.");
      // Reject unprovisioned / inactive accounts before leaving this page.
      const { data: profile, error: profileError } = await supabase
        .from("profiles").select("role,status").eq("user_id", data.user.id).maybeSingle();
      if (profileError || !profile || profile.status !== "active") {
        await supabase.auth.signOut();
        setMessage(null);
        setError("Your password was saved, but an Owner/Admin must activate your provisioned account before access is granted.");
        return;
      }
      setLocation(profile.role === "owner" || profile.role === "admin" ? "/admin" : "/client", { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Password could not be saved.");
    } finally { setLoading(false); }
  };

  return (
    <main id="main-content" className="mx-auto flex min-h-screen max-w-lg items-center px-5 py-12">
      <Card className="w-full border-[#e4e4e7] bg-white shadow-sm">
        <CardHeader>
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-[#356044]"><ShieldCheck className="h-4 w-4" /> Secure account setup</div>
          <CardTitle className="font-serif text-3xl">Choose a password</CardTitle>
          <CardDescription>Set your private password. Access still requires an active, provisioned account.</CardDescription>
        </CardHeader>
        <CardContent>
          {checking ? <p className="text-sm text-[#718089]">Verifying your secure invitation…</p> : null}
          {!checking && !ready ? <Alert variant="destructive"><AlertDescription>This password link is missing, expired, or already used. Request a new invitation or password reset.</AlertDescription></Alert> : null}
          {error ? <Alert variant="destructive" className="mb-4"><AlertDescription>{error}</AlertDescription></Alert> : null}
          {message ? <Alert className="mb-4"><AlertDescription>{message}</AlertDescription></Alert> : null}
          <form onSubmit={submit} className="space-y-4">
            <div><label htmlFor="new-password" className="text-sm font-medium">New password</label><Input id="new-password" type="password" autoComplete="new-password" minLength={10} value={password} onChange={e => setPassword(e.target.value)} required disabled={!ready || loading} /></div>
            <div><label htmlFor="confirm-password" className="text-sm font-medium">Confirm password</label><Input id="confirm-password" type="password" autoComplete="new-password" minLength={10} value={confirmation} onChange={e => setConfirmation(e.target.value)} required disabled={!ready || loading} /></div>
            <Button type="submit" className="w-full bg-[#09090b] text-white hover:bg-[#18181b]" disabled={!ready || loading}><LockKeyhole className="mr-2 h-4 w-4" />Save password</Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
