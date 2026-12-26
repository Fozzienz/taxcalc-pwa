"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trash2 } from "lucide-react";
import { isAdminEmail } from "@/lib/adminAccess";
import { supabase } from "@/lib/supabase/client";
import { AdminDeleteUserModal } from "@/components/admin/AdminDeleteUserModal";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  signedUp: string;
  lastSignIn: string | null;
}

function formatWhen(iso: string | null): string {
  if (!iso) return "Never";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" });
}

export function AdminConsole() {
  const [ready, setReady] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);

  async function load() {
    if (!supabase) {
      setError("This copy of DeductaRoo has no sync settings.");
      setReady(true);
      return;
    }
    const { data } = await supabase.auth.getSession();
    const email = data.session?.user.email ?? null;
    const accessToken = data.session?.access_token;
    if (!accessToken || !isAdminEmail(email, undefined)) {
      setAllowed(false);
      setReady(true);
      return;
    }
    setAllowed(true);
    setSessionUserId(data.session?.user.id ?? null);
    setToken(accessToken);
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/users", { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
      const payload = (await response.json()) as { users?: AdminUser[]; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "The account list could not be loaded.");
      setUsers(payload.users ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The account list could not be loaded.");
    } finally {
      setBusy(false);
      setReady(true);
    }
  }

  useEffect(() => {
    let cancel = false;
    void (async () => {
      await Promise.resolve();
      if (cancel) return;
      if (!supabase) {
        setError("This copy of DeductaRoo has no sync settings.");
        setReady(true);
        return;
      }
      const { data } = await supabase.auth.getSession();
      if (cancel) return;
      const email = data.session?.user.email ?? null;
      const accessToken = data.session?.access_token;
      if (!accessToken || !isAdminEmail(email, undefined)) {
        setAllowed(false);
        setReady(true);
        return;
      }
      setAllowed(true);
      setSessionUserId(data.session?.user.id ?? null);
      setToken(accessToken);
      setBusy(true);
      try {
        const response = await fetch("/api/admin/users", { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
        const payload = (await response.json()) as { users?: AdminUser[]; error?: string };
        if (cancel) return;
        if (!response.ok) throw new Error(payload.error ?? "The account list could not be loaded.");
        setUsers(payload.users ?? []);
      } catch (caught) {
        if (!cancel) setError(caught instanceof Error ? caught.message : "The account list could not be loaded.");
      } finally {
        if (!cancel) {
          setBusy(false);
          setReady(true);
        }
      }
    })();
    return () => {
      cancel = true;
    };
  }, []);

  if (!ready) {
    return <p className="px-4 py-16 text-center text-sm text-fog">Opening the admin page.</p>;
  }

  if (!allowed) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-xl font-black">Admin access required</h1>
        <p className="mt-2 text-sm text-fog">This page is for the DeductaRoo admin. Sign in with that account first.</p>
        <Link href="/login" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-mint hover:underline">
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Link href="/app" className="inline-flex items-center gap-1 text-xs font-semibold text-fog hover:text-mint">
        <ArrowLeft className="h-3.5 w-3.5" />
        Open app
      </Link>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-black">Admin</h1>
          <p className="mt-1 text-sm text-fog">Accounts on this DeductaRoo project. Free access for family and friends comes later.</p>
        </div>
        <button type="button" className="rounded-lg border border-line px-3 py-2 text-xs font-semibold" onClick={() => void load()} disabled={busy}>
          {busy ? "Refreshing" : "Refresh"}
        </button>
      </div>
      {error ? <p className="mt-4 rounded-lg border border-rose/30 bg-rose/10 px-4 py-3 text-sm text-rose">{error}</p> : null}
      <div className="mt-6 overflow-x-auto rounded-2xl border border-line">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-line bg-panel/70 text-xs uppercase tracking-wider text-fog">
            <tr>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Email</th>
              <th className="px-4 py-3 font-semibold">Signed up</th>
              <th className="px-4 py-3 font-semibold">Last sign-in</th>
              <th className="px-4 py-3 text-right font-semibold">Delete</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-fog" colSpan={5}>
                  {busy ? "Loading accounts." : "No accounts yet."}
                </td>
              </tr>
            ) : (
              users.map((user) => {
                const canDelete = Boolean(user.email) && user.id !== sessionUserId && !isAdminEmail(user.email, undefined);
                return (
                  <tr key={user.id} className="border-t border-line">
                    <td className="px-4 py-3">{user.name || "—"}</td>
                    <td className="px-4 py-3">{user.email || "—"}</td>
                    <td className="px-4 py-3 text-fog">{formatWhen(user.signedUp)}</td>
                    <td className="px-4 py-3 text-fog">{formatWhen(user.lastSignIn)}</td>
                    <td className="px-4 py-3 text-right">
                      {canDelete ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded-lg border border-rose/30 px-2.5 py-1.5 text-[11px] font-semibold text-rose transition hover:bg-rose/10"
                          onClick={() => setDeleteTarget(user)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      ) : (
                        <span className="text-xs text-fog">Your account</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {users.length > 0 && users.every((user) => user.id === sessionUserId || isAdminEmail(user.email, undefined)) ? (
        <p className="mt-3 text-sm text-fog">Delete is on each other account. This admin account cannot be deleted from this page.</p>
      ) : null}
      {deleteTarget && token ? (
        <AdminDeleteUserModal
          user={deleteTarget}
          token={token}
          onClose={() => setDeleteTarget(null)}
          onDeleted={() => {
            setDeleteTarget(null);
            void load();
          }}
        />
      ) : null}
    </div>
  );
}
