import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`server_configuration_missing:${name}`);
  return value;
}

function jwtClaims(token: string): Record<string, unknown> {
  const part = token.split(".")[1];
  if (!part) throw new Error("unauthorized");
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
  } catch {
    throw new Error("unauthorized");
  }
}

export type CEORequestContext = {
  user: User;
  db: SupabaseClient;
  userClient: SupabaseClient;
};

export async function requireCEORequest(request: Request): Promise<CEORequestContext> {
  const authorization = request.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) throw new Error("unauthorized");
  const token = authorization.slice(7);
  if (!token || token.length > 8192) throw new Error("unauthorized");

  const url = requiredEnv("VITE_SUPABASE_URL");
  const anonKey = requiredEnv("VITE_SUPABASE_ANON_KEY");
  const serviceKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");

  const userClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !authData.user) throw new Error("unauthorized");

  // The JWT is accepted only after Supabase Auth validates it above.
  // AAL is read from that validated token, never from browser-supplied data.
  const claims = jwtClaims(token);
  if (claims.aal !== "aal2") throw new Error("mfa_required");

  const { data: workspaceRole, error: roleError } = await userClient.rpc("get_my_workspace_role");
  if (roleError || workspaceRole !== "super_admin") throw new Error("forbidden");

  const db = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return { user: authData.user, db, userClient };
}

export function authErrorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "request_failed";
  if (message === "unauthorized") return Response.json({ error: message }, { status: 401 });
  if (message === "mfa_required") return Response.json({ error: message }, { status: 403 });
  if (message === "forbidden") return Response.json({ error: message }, { status: 403 });
  return Response.json({ error: "server_configuration_or_request_error" }, { status: 500 });
}
