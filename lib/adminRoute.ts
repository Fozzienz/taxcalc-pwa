import { createClient, type User } from "@supabase/supabase-js";
import { isAdminEmail } from "@/lib/adminAccess";
import { createServiceClient } from "@/lib/supabase/service";

function bearer(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header?.toLowerCase().startsWith("bearer ")) return null;
  const token = header.slice(7).trim();
  return token || null;
}

export async function requireAdmin(request: Request): Promise<{ user: User; service: NonNullable<ReturnType<typeof createServiceClient>> } | Response> {
  const token = bearer(request);
  if (!token) return Response.json({ error: "Sign in again." }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishable) return Response.json({ error: "This copy of DeductaRoo has no sync settings." }, { status: 503 });

  const sessionClient = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sessionClient.auth.getUser(token);
  if (error || !data.user?.email) return Response.json({ error: "Sign in again." }, { status: 401 });
  if (!isAdminEmail(data.user.email)) return Response.json({ error: "This page is for the DeductaRoo admin." }, { status: 403 });

  const service = createServiceClient();
  if (!service) return Response.json({ error: "The admin list needs the server key in the environment." }, { status: 503 });
  return { user: data.user, service };
}
