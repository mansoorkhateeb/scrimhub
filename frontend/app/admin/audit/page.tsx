"use client";

import { useEffect, useState } from "react";
import { Shell } from "../../../components/Shell";
import { apiFetch } from "../../../lib/api";

export default function AdminAudit() {
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState("");

  useEffect(() => { apiFetch("/api/admin/audit").then((data) => setRows(data.items || [])).catch((requestError) => setError(requestError.message)); }, []);

  return (
    <Shell>
      <div className="mb-7"><p className="eyebrow mb-2">Control room / Activity</p><h1 className="page-title text-4xl font-bold">Audit log<span className="text-[#ff4655]">.</span></h1><p className="mt-2 text-sm text-zinc-500">A traceable record of account and match operations.</p></div>
      {error && <p role="alert" className="mb-5 rounded-lg border border-red-400/20 bg-red-500/[.07] px-4 py-3 text-sm text-red-200">{error}</p>}
      <section className="panel overflow-hidden rounded-lg">
        <div className="flex items-center justify-between border-b border-white/[.06] px-5 py-4 sm:px-6"><div><p className="eyebrow !text-[.58rem]">System events</p><h2 className="mt-1 text-base font-bold">Latest activity</h2></div><span className="text-xs text-zinc-600">{rows.length} events</span></div>
        {rows.length ? <div className="divide-y divide-white/[.05]">
          {rows.map((row) => <article key={row.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[145px_1fr_180px] sm:items-center sm:px-6">
            <span className="w-fit rounded border border-[#ff4655]/15 bg-[#ff4655]/[.05] px-2 py-1 text-[.58rem] font-bold tracking-[.08em] text-[#ff8992]">{row.action}</span>
            <span><span className="block text-sm font-medium">{row.detail || "System event"}</span><span className="mt-1 block text-[.65rem] text-zinc-600">{row.entity || "—"}{row.entityId ? ` #${row.entityId}` : ""}{row.userId ? ` · User ${row.userId}` : ""}</span></span>
            <time className="text-xs text-zinc-600 sm:text-right">{new Date(row.createdAt).toLocaleString()}</time>
          </article>)}
        </div> : <p className="px-6 py-12 text-center text-sm text-zinc-600">No activity has been recorded yet.</p>}
      </section>
    </Shell>
  );
}
