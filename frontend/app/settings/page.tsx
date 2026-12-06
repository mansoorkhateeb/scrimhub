"use client";

import { useState } from "react";
import { Shell } from "../../components/Shell";
import { apiFetch } from "../../lib/api";

export default function Settings() {
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    try {
      await apiFetch("/api/auth/change-password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) });
      setError(false);
      setMessage("Password updated successfully.");
      setCurrent("");
      setNew("");
    } catch (requestError) {
      setError(true);
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update password");
    }
  }

  return (
    <Shell>
      <div className="mb-7"><p className="eyebrow mb-2">Your account / Security</p><h1 className="page-title text-4xl font-bold">Settings<span className="text-[#ff4655]">.</span></h1><p className="mt-2 text-sm text-zinc-500">Keep your player account secure.</p></div>
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <form onSubmit={submit} className="panel rounded-lg p-5 sm:p-7">
          <div className="mb-6 border-b border-white/[.06] pb-4"><p className="eyebrow !text-[.58rem]">Account security</p><h2 className="mt-1 text-lg font-bold">Change password</h2></div>
          {message && <p role="status" className={`mb-5 rounded-md border px-4 py-3 text-sm ${error ? "border-red-400/20 bg-red-500/[.07] text-red-200" : "border-emerald-400/20 bg-emerald-500/[.06] text-emerald-200"}`}>{message}</p>}
          <div className="max-w-xl space-y-5">
            <label className="field-label">Current password<input required autoComplete="current-password" type="password" value={currentPassword} onChange={(event) => setCurrent(event.target.value)} className="field-control" /></label>
            <label className="field-label">New password<input required minLength={10} autoComplete="new-password" type="password" value={newPassword} onChange={(event) => setNew(event.target.value)} className="field-control" /><span className="mt-2 block text-[.68rem] font-normal text-zinc-600">Use at least 10 characters.</span></label>
          </div>
          <button className="btn-primary mt-7">Update password <span aria-hidden="true">→</span></button>
        </form>
        <aside className="panel h-fit rounded-lg p-5"><p className="eyebrow !text-[.58rem]">Good to know</p><h3 className="mt-2 font-semibold">Your account stays yours.</h3><p className="mt-2 text-xs leading-5 text-zinc-500">ScrimHub never stores your password in plain text. Your session is protected by a secure, HttpOnly cookie.</p><div className="mt-5 border-t border-white/[.06] pt-4 text-[.64rem] font-semibold tracking-[.12em] text-zinc-600">PLAYER SECURITY / 02</div></aside>
      </div>
    </Shell>
  );
}
