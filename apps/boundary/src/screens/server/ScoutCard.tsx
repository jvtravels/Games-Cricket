import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ApiError } from "../../api/client";
import { adsApi } from "../../api/ads";
import { getAdProvider } from "../../ads/provider";
import { scoutApi, type ScoutCriteria, type ScoutProspect, type ScoutStatus, type ScoutTrip } from "../../api/scout";
import { useServer } from "../../api/server";

const lakh = (n: number) => (n >= 100 ? `₹${(n / 100).toFixed(n % 100 ? 2 : 0)} Cr` : `₹${n} L`);
const days = (s: number) => (s >= 86400 ? `${Math.ceil(s / 86400)} days` : `${Math.max(1, Math.ceil(s / 3600))} hours`);
const field = { minHeight: 44, width: "100%", padding: "0 10px", borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", fontSize: 15 } as const;
const blank: Required<{ [K in keyof ScoutCriteria]: string }> = { role: "", region: "", batting_hand: "", bowling_style: "", focus: "" };

function Pick({ id, label, value, onChange, children }: { id: string; label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <label htmlFor={id} style={{ display: "grid", gap: 4, minWidth: 0 }}>
      <span className="lbl">{label}</span>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} style={field}>
        <option value="">Any</option>
        {children}
      </select>
    </label>
  );
}

function Prospect({ p, trip, busy, onSign }: { p: ScoutProspect; trip: ScoutTrip; busy: boolean; onSign: (p: ScoutProspect) => void }) {
  const style = p.bowling_style ?? "Does not bowl";
  return (
    <li className="card raise" aria-label={`${p.name}, ${p.age}, ${p.role}${p.signed ? ", signed" : ""}`}
      style={{ listStyle: "none", padding: 12, display: "grid", gap: 6, borderColor: p.signed ? "var(--pitch)" : undefined }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
        <div className="serif" style={{ fontSize: 19, lineHeight: 1.1 }}>{p.name}</div>
        <div className="num" style={{ fontSize: 13, color: "var(--muted)", whiteSpace: "nowrap" }}>Age {p.age}</div>
      </div>
      <div style={{ fontSize: 13, color: "var(--muted)" }}>{p.role}, {p.region}. {p.batting_hand}, {style.toLowerCase()}.</div>
      <div className="num" style={{ fontSize: 13 }}>Rating {p.rating} now. Batting {p.batting}, bowling {p.bowling}, fielding {p.fielding}.</div>
      <div className="num" style={{ fontSize: 13, color: "var(--pitch-t)" }}>Could reach {p.potential_low} to {p.potential_high}</div>
      {p.signed ? <div className="chip warn" style={{ justifySelf: "start" }}>Signed</div>
        : trip.open ? (
          <button type="button" className="btn s" style={{ minHeight: 44, justifySelf: "start" }} disabled={busy} onClick={() => onSign(p)}
            aria-label={`Sign ${p.name} for ${lakh(trip.sign_price_lakh)}`}>Sign for {lakh(trip.sign_price_lakh)}</button>
        ) : null}
    </li>
  );
}

function Trip({ t, busy, onSign }: { t: ScoutTrip; busy: boolean; onSign: (p: ScoutProspect) => void }) {
  const looked = t.criteria.labels.length ? t.criteria.labels.join(", ") : "any young player";
  const signed = t.prospects.find((p) => p.signed);
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div className="div" aria-hidden />
      <div style={{ fontSize: 13, color: "var(--muted)" }}>
        {t.kind === "ad" ? "Extra trip" : "This week's trip"}: looked for {looked}.{" "}
        {signed ? `You signed ${signed.name}. The other two have moved on.`
          : t.open ? `You can sign one of them for ${lakh(t.sign_price_lakh)}. They move on in ${days(t.expires_in_seconds)}.`
          : "These prospects have moved on."}
      </div>
      <ul style={{ margin: 0, padding: 0, display: "grid", gap: 8 }}>
        {t.prospects.map((p) => <Prospect key={p.id} p={p} trip={t} busy={busy} onSign={onSign} />)}
      </ul>
    </div>
  );
}

/** Weekly scouting on the Club tab. The manager chooses what to look for, pays Coins, and sees three young
 *  prospects with exact current skills and a potential range. One may be signed. Hidden while the server
 *  flag is off (the call 404s). The extra-trip video shows only when an ad provider exists. */
