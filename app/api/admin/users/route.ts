import { accountNameFromMetadata } from "@/lib/accountName";
import { requireAdmin } from "@/lib/adminRoute";

export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;

  const users = [];
  for (let page = 1; page <= 20; page += 1) {
    const listed = await admin.service.auth.admin.listUsers({ page, perPage: 200 });
    if (listed.error) return Response.json({ error: "The account list could not be loaded." }, { status: 500 });
    for (const user of listed.data.users) {
      users.push({
        id: user.id,
        name: accountNameFromMetadata(user.user_metadata),
        email: user.email ?? "",
        signedUp: user.created_at,
        lastSignIn: user.last_sign_in_at ?? null,
      });
    }
    if (listed.data.users.length < 200) break;
  }

  users.sort((a, b) => b.signedUp.localeCompare(a.signedUp));
  return Response.json({ users });
}
