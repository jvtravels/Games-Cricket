import { useState } from "react";
import { Phone } from "../../../ui/kit";
import { PlayerRow } from "../../../ui/game";
import { navigate } from "../../../nav";
import { api } from "../../../api/client";
import { qk, reloadClub, useApiQuery, useRoster } from "../../../api/queries";
import { FieldNote } from "../../../ui/field";
import { checkLakh } from "../../../validate";
import { BackBtn, KV, State, errMsg, lakh } from "./shared";

const num = (s: string) => Math.floor(Number(s.replace(/[^0-9]/g, "")) || 0);

export function ServerSell() {
  const roster = useRoster().data;
  const [pid, setPid] = useState<string | null>(null);
  const [reserve, setReserve] = useState("");
  const [hours, setHours] = useState(24);
  const [buyNow, setBuyNow] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [confirmRelease, setConfirmRelease] = useState(false);
  const typical = useApiQuery(qk.typicalPrice(pid ?? undefined), () => (pid ? api.typicalPrice(pid) : Promise.resolve(null)));
  const players = [...(roster?.players ?? [])].sort((a, b) => b.rating - a.rating);
  const p = players.find((x) => x.id === pid);
  const reserveN = num(reserve), buyN = num(buyNow);
  const reserveProblem = reserve ? checkLakh(reserveN, 10, 10000, "Starting price") : null;
  const buyProblem = buyNow ? (buyN <= reserveN ? "Buy now must be higher than the starting price." : checkLakh(buyN, 11, 20000, "Buy now price")) : null;
  const valid = reserveN >= 10 && !reserveProblem && !buyProblem;
  const typ = typical.data?.typical_lakh ?? null;

  const reload = () => reloadClub();
  const list = async () => {
    if (!p) return;
    setBusy(true); setErr(null);
    try { const a = await api.listPlayer({ player_id: p.id, reserve_lakh: reserveN, duration_hours: hours, buy_now_lakh: buyN > 0 ? buyN : null }); await reload(); setDone(a.id); }
    catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  const release = async () => {
    if (!p) return;
    setBusy(true); setErr(null);
    try { await api.releasePlayer(p.id); await reload(); setPid(null); setConfirmRelease(false); }
    catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };

  if (done) return (
    <Phone active="Market" title="Sell a player">
      <State tone="ok" icon="shield" label="Listed" title={`${p?.name ?? "Your player"} is on the market`}>Bidding is open. You can cancel while there are no bids.</State>
      <button type="button" className="btn p" onClick={() => navigate("s13")}>My listings</button>
      <button type="button" className="btn s" onClick={() => navigate(`bid?l=${done}`)}>View the auction</button>
    </Phone>
  );

  return (
    <Phone active="Market" title="Sell or release" sub={p ? p.name : "Choose a player"}>
      <BackBtn label={p ? "players" : "market"} onClick={p ? () => { setPid(null); setErr(null); setConfirmRelease(false); } : () => navigate("market")} />
      {!roster && <div style={{ color: "var(--muted)" }}>Loading your squad…</div>}
      {!p && roster && players.length === 0 && <State icon="user" label="Empty" title="You have no players to sell" />}
      {!p && players.map((x) => (
        <button type="button" key={x.id} onClick={() => { setPid(x.id); setErr(null); }} style={{ all: "unset", cursor: "pointer", display: "block" }} aria-label={`${x.name}, ${x.role}, rating ${x.rating}`}>
          <PlayerRow n={x.name} role={`${x.role}, ${x.age}`} ovr={x.rating} h={60} sub={<span style={{ fontSize: 12, color: "var(--muted)" }}>{x.tradable ? "Can be sold" : "Locked for now"}</span>} />
        </button>
      ))}
      {p && <>
        <PlayerRow n={p.name} role={`${p.role}, ${p.age}`} ovr={p.rating} h={64} />
        {!p.tradable && <State tone="warn" icon="lock" label="Locked" title="This player can't be sold yet">New starters are locked for a short period. You can still release them.</State>}
        <div className="card" style={{ padding: "6px 14px" }}>
          <KV k="Typical sale price" v={typical.data?.typical_lakh != null ? lakh(typical.data.typical_lakh) : typical.loading ? "…" : "Not enough sales yet"} />
          {typical.data?.typical_lakh != null && <KV k="Based on" v={`${typical.data.sample_size} recent sales`} />}
        </div>
        <label className="lbl" htmlFor="rsv">Starting price (₹ lakh, 10 to 10000)</label>
        <input id="rsv" className="card num" inputMode="numeric" maxLength={5} aria-invalid={!!reserveProblem} aria-describedby="rsv-note" value={reserve} onChange={(e) => setReserve(e.target.value.replace(/[^0-9]/g, ""))} style={{ height: 48, padding: "0 12px", fontSize: 20, color: "var(--ink)" }} />
        <FieldNote id="rsv-note" problem={reserveProblem} hint={reserve ? `That is ${lakh(reserveN)}.` : "Whole lakh only. 100 lakh = 1 crore."} />
        {typ !== null && reserveN !== typ && <button type="button" className="btn s" style={{ justifySelf: "start", minHeight: 44 }} onClick={() => setReserve(String(Math.min(10000, Math.max(10, typ))))}>Use the typical price, {lakh(typ)}</button>}
        <div className="lbl">Duration</div>
        <div className="row" style={{ gap: 8 }} role="group" aria-label="Duration">
          {[2, 12, 24].map((h) => <button type="button" key={h} aria-pressed={hours === h} className={hours === h ? "btn p" : "btn s"} style={{ flex: 1 }} onClick={() => setHours(h)}>{h} hours</button>)}
        </div>
        <label className="lbl" htmlFor="bn">Buy now price (optional, ₹ lakh)</label>
        <input id="bn" className="card num" inputMode="numeric" maxLength={5} aria-invalid={!!buyProblem} aria-describedby="bn-note" value={buyNow} onChange={(e) => setBuyNow(e.target.value.replace(/[^0-9]/g, ""))} style={{ height: 48, padding: "0 12px", fontSize: 20, color: "var(--ink)" }} />
        <FieldNote id="bn-note" problem={buyProblem} hint="Leave empty for no instant-buy price." />
        {valid && reserveN > 0 && <div style={{ fontSize: 13, color: "var(--muted)" }}>Starts at {lakh(reserveN)}{buyN > 0 ? `, buy now ${lakh(buyN)}` : ""}, open for {hours} hours.</div>}
        {err && <State tone="err" icon="lock" label="Not done" title={err} />}
        <button type="button" className="btn p" style={{ width: "100%", minHeight: 52 }} disabled={busy || !p.tradable || !valid} onClick={() => void list()}>{busy ? "Listing…" : "List for auction"}</button>
        <div className="div" />
        {!confirmRelease
          ? <button type="button" className="btn s" style={{ width: "100%" }} disabled={busy} onClick={() => setConfirmRelease(true)}>Release this player</button>
          : <State tone="warn" icon="lock" label="Release" title={`Release ${p.name}?`}>They leave your club for good and nothing is paid back.
              <div className="row" style={{ gap: 8, marginTop: 8 }}><button type="button" className="btn s" style={{ flex: 1 }} onClick={() => setConfirmRelease(false)}>Keep</button><button type="button" className="btn p" style={{ flex: 1 }} disabled={busy} onClick={() => void release()}>{busy ? "Releasing…" : "Release"}</button></div></State>}
      </>}
    </Phone>
  );
}
