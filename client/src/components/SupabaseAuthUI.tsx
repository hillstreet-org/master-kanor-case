import React, { useState } from "react";
import { getOAuthSignInUrl, supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, AlertCircle, LockKeyhole, ShieldCheck } from "lucide-react";

export type AuthAudience = "default" | "client" | "admin";
interface AuthUIProps { audience?: AuthAudience; onSuccess?: () => void; }

const audienceCopy: Record<AuthAudience, { label: string; title: string; description: string }> = {
  default: {
    label: "Authorized access gateway",
    title: "Sign in to the case portal",
    description: "Use the account assigned to you by the Owner or Admin.",
  },
  client: {
    label: "Client access gateway",
    title: "Client sign in",
    description: "Review only the affidavit and evidence assigned to your account.",
  },
  admin: {
    label: "Owner & Super Admin gateway",
    title: "Administrator sign in",
    description: "Owner and Admin accounts only. Administrative access is separately protected by Cloudflare Access.",
  },
};

export function SupabaseAuthUI({ audience = "default", onSuccess }: AuthUIProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const copy = audienceCopy[audience];

  const rejectWrongAudience = async (userId: string) => {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role,status")
      .eq("user_id", userId)
      .maybeSingle<{ role: "owner" | "admin" | "user"; status: "active" | "disabled" | "pending" }>();
    if (profileError || !profile || profile.status !== "active") {
      await supabase.auth.signOut();
      throw new Error("This account is not active or has not been provisioned by the Owner/Admin.");
    }
    if (audience === "admin" && profile.role !== "owner" && profile.role !== "admin") {
      await supabase.auth.signOut();
      throw new Error("This portal is restricted to Owner and Admin accounts. Use Client sign in for reviewer access.");
    }
  };

  const handleEmailSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;
      if (!data.user) throw new Error("Authentication did not return a user session.");
      await rejectWrongAudience(data.user.id);
      setMessage("Signed in. Verifying your authorized access…");
      setEmail("");
      setPassword("");
      onSuccess?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign in failed");
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: "google" | "github") => {
    setOauthLoading(provider);
    setError(null);
    setMessage(null);
    try {
      sessionStorage.setItem("mk-auth-audience", audience);
      const url = await getOAuthSignInUrl(provider);
      if (!url) throw new Error("The identity provider did not return a sign-in URL.");
      window.location.assign(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Provider sign in failed");
      setOauthLoading(null);
    }
  };

  const handlePasswordReset = async () => {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      if (!email) throw new Error("Enter your email address first.");
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth/callback` });
      if (resetError) throw resetError;
      setMessage("If the account is eligible, a password-reset message has been sent.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Password reset could not be requested");
    } finally {
      setLoading(false);
    }
  };

  const disabled = loading || Boolean(oauthLoading);
  return (
    <div className="mx-auto w-full max-w-md">
      <Card className="border-[#e4e4e7] bg-[#ffffff] shadow-[0_14px_40px_rgba(30,44,52,0.07)]">
        <CardHeader>
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-[#356044]"><ShieldCheck className="h-4 w-4" /> {copy.label}</div>
          <CardTitle className="font-serif text-3xl text-[#09090b]">{copy.title}</CardTitle>
          <CardDescription>{copy.description}</CardDescription>
        </CardHeader>
        <CardContent>
          <Alert className="mb-5 border-[#e4e4e7] bg-[#fafafa]"><LockKeyhole className="h-4 w-4 text-[#4338ca]" /><AlertDescription className="text-[#66553f]">Accounts are manually provisioned. Your database role and active status are checked after authentication.</AlertDescription></Alert>
          {error && <Alert variant="destructive" className="mb-4"><AlertCircle className="h-4 w-4" /><AlertDescription>{error}</AlertDescription></Alert>}
          {message && <Alert className="mb-4 border-[#d8e8dc] bg-[#f0fdf4]"><AlertDescription className="text-[#356044]">{message}</AlertDescription></Alert>}
          <div className="grid grid-cols-2 gap-3">
            <Button type="button" variant="outline" disabled={disabled} onClick={() => void handleOAuth("google")}>{oauthLoading === "google" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Google</Button>
            <Button type="button" variant="outline" disabled={disabled} onClick={() => void handleOAuth("github")}>{oauthLoading === "github" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}GitHub</Button>
          </div>
          <div className="my-5 flex items-center gap-3 text-xs text-[#718089]"><span className="h-px flex-1 bg-[#e4e7ed]" />or use email<span className="h-px flex-1 bg-[#e4e7ed]" /></div>
          <form onSubmit={handleEmailSignIn} className="space-y-4">
            <div><label htmlFor="auth-email" className="text-sm font-medium text-[#18181b]">Email</label><Input id="auth-email" type="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={(event) => setEmail(event.target.value)} required disabled={disabled} /></div>
            <div><label htmlFor="auth-password" className="text-sm font-medium text-[#18181b]">Password</label><Input id="auth-password" type="password" autoComplete="current-password" placeholder="Your password" value={password} onChange={(event) => setPassword(event.target.value)} required disabled={disabled} minLength={6} /></div>
            <Button type="submit" className="w-full bg-[#09090b] text-white hover:bg-[#18181b]" disabled={disabled}>{loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Sign in securely</Button>
          </form>
          <Button type="button" variant="link" className="mt-3 w-full text-[#7d5b32]" disabled={disabled || !email} onClick={() => void handlePasswordReset()}>Forgot password?</Button>
          <p className="mt-4 text-center text-xs leading-5 text-[#718089]">No public registration is available. Contact the Owner/Admin if you require authorized access.</p>
        </CardContent>
      </Card>
    </div>
  );
}

export default SupabaseAuthUI;
