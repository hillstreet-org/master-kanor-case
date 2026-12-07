import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function adminClient() {
  return createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ message: "Method not allowed." }, 405);
  if (!SUPABASE_URL || !ANON_KEY || !SERVICE_ROLE_KEY)
    return json({ message: "The provisioning service is not configured." }, 503);

  const authorization = request.headers.get("Authorization") ?? "";
  const jwt = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!jwt) return json({ message: "Authentication is required." }, 401);

  // Verify the caller's session as that caller, then check their provisioned role.
  const caller = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: userData, error: userError } = await caller.auth.getUser(jwt);
  const callerUser = userData.user;
  if (userError || !callerUser) return json({ message: "The session could not be verified." }, 401);

  const admin = adminClient();
  const { data: callerProfile } = await admin
    .from("profiles")
    .select("role,status")
    .eq("user_id", callerUser.id)
    .maybeSingle<{ role: string; status: string }>();
  if (
    !callerProfile ||
    callerProfile.status !== "active" ||
    !["owner", "admin"].includes(callerProfile.role)
  )
    return json({ message: "Only an active Owner or Admin can provision clients." }, 403);

  let body: { email?: unknown; display_name?: unknown; mode?: unknown; password?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ message: "Invalid request body." }, 400);
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const displayName =
    typeof body.display_name === "string" ? body.display_name.trim().slice(0, 120) : "";
  const mode = body.mode === "create" ? "create" : "invite";
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return json({ message: "A valid email address is required." }, 400);

  let userId: string;
  if (mode === "create") {
    const password = typeof body.password === "string" ? body.password : "";
    if (password.length < 10 || password.length > 72)
      return json({ message: "The temporary password must contain 10–72 characters." }, 400);

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName || email.split("@")[0] },
    });
    if (createError || !created.user)
      return json(
        { message: createError?.message ?? "The account could not be created." },
        createError?.status === 422 ? 409 : 502
      );
    userId = created.user.id;
  } else {
    const origin = request.headers.get("origin");
    const requestedOrigin =
      origin === "https://admin.masterkanorcase.online"
        ? origin
        : "https://admin.masterkanorcase.online";

    const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { display_name: displayName || email.split("@")[0] },
      redirectTo: `${requestedOrigin}/auth/set-password`,
    });
    if (inviteError || !invited.user)
      return json(
        { message: inviteError?.message ?? "The invitation could not be sent." },
        inviteError?.status === 422 ? 409 : 502
      );
    userId = invited.user.id;
  }

  // handle_new_auth_user() provisions pending role=user + empty permissions.
  // An authorized operator explicitly activates the client after review.
  const { error: profileError } = await admin
    .from("profiles")
    .update({ display_name: displayName || email.split("@")[0], role: "user", status: "pending" })
    .eq("user_id", userId);
  if (profileError)
    return json({ message: "The user was created but profile setup failed.", details: profileError.message }, 500);

  return json({ id: userId, email, status: mode === "create" ? "created" : "invited" }, 201);
});
