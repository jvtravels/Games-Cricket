import { useEffect, useState } from "react";
import { identityApi, type Identity, type IdentityChange } from "../../api/identity";
import { ClubBadge, KIT_HEX as HEX } from "../../ui/ClubBadge";
const chip = (on: boolean) => ({ minHeight: 44, minWidth: 44, padding: "0 10px", borderRadius: 6, border: `1px solid ${on ? "#3D63F5" : "var(--line)"}`, background: on ? "#1B2557" : "var(--card)", color: "var(--text)", cursor: "pointer", fontSize: 13 });

/** Crest, kit colours and pattern, and manager avatar. Free presets; a 404 (flag off) hides nothing here since this is core. */
// onChange reports the loaded and every saved identity, so the screen header can draw the same crest.
export function IdentityCard({ name = "Your club", onChange }: { name?: string; onChange?: (i: Identity) => void }) {
  const [id, setIdState] = useState<Identity | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const setId = (i: Identity) => { setIdState(i); onChange?.(i); };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- load once; onChange is a setter from the parent
  useEffect(() => { let on = true; identityApi.get().then((i) => { if (on) setId(i); }).catch(() => {}); return () => { on = false; }; }, []);
  if (!id) return null;

  const save = async (c: IdentityChange) => {
    setBusy(true); setErr("");
    try { setId(await identityApi.save(c)); } catch (e) { setErr(e instanceof Error ? e.message : "Couldn't save."); }
    setBusy(false);
  };
  const group = (label: string, field: keyof IdentityChange, values: string[], swatch = false) => (
    <div role="group" aria-label={label} style={{ display: "grid", gap: 6 }}>
      <div className="lbl">{label}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {values.map((v) => (
          <button key={v} disabled={busy} aria-pressed={id[field] === v} aria-label={`${label}: ${v}`} onClick={() => save({ [field]: v })} style={chip(id[field] === v)}>
            {swatch && <span aria-hidden style={{ display: "inline-block", width: 14, height: 14, borderRadius: 14, background: HEX[v] ?? "#888", marginRight: 6, verticalAlign: "middle", border: "1px solid var(--line)" }} />}{v}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <section className="card" aria-label="Club identity" style={{ padding: 12, display: "grid", gap: 10 }}>
      <div className="row" style={{ gap: 12 }}>
        <ClubBadge name={name} crest={id.crest} primary={id.kit_primary} secondary={id.kit_secondary} pattern={id.kit_pattern} size={64} />
        <div><div className="lbl">Club identity</div><div style={{ fontSize: 13, color: "var(--muted)" }}>Opponents see this crest and kit on match day.</div></div>
      </div>
      {group("Crest", "crest", id.options.crests)}
      {group("Kit main colour", "kit_primary", id.options.colors, true)}
      {group("Kit second colour", "kit_secondary", id.options.colors, true)}
      {group("Kit pattern", "kit_pattern", id.options.patterns)}
      {group("Manager avatar", "avatar", id.options.avatars)}
      {err && <div role="alert" style={{ color: "var(--err)", fontSize: 13, fontWeight: 600 }}>{err}</div>}
    </section>
  );
}