export function ScoutCard() {
  const [st, setSt] = useState<ScoutStatus | null>(null);
  const [c, setC] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const coins = useServer((s) => s.wallet?.coins_available);
  const provider = getAdProvider();

  const reload = useCallback(async () => { try { const s = await scoutApi.status(); setSt(s); return s; } catch { setSt(null); return null; } }, []);
  useEffect(() => { let on = true; scoutApi.status().then((s) => { if (on) setSt(s); }, () => { if (on) setSt(null); }); return () => { on = false; }; }, []);
  if (!st) return null;

  const o = st.options;
  const styles = o.bowling_styles.filter((s) => !c.role || s.roles.includes(c.role));
  // A bowling type that does not suit the new role goes back to "Any" (the server would refuse it).
  const suits = (style: string, role: string) => !style || !role || !!o.bowling_styles.find((s) => s.value === style)?.roles.includes(role);
  const setRole = (role: string) => setC((x) => ({ ...x, role, bowling_style: suits(x.bowling_style, role) ? x.bowling_style : "" }));
  const criteria: ScoutCriteria = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v || null]));
  const short = coins !== undefined && coins < st.fee_coins;

  const run = async (work: () => Promise<string>) => {
    setBusy(true); setNote(null);
    try { setNote(await work()); } catch (e) { setNote(e instanceof ApiError ? e.message : "Something went wrong. Try again."); }
    finally { await reload(); await useServer.getState().refreshHome(); setBusy(false); }
  };
  const send = (kind: "weekly" | "ad") => run(async () => { await scoutApi.send(criteria, kind); return "Your scout is back with three prospects."; });
  const sign = (p: ScoutProspect) => run(async () => { await scoutApi.sign(p.id); return `${p.name} has joined your squad.`; });
  const watch = () => run(async () => {
    if (!provider) return "Videos are not available.";
    const offer = await adsApi.offer("scout_trip", "scout");
    const r = await provider.show(offer);
    if (r === "failed") return "The video could not play. Try again later.";
    if (r !== "completed") return "The video was closed before the end, so no extra trip this time.";
    // The server unlocks the trip when the video network confirms, which can take a few seconds.
    for (let i = 0; i < 15; i++) {
      await new Promise((res) => setTimeout(res, 2000));
      const s = await reload();
      if (s?.extra_trip.unlocked) return "Extra trip unlocked. Choose what to look for and send it.";
    }
    return "Still confirming with the video network. The extra trip appears here when it does.";
  });

  const x = st.extra_trip;
  return (
    <section className="card" aria-label="Scouting" style={{ padding: 14, display: "grid", gap: 10 }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
        <h2 className="serif" style={{ margin: 0, fontSize: 22 }}>Scouting</h2>
        <div className="num" style={{ fontSize: 13, color: "var(--muted)" }}>Week ends in {days(st.week_ends_in_seconds)}</div>
      </div>
      <div style={{ fontSize: 14, color: "var(--muted)" }}>
        Once a week your scout searches for young players aged 17 to 20. Tell them what you need and they bring back {st.prospects_per_trip}.
      </div>

      {st.weekly_trip_available || x.unlocked ? (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8 }}>
            <Pick id="scout-role" label="Role" value={c.role} onChange={setRole}>{o.roles.map((r) => <option key={r} value={r}>{r}</option>)}</Pick>
            <Pick id="scout-region" label="Home region" value={c.region} onChange={(region) => setC({ ...c, region })}>{o.regions.map((r) => <option key={r} value={r}>{r}</option>)}</Pick>
            <Pick id="scout-hand" label="Batting hand" value={c.batting_hand} onChange={(batting_hand) => setC({ ...c, batting_hand })}>{o.batting_hands.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}</Pick>
            <Pick id="scout-bowl" label="Bowling type" value={c.bowling_style} onChange={(bowling_style) => setC({ ...c, bowling_style })}>{styles.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</Pick>
            <Pick id="scout-focus" label="Looking for" value={c.focus} onChange={(focus) => setC({ ...c, focus })}>{o.focus.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}</Pick>
          </div>
          {c.focus ? <div style={{ fontSize: 13, color: "var(--muted)" }}>{o.focus.find((f) => f.value === c.focus)?.note}</div> : null}
          {st.weekly_trip_available ? (
            <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
              <button type="button" className="btn p" style={{ minHeight: 46 }} disabled={busy || short} onClick={() => void send("weekly")}
                aria-label={`Send scout for ${st.fee_coins} Coins`}>{busy ? "Working…" : "Send scout"}</button>
              <span className="num" style={{ fontSize: 14 }}><span style={{ color: "var(--bail)", fontWeight: 700 }}>{st.fee_coins} Coins</span>{short ? <span style={{ color: "var(--muted)" }}> · you have {coins}</span> : null}</span>
            </div>
          ) : (
            <button type="button" className="btn p" style={{ minHeight: 46, justifySelf: "start" }} disabled={busy} onClick={() => void send("ad")}>{busy ? "Working…" : "Send extra trip, free"}</button>
          )}
        </>
      ) : (
        <div style={{ fontSize: 14 }}>Your scout has been out this week. The next trip opens in {days(st.week_ends_in_seconds)}.</div>
      )}

      {provider && x.can_watch && !st.weekly_trip_available ? (
        <button type="button" className="btn s" style={{ minHeight: 44, justifySelf: "start" }} disabled={busy} onClick={() => void watch()}>
          Watch a video for one extra trip
        </button>
      ) : null}

      {note ? <div role="status" style={{ fontSize: 13, color: "var(--muted)" }}>{note}</div> : null}
      {[...st.trips].reverse().map((t) => <Trip key={t.id} t={t} busy={busy} onSign={(p) => void sign(p)} />)}
    </section>
  );
}
