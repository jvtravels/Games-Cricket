import { useEffect, useState } from "react";
import { api, ApiError } from "../api/client";
import { GlobeIcon, ChevronDown, GameField } from "./FormFields";

type Country = { code: string; name: string };
const fold = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

const input = { height: 54, borderRadius: 6, padding: "0 14px", fontSize: 17, fontWeight: 600, background: "var(--card)", color: "var(--text)", border: "1px solid var(--line)", width: "100%", boxSizing: "border-box" as const, outline: "none" };

/** Searchable list of every country (from the server). Calls onPick with the ISO code, or null while nothing valid is chosen. */
/** onMissing: the server has no country list yet (an API older than overseas-v1): the caller carries on without one. */
export function CountryPicker({ value, onPick, id = "country", onMissing, label = "Home country", note, decorated, onName }: { value: string | null; onPick: (code: string | null) => void; id?: string; onMissing?: () => void; label?: string; note?: string; decorated?: boolean; onName?: (name: string) => void }) {
  const [missing, setMissing] = useState(false);
  const [list, setList] = useState<Country[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let on = true;
    api.countries().then((l) => { if (on) { setList(l); setFailed(false); } }).catch((e) => { if (!on) return; if (e instanceof ApiError && e.status === 404) { setMissing(true); onMissing?.(); } else setFailed(true); });
    return () => { on = false; };
  }, [attempt]); // eslint-disable-line react-hooks/exhaustive-deps
  if (missing) return null;

  const chosen = list?.find((c) => c.code === value) ?? null;
  const shown = open ? text : chosen?.name ?? text;
  const t = fold(text.trim());
  const all = list ?? [];
  const matches = (t ? [...all.filter((c) => fold(c.name).startsWith(t)), ...all.filter((c) => !fold(c.name).startsWith(t) && fold(c.name).includes(t))] : all).slice(0, 6);

  return (
    <div style={{ display: "grid", gap: 6, position: "relative", marginTop: decorated ? 12 : 0 }}>
      {decorated
        ? <GameField id={id} label={label} ok={value !== null} lead={<GlobeIcon />} trail={<ChevronDown />}>
        <input id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" maxLength={60} autoComplete="off" value={shown} placeholder="Search and pick your country"
        onFocus={() => { setText(chosen?.name ?? text); setOpen(true); }} onBlur={() => setTimeout(() => setOpen(false), 120)}
        onChange={(e) => { setText(e.target.value); setOpen(true); onPick(null); }} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }} style={decorated ? undefined : input} />
        </GameField>
        : <>
      <label htmlFor={id} className="lbl">{label}</label>
      <input id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" maxLength={60} autoComplete="off" value={shown} placeholder="Search and pick your country"
        onFocus={() => { setText(chosen?.name ?? text); setOpen(true); }} onBlur={() => setTimeout(() => setOpen(false), 120)}
        onChange={(e) => { setText(e.target.value); setOpen(true); onPick(null); }} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }} style={decorated ? undefined : input} />
        </>}
      {open && list && (
        <div id={`${id}-list`} role="listbox" aria-label="Countries" style={{ display: "grid", border: "1px solid var(--line)", borderRadius: 6, background: "var(--card)", overflow: "hidden" }}>
          {matches.map((c) => <button key={c.code} type="button" role="option" aria-selected={c.code === value} onMouseDown={(e) => e.preventDefault()} onClick={() => { onPick(c.code); onName?.(c.name); setText(c.name); setOpen(false); }}
            style={{ all: "unset", cursor: "pointer", padding: "0 14px", minHeight: 44, display: "flex", alignItems: "center", fontSize: 16, borderTop: "1px dashed var(--line)" }}>{c.name}</button>)}
          {matches.length === 0 && <div style={{ padding: "12px 14px", fontSize: 14, color: "var(--muted)" }}>No country matches “{text.trim()}”. Check the spelling.</div>}
        </div>
      )}
      {note && !open && <div style={{ fontSize: 14, color: "var(--muted)" }}>{note}</div>}
      {failed && !list && (
        <div role="alert" style={{ fontSize: 13, color: "var(--muted)" }}>
          Couldn{"'"}t load the country list. <button type="button" className="btn g" style={{ minHeight: 44 }} onClick={() => setAttempt((a) => a + 1)}>Try again</button>
        </div>
      )}
    </div>
  );
}
