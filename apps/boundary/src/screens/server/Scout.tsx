import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ApiError } from "../../api/client";
import { adsApi } from "../../api/ads";
import { getAdProvider } from "../../ads/provider";
import { scoutApi, type ScoutCriteria, type ScoutProspect, type ScoutStatus, type ScoutTrip } from "../../api/scout";
import { useServer } from "../../api/server";
import { useFocus } from "../../prefs";
import { navigate } from "../../nav";
import { Phone } from "../../ui/kit";
import { BackBtn } from "./market/shared";
import { formatMoney } from "../../money";

/** A purse amount in the player's chosen currency (display only; see src/money.ts). */
export const lakh = (n: number) => formatMoney(n);
/** When the weekly reset happens, in the player's own time: "Monday 05:30". */
const resetAt = (secs: number) => new Date(Date.now() + secs * 1000).toLocaleString([], { weekday: "long", hour: "2-digit", minute: "2-digit" });
export const days = (s: number) => (s >= 86400 ? `${Math.ceil(s / 86400)} days` : `${Math.max(1, Math.ceil(s / 3600))} hours`);
const field = { minHeight: 44, width: "100%", padding: "0 10px", borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", fontSize: 15 } as const;
const blank = { role: "", region: "", batting_hand: "", bowling_style: "", focus: "" };
const h2 = { margin: 0, fontSize: 19, fontWeight: 800 } as const;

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
  const open = () => { useFocus.getState().set(p.id); navigate("s16"); };
  return (
    <li className="card raise" aria-label={`${p.name}, ${p.age}, ${p.role}${p.signed ? ", signed" : ""}`}
      style={{ listStyle: "none", padding: 12, display: "grid", gap: 6, borderColor: p.signed ? "var(--pitch)" : undefined }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
        <div className="serif" style={{ fontSize: 19, lineHeight: 1.1 }}>{p.name}</div>
        <div className="num" style={{ fontSize: 13, color: "var(--muted)", whiteSpace: "nowrap" }}>Age {p.age}</div>
      </div>
      <div style={{ fontSize: 13, color: "var(--muted)" }}>{p.role}, {p.region}. {p.batting_hand}, {style.toLowerCase()}.</div>
      <div className="num" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 4, textAlign: "center" }}>
        {([["Rating", p.rating], ["Batting", p.batting], ["Bowling", p.bowling], ["Fielding", p.fielding]] as const).map(([k, v]) => (
          <div key={k} style={{ background: "var(--field)", borderRadius: 6, padding: "6px 2px" }}>
            <div className="serif" style={{ fontSize: 20, lineHeight: 1 }}>{v}</div>
            <div style={{ fontSize: 11, color: "var(--muted)" }}>{k}</div>
          </div>
        ))}
      </div>
      <div className="num" style={{ fontSize: 13, color: "var(--pitch-t)" }}>Could reach {p.potential_low} to {p.potential_high}</div>
      {p.signed ? (
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <span className="chip warn">Signed</span>
          <button type="button" className="btn g" style={{ minHeight: 44 }} onClick={open} aria-label={`Open profile: ${p.name}`}>Open profile</button>
        </div>
      ) : trip.open ? (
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
      <div style={{ fontSize: 13, color: "var(--muted)" }}>
        {t.kind === "ad" ? "Extra trip" : "Weekly trip"}: looked for {looked}.{" "}
        {signed ? `You signed ${signed.name}. The other two have moved on.`
          : t.open ? `Sign one of them for ${lakh(t.sign_price_lakh)}. They move on in ${days(t.expires_in_seconds)}.`
          : "These prospects have moved on."}
      </div>
      <ul style={{ margin: 0, padding: 0, display: "grid", gap: 8 }}>
        {t.prospects.map((p) => <Prospect key={p.id} p={p} trip={t} busy={busy} onSign={onSign} />)}
      </ul>
    </div>
  );
}

type Load = { kind: "loading" } | { kind: "off" } | { kind: "error"; msg: string } | { kind: "ready"; st: ScoutStatus };

/** Scouting screen (id "scout", opened from the Club tab). The manager chooses what to look for, pays Coins,
 *  and sees three young prospects with exact current skills and a potential range; one may be signed.
 *  While the server flag is off the call 404s and the screen says scouting is not open. */
export function ServerScout() {
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [c, setC] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const coins = useServer((s) => s.wallet?.coins_available);
  const provider = getAdProvider();

  const toLoad = (e: unknown): Load => (e instanceof ApiError && e.status === 404 ? { kind: "off" }
    : { kind: "error", msg: e instanceof ApiError ? e.message : "Scouting could not load. Check your connection." });
  const reload = useCallback(async () => {
    try { const st = await scoutApi.status(); setLoad({ kind: "ready", st }); return st; } catch (e) { setLoad(toLoad(e)); return null; }
  }, []);
  useEffect(() => {
    let on = true;
    scoutApi.status().then((st) => { if (on) setLoad({ kind: "ready", st }); }, (e) => { if (on) setLoad(toLoad(e)); });
    return () => { on = false; };
  }, []);

  const shell = (body: ReactNode) => (
    <Phone active="Club" title="Scouting" sub="Young players, once a week">
      {/* Club is the only way in, so Back always lands there, even when the page was opened from a link. */}
      <BackBtn label="Club" onClick={() => navigate("club")} />
      {body}
    </Phone>
  );
  if (load.kind === "loading") return shell(<div role="status" style={{ color: "var(--muted)" }}>Loading scouting…</div>);
  if (load.kind === "off") return shell(
    <div className="card" style={{ padding: 14, display: "grid", gap: 6 }}>
      <h2 className="serif" style={h2}>Scouting is not open yet</h2>
      <div style={{ fontSize: 14, color: "var(--muted)" }}>When it opens, your scout can search for young players once a week. Nothing is charged until you send a scout.</div>
    </div>);
  if (load.kind === "error") return shell(
    <div className="card" style={{ padding: 14, display: "grid", gap: 8 }}>
      <div role="alert" style={{ fontSize: 14 }}>{load.msg}</div>
      <button type="button" className="btn s" style={{ justifySelf: "start" }} onClick={() => void reload()}>Try again</button>
    </div>);

  const st = load.st;
  const o = st.options;
  const x = st.extra_trip;
  const styles = o.bowling_styles.filter((s) => !c.role || s.roles.includes(c.role));
  // A bowling type that does not suit the new role goes back to "Any" (the server would refuse it).
  const suits = (style: string, role: string) => !style || !role || !!o.bowling_styles.find((s) => s.value === style)?.roles.includes(role);
  const setRole = (role: string) => setC((v) => ({ ...v, role, bowling_style: suits(v.bowling_style, role) ? v.bowling_style : "" }));
  const criteria: ScoutCriteria = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v || null]));
  const short = coins !== undefined && coins < st.fee_coins;
  const canSend = st.weekly_trip_available || x.unlocked;

  const run = async (work: () => Promise<string>) => {
    setBusy(true); setNote(null);
    // The note waits for the refreshed list, so a "joined your squad" line never sits beside a stale Sign button.
    let msg: string;
    try { msg = await work(); } catch (e) { msg = e instanceof ApiError ? e.message : "Something went wrong. Try again."; }
    try { await reload(); await useServer.getState().refreshHome(); } finally { setNote(msg); setBusy(false); }
  };
  const send = (kind: "weekly" | "ad") => run(async () => { await scoutApi.send(criteria, kind); setC(blank); return "Your scout is back with three prospects."; });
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

  return shell(
    <>
      <div className="raise" style={{ padding: 12, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, textAlign: "center" }}>
        <div><div className="lbl">Weekly trip</div><div className="serif" style={{ fontSize: 20 }}>{st.weekly_trip_available ? "Ready" : "Used"}</div></div>
        <div><div className="lbl">Your Coins</div><div className="serif num" style={{ fontSize: 20, color: "var(--bail)" }}>{coins ?? "…"}</div></div>
        <div><div className="lbl">Week resets</div><div className="serif num" style={{ fontSize: 20 }}>{days(st.week_ends_in_seconds)}</div><div style={{ fontSize: 12, color: "var(--muted)" }}>{resetAt(st.week_ends_in_seconds)}</div></div>
      </div>

      <section className="card" aria-labelledby="scout-where" style={{ padding: 14, display: "grid", gap: 10 }}>
        <h2 id="scout-where" className="serif" style={h2}>Where to look</h2>
        {canSend ? (
          <>
            <div style={{ fontSize: 14, color: "var(--muted)" }}>Tell your scout what you need. Leave a choice on Any to search wider. They bring back {st.prospects_per_trip} players aged 17 to 20.</div>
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
                <button type="button" className="btn p" disabled={busy || short} onClick={() => void send("weekly")}
                  aria-label={`Send scout for ${st.fee_coins} Coins`}>{busy ? "Working…" : "Send scout"}</button>
                <span className="num" style={{ fontSize: 14 }}><span style={{ color: "var(--bail)", fontWeight: 700 }}>{st.fee_coins} Coins</span>{short ? <span style={{ color: "var(--muted)" }}>. You have {coins}.</span> : null}</span>
              </div>
            ) : (
              <button type="button" className="btn p" style={{ justifySelf: "start" }} disabled={busy} onClick={() => void send("ad")}>{busy ? "Working…" : "Send extra trip, free"}</button>
            )}
          </>
        ) : (
          <div style={{ fontSize: 14 }}>Your scout has been out this week. The next trip opens in {days(st.week_ends_in_seconds)}.</div>
        )}
        {provider && x.can_watch && !st.weekly_trip_available ? (
          <button type="button" className="btn s" style={{ justifySelf: "start" }} disabled={busy} onClick={() => void watch()}>Watch a video for one extra trip</button>
        ) : null}
        {note ? <div role="status" style={{ fontSize: 13, color: "var(--muted)" }}>{note}</div> : null}
      </section>

      <section className="card" aria-labelledby="scout-found" style={{ padding: 14, display: "grid", gap: 10 }}>
        <h2 id="scout-found" className="serif" style={h2}>This week&apos;s prospects</h2>
        {st.trips.length === 0
          ? <div style={{ fontSize: 14, color: "var(--muted)" }}>No prospects yet. Send your scout and the players they find appear here.</div>
          : [...st.trips].reverse().map((t, i) => (
            <div key={t.id} style={{ display: "grid", gap: 10 }}>
              {i > 0 ? <div className="div" aria-hidden /> : null}
              <Trip t={t} busy={busy} onSign={(p) => void sign(p)} />
            </div>
          ))}
      </section>

      <section aria-labelledby="scout-how" style={{ display: "grid", gap: 6, padding: "0 2px" }}>
        <h2 id="scout-how" className="serif" style={{ ...h2, fontSize: 17 }}>How scouting works</h2>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "var(--muted)", display: "grid", gap: 4 }}>
          <li>One trip a week costs {st.fee_coins} Coins. The week is the same for every player worldwide: it starts Monday 00:00 UTC, which is {resetAt(st.week_ends_in_seconds)} where you are.</li>
          <li>You can sign one player from each trip, for {lakh(st.sign_price_lakh)} from your Purse. You need a free squad place.</li>
          <li>Skills shown are exact. How good a player becomes is an estimate, not a promise.</li>
          <li>Players you do not sign move on when the week ends.</li>
        </ul>
      </section>
    </>
  );
}
