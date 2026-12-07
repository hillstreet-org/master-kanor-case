import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const appSource = readFileSync(fileURLToPath(new URL("./App.tsx", import.meta.url)), "utf8");
const authSource = readFileSync(fileURLToPath(new URL("./pages/Auth.tsx", import.meta.url)), "utf8");
const authUiSource = readFileSync(fileURLToPath(new URL("./components/SupabaseAuthUI.tsx", import.meta.url)), "utf8");
const callbackSource = readFileSync(fileURLToPath(new URL("./pages/AuthCallback.tsx", import.meta.url)), "utf8");

describe("production login portals", () => {
  it("routes the admin hostname to the owner/admin gateway and apex login to clients", () => {
    expect(appSource).toContain('hostname === "admin.masterkanorcase.online"');
    expect(appSource).toContain('hostname === "app.masterkanorcase.online"');
    expect(appSource).toContain('<Route path="/login" component={DomainAwareLogin} />');
    expect(appSource).toContain('<Route path="/admin/login" component={AdminSignIn} />');
    expect(appSource).toContain('<Route path="/client/login" component={ClientSignIn} />');
    expect(appSource).toContain('if (hostname === "admin.masterkanorcase.online") return <ProtectedAdminRoute />;');
    expect(appSource).toContain('window.location.replace("https://admin.masterkanorcase.online/admin/login")');
    expect(appSource).toContain('window.location.replace("https://masterkanorcase.online/client/login")');
    expect(appSource).toContain('window.location.replace("https://admin.masterkanorcase.online/admin")');
  });

  it("keeps owner/admin role gating in the admin sign-in flow", () => {
    expect(authSource).toContain("Owner & Super Admin Portal");
    expect(authUiSource).toContain('audience === "admin"');
    expect(authUiSource).toContain('profile.role !== "owner" && profile.role !== "admin"');
    expect(authUiSource).toContain('await supabase.auth.signOut()');
  });

  it("uses only provisioned email/password accounts without external providers", () => {
    expect(authUiSource).toContain("supabase.auth.signInWithPassword");
    expect(authUiSource).not.toContain('onClick={() => void handleOAuth("google")}');
    expect(authUiSource).not.toContain('onClick={() => void handleOAuth("github")}');
    expect(authUiSource).not.toContain("getOAuthSignInUrl");
    expect(callbackSource).toContain("return '/admin'");
    expect(callbackSource).toContain("return '/client'");
  });
});
