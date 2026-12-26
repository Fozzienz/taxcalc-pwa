import { isAdminEmail } from "@/lib/adminAccess";
import { requireAdmin } from "@/lib/adminRoute";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;

  const { id } = await params;
  if (!id) return Response.json({ error: "Choose an account to delete." }, { status: 400 });
  if (id === admin.user.id) return Response.json({ error: "Use Delete account in the menu to remove your own admin account." }, { status: 400 });

  let confirmEmail = "";
  try {
    const body = (await request.json()) as { confirmEmail?: unknown };
    confirmEmail = typeof body.confirmEmail === "string" ? body.confirmEmail.trim().toLowerCase() : "";
  } catch {
    return Response.json({ error: "Type the account email to confirm." }, { status: 400 });
  }

  const found = await admin.service.auth.admin.getUserById(id);
  if (found.error || !found.data.user) return Response.json({ error: "That account could not be found." }, { status: 404 });
  const email = found.data.user.email?.trim().toLowerCase() ?? "";
  if (!email || confirmEmail !== email) return Response.json({ error: "Type the account email to confirm." }, { status: 400 });
  if (isAdminEmail(email)) return Response.json({ error: "An admin account cannot be deleted from this page." }, { status: 400 });

  const receipts = await admin.service.from("encrypted_receipts").delete().eq("user_id", id);
  if (receipts.error) return Response.json({ error: "The receipt files could not be deleted. Nothing else was changed." }, { status: 500 });
  const records = await admin.service.from("encrypted_records").delete().eq("user_id", id);
  if (records.error) return Response.json({ error: "The encrypted records could not be deleted." }, { status: 500 });
  const profile = await admin.service.from("profiles").delete().eq("id", id);
  if (profile.error) return Response.json({ error: "The account profile could not be deleted." }, { status: 500 });

  const removed = await admin.service.auth.admin.deleteUser(id);
  if (removed.error) return Response.json({ error: "The sign-in could not be deleted." }, { status: 500 });
  return Response.json({ ok: true });
}
