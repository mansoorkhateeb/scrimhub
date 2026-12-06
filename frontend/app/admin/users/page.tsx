"use client";

import { useEffect, useState } from "react";
import { Shell } from "../../../components/Shell";
import { apiFetch } from "../../../lib/api";

export default function AdminUsers() {
  const [users, setUsers] = useState<any[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      apiFetch(`/api/admin/users?q=${encodeURIComponent(query)}`).then((data) => setUsers(data.items || []))
        .catch((requestError) => setError(requestError.message));
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  async function update(id: number, patch: any) {
    setSavingId(id);
    setError("");
    try {
      await apiFetch(`/api/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
      setUsers((current) => current.map((user) => user.id === id ? { ...user, ...patch } : user));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to update user");
    } finally { setSavingId(null); }
  }

  return (
    <Shell>
      <div className="mb-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div><p className="eyebrow mb-2">Control room / Permissions</p><h1 className="page-title text-4xl font-bold">User management<span className="text-[#ff4655]">.</span></h1><p className="mt-2 text-sm text-zinc-500">Manage player access and account roles.</p></div>
        <span className="w-fit rounded border border-[#ff4655]/20 bg-[#ff4655]/[.06] px-3 py-2 text-[.62rem] font-bold tracking-[.12em] text-[#ff6875]">ADMIN CONSOLE</span>
      </div>
      {error && <p role="alert" className="mb-5 rounded-lg border border-red-400/20 bg-red-500/[.07] px-4 py-3 text-sm text-red-200">{error}</p>}
      <div className="panel overflow-hidden rounded-lg">
        <div className="flex flex-col justify-between gap-4 border-b border-white/[.06] p-5 sm:flex-row sm:items-center sm:px-6">
          <div><p className="eyebrow !text-[.58rem]">Player directory</p><h2 className="mt-1 text-base font-bold">{users.length} accounts shown</h2></div>
          <input value={query} onChange={(event) => setQuery(event.target.value)} className="field-control !mt-0 sm:max-w-xs" placeholder="Search username..." aria-label="Search users" />
        </div>
        {users.length ? <div className="overflow-x-auto"><table className="w-full min-w-[690px] text-left">
          <thead className="bg-white/[.018] text-[.58rem] font-bold tracking-[.13em] text-zinc-600"><tr><th className="px-6 py-3">PLAYER</th><th className="py-3">RIOT ID</th><th className="py-3">ROLE</th><th className="py-3">STATUS</th><th className="py-3 pr-6">ACTIONS</th></tr></thead>
          <tbody>{users.map((user) => <tr key={user.id} className="border-t border-white/[.045]">
            <td className="px-6 py-4"><span className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded bg-white/[.055] text-xs font-bold text-zinc-400">{user.username.slice(0, 1).toUpperCase()}</span><span className="text-sm font-semibold">{user.username}</span></span></td>
            <td className="py-4 text-xs text-zinc-500">{user.riotId || "—"}</td>
            <td className="py-4"><select disabled={savingId === user.id} value={user.role} onChange={(event) => update(user.id, { role: event.target.value })} className="rounded border border-white/[.08] px-2.5 py-2 text-xs"><option>PLAYER</option><option>CAPTAIN</option><option>ADMIN</option></select></td>
            <td className="py-4"><span className={`inline-flex items-center gap-2 text-xs ${user.enabled ? "text-emerald-300" : "text-zinc-600"}`}><span className={`size-1.5 rounded-full ${user.enabled ? "bg-emerald-400" : "bg-zinc-600"}`} />{user.enabled ? "Enabled" : "Disabled"}</span></td>
            <td className="py-4 pr-6"><button disabled={savingId === user.id} onClick={() => update(user.id, { enabled: !user.enabled })} className="rounded border border-white/[.1] px-3 py-2 text-xs font-semibold text-zinc-400 transition hover:border-[#ff4655]/30 hover:text-white">{user.enabled ? "Disable" : "Enable"} account</button></td>
          </tr>)}</tbody>
        </table></div> : <p className="px-6 py-12 text-center text-sm text-zinc-600">No matching accounts.</p>}
      </div>
      <a href="/admin-console" className="mt-5 inline-flex text-xs font-semibold text-zinc-500 hover:text-[#ff6875]">Open the JSP administration console <span className="ml-1">↗</span></a>
    </Shell>
  );
}
