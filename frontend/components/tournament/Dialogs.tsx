"use client";

import { useEffect, useId, useRef, useState } from "react";
import { type BracketMatch, formatMatchTime, fromLocalInputs, matchLabel, toLocalInputs } from "../../lib/tournament";

/** Native modal dialog: traps focus, closes on Escape, and returns focus to the trigger when closed. */
function Modal({ open, onClose, labelledBy, describedBy, children }: {
  open: boolean; onClose: () => void; labelledBy: string; describedBy?: string; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return <dialog ref={ref} onClose={onClose} onCancel={(event) => { event.preventDefault(); onClose(); }} aria-labelledby={labelledBy} aria-describedby={describedBy}
    className="m-auto w-[min(92vw,30rem)] rounded-xl border border-white/[.1] bg-[#121318] p-0 text-[#f3f3f4] shadow-2xl backdrop:bg-black/70">
    {open && children}
  </dialog>;
}

export function ConfirmDialog({ open, title, body, confirmLabel, busy, onConfirm, onClose }: {
  open: boolean; title: string; body: React.ReactNode; confirmLabel: string; busy?: boolean; onConfirm: () => void; onClose: () => void;
}) {
  const id = useId();
  return <Modal open={open} onClose={onClose} labelledBy={`${id}-title`} describedBy={`${id}-body`}>
    <div className="p-6">
      <p className="eyebrow mb-2">Please confirm</p>
      <h2 id={`${id}-title`} className="text-lg font-bold">{title}</h2>
      <div id={`${id}-body`} className="mt-3 text-sm leading-6 text-zinc-300">{body}</div>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
        <button type="button" disabled={busy} onClick={onConfirm} className="btn-primary">{busy ? "Working..." : confirmLabel}</button>
      </div>
    </div>
  </Modal>;
}

/** Date + time picker for scheduling or rescheduling one bracket match. Times are entered in the viewer's local zone. */
export function ScheduleDialog({ match, busy, error, onSubmit, onClose }: {
  match: BracketMatch | null; busy: boolean; error: string; onSubmit: (iso: string) => void; onClose: () => void;
}) {
  const id = useId();
  return <Modal open={match !== null} onClose={onClose} labelledBy={`${id}-title`}>
    {match && <ScheduleForm key={match.id} id={id} match={match} busy={busy} error={error} onSubmit={onSubmit} onClose={onClose} />}
  </Modal>;
}

function ScheduleForm({ id, match, busy, error, onSubmit, onClose }: {
  id: string; match: BracketMatch; busy: boolean; error: string; onSubmit: (iso: string) => void; onClose: () => void;
}) {
  const initial = toLocalInputs(match.scheduledAt);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [touched, setTouched] = useState(false);
  const iso = fromLocalInputs(date, time);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [openedAt] = useState(() => Date.now());
  const inPast = iso !== null && Date.parse(iso) < openedAt;
  const unchanged = iso !== null && match.scheduledAt !== null && Date.parse(iso) === Date.parse(match.scheduledAt);
  const rescheduling = match.scheduledAt !== null;

  return <form className="p-6" onSubmit={(event) => { event.preventDefault(); setTouched(true); if (iso && !unchanged) onSubmit(iso); }} noValidate>
    <p className="eyebrow mb-2">{matchLabel(match)}</p>
    <h2 id={`${id}-title`} className="text-lg font-bold">{rescheduling ? "Reschedule match" : "Schedule match"}</h2>
    <p className="mt-1 text-sm text-zinc-300">{match.teamAName} <span className="text-[#ff6875]">vs</span> {match.teamBName}</p>
    {rescheduling && <p className="mt-3 rounded border border-white/[.08] bg-white/[.03] px-3 py-2 text-xs text-zinc-300">Currently: <strong className="text-white">{formatMatchTime(match.scheduledAt)}</strong></p>}
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="field-label">Date<input required type="date" value={date} onChange={(event) => setDate(event.target.value)} className="field-control" aria-invalid={touched && !date} /></label>
      <label className="field-label">Start time<input required type="time" step={300} value={time} onChange={(event) => setTime(event.target.value)} className="field-control" aria-invalid={touched && !time} aria-describedby={`${id}-zone`} /></label>
    </div>
    <p id={`${id}-zone`} className="mt-2 text-[.7rem] text-zinc-400">Your local time ({zone}). Everyone sees it converted to their own time zone.</p>
    {iso && <p className="mt-3 text-sm text-zinc-200">Match starts <strong>{formatMatchTime(iso)}</strong></p>}
    {touched && !iso && <p role="alert" className="mt-3 text-sm text-red-300">Choose a valid date and start time.</p>}
    {inPast && <p className="mt-3 rounded border border-amber-400/25 bg-amber-400/[.07] px-3 py-2 text-xs text-amber-200">This time is in the past. You can still save it, for example to record when a match was actually played.</p>}
    {unchanged && <p className="mt-3 text-xs text-zinc-400">This is already the scheduled time.</p>}
    {error && <p role="alert" className="mt-3 rounded border border-red-400/20 bg-red-500/[.07] px-3 py-2 text-sm text-red-200">{error}</p>}
    <p className="mt-4 text-[.7rem] leading-5 text-zinc-400">{rescheduling ? "The linked match room keeps its veto and results; only the start time changes." : "Scheduling creates the match room where both captains run the veto and report results."}</p>
    <div className="mt-5 flex flex-wrap justify-end gap-2">
      <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
      <button type="submit" disabled={busy || unchanged} className="btn-primary">{busy ? "Saving..." : rescheduling ? "Save new time" : "Schedule match"}</button>
    </div>
  </form>;
}
