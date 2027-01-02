import { useState } from "react";
import { FieldNote } from "../../../ui/field";
import { checkMoney, moneyUnit } from "../../../money";
import { Phone } from "../../../ui/kit";
import { PlayerRow } from "../../../ui/game";
import { navigate } from "../../../nav";
import { api, tradesApi, type Trade, type ClubHit } from "../../../api/client";
import { useServer } from "../../../api/server";
import { BackBtn, KV, State, errMsg, lakh, useFetched } from "../market/shared";
import { SPEC_LABEL } from "../Specialisations";

type Player = Trade["give"][number];
const OPEN = "open";
const STATUS: Record<string, string> = { open: "Open", accepted: "Accepted", declined: "Declined", cancelled: "Cancelled", countered: "Countered", expired: "Expired" };
const MAX_SIDE = 2;
// "Fast bowler, strike bowler, age 27": the role plus the best specialisation, when the player has one
const desc = (p: Player) => `${p.role}${p.specialisations[0] ? `, ${SPEC_LABEL[p.specialisations[0]].toLowerCase()}` : ""}, age ${p.age}`;

const until = (iso: string) => {
  const ms = Date.parse(iso) - Date.now();
  if (Number.isNaN(ms)) return "";
  if (ms <= 0) return "expiring";
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m left` : `${m}m left`;
};
// "give" and "get" in the API are the proposer's. Translate to my side.
const mineGive = (t: Trade) => (t.direction === "sent" ? t.give : t.get);
const mineGet = (t: Trade) => (t.direction === "sent" ? t.get : t.give);

const Players = ({ title, list }: { title: string; list: Player[] }) => (
  <div style={{ display: "grid", gap: 8 }}>
    <div className="lbl">{title}</div>
    {list.length === 0 ? <div style={{ fontSize: 14, color: "var(--muted)" }}>No players</div>
      : list.map((p) => <PlayerRow key={p.id} n={p.name} role={desc(p)} ovr={p.rating} />)}
  </div>
);

function Money({ t }: { t: Trade }) {
  if (t.topup_lakh <= 0) return null;
  return (
    <div className="card" style={{ padding: "6px 14px" }}>
      {t.direction === "sent"
        ? <><KV k="You pay" v={lakh(t.topup_lakh)} /><KV k="Fee, held with it" v={lakh(t.fee_lakh)} /></>
        : <KV k="You receive" v={lakh(t.topup_lakh)} />}
    </div>
  );
}

function Row({ t, onOpen }: { t: Trade; onOpen: () => void }) {
  const give = mineGive(t), get = mineGet(t);
  const names = (l: Player[]) => (l.length ? l.map((p) => p.name).join(", ") : "nobody");
  return (
    <button type="button" onClick={onOpen} className="card" style={{ all: "unset", cursor: "pointer", display: "grid", gap: 6, padding: 12, borderRadius: 6, border: "1px solid var(--line)", background: "var(--card)" }} aria-label={`Trade with ${t.other_club_name}, ${STATUS[t.status] ?? t.status}`}>
      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
        <span className="serif" style={{ fontWeight: 800, fontSize: 17 }}>{t.other_club_name}</span>
        <span className="chip" style={{ height: 22, fontSize: 12 }}>{STATUS[t.status] ?? t.status}</span>
      </div>
      <div style={{ fontSize: 14 }}>You get: {names(get)}</div>
      <div style={{ fontSize: 14 }}>You give: {names(give)}{t.direction === "sent" && t.topup_lakh > 0 ? ` and ${lakh(t.topup_lakh)}` : ""}</div>
      {t.direction === "received" && t.topup_lakh > 0 && <div style={{ fontSize: 14 }}>They add {lakh(t.topup_lakh)}</div>}
      {t.status === OPEN && <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{until(t.expires_at)}</div>}
    </button>
  );
}

function Detail({ t, onBack, onChanged, onCounter }: { t: Trade; onBack: () => void; onChanged: (t: Trade) => void; onCounter: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ask, setAsk] = useState<"accept" | "decline" | null>(null);
  const run = async (f: () => Promise<Trade>) => {
    setBusy(true); setErr(null); setAsk(null);
    try { const n = await f(); await useServer.getState().load(); onChanged(n); }
    catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  const open = t.status === OPEN;
  return (
    <Phone active="Market" title="Trade" sub={`${t.direction === "sent" ? "To" : "From"} ${t.other_club_name}`}>
      <BackBtn label="trades" onClick={onBack} />
      <div className="row" style={{ gap: 8 }}><span className="chip" style={{ height: 24 }}>{STATUS[t.status] ?? t.status}</span>{open && <span className="num" style={{ fontSize: 13, color: "var(--muted)" }}>{until(t.expires_at)}</span>}</div>
      <Players title="You get" list={mineGet(t)} />
      <Players title="You give" list={mineGive(t)} />
      <Money t={t} />
      {t.counter_of && <div style={{ fontSize: 13, color: "var(--muted)" }}>This is a counter offer.</div>}
      {err && <State tone="err" icon="lock" label="Not done" title={err} />}
      {open && t.direction === "received" && !ask && <>
        <button type="button" className="btn p" style={{ width: "100%", minHeight: 52 }} disabled={busy} onClick={() => setAsk("accept")}>Accept trade</button>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn s" style={{ flex: 1 }} disabled={busy} onClick={onCounter}>Counter</button>
          <button type="button" className="btn s" style={{ flex: 1 }} disabled={busy} onClick={() => setAsk("decline")}>Decline</button>
        </div>
      </>}
      {open && t.direction === "received" && ask && (
        <State tone="warn" icon="lock" label="Confirm" title={ask === "accept" ? "Accept this trade?" : "Decline this trade?"}>
          {ask === "accept" ? "The players and money move straight away. This cannot be undone." : "The offer closes. The other club can send a new one."}
          <div className="row" style={{ gap: 8, marginTop: 8 }}>
            <button type="button" className="btn p" style={{ flex: 1 }} disabled={busy} onClick={() => void run(() => (ask === "accept" ? tradesApi.accept(t.id) : tradesApi.decline(t.id)))}>{busy ? "Working…" : ask === "accept" ? "Yes, accept" : "Yes, decline"}</button>
            <button type="button" className="btn s" style={{ flex: 1 }} disabled={busy} onClick={() => setAsk(null)}>Go back</button>
          </div>
        </State>
      )}
      {open && t.direction === "sent" && <button type="button" className="btn s" style={{ width: "100%" }} disabled={busy} onClick={() => void run(() => tradesApi.cancel(t.id))}>{busy ? "Working…" : "Cancel offer"}</button>}
      {t.status === "accepted" && <State tone="ok" icon="user" label="Done" title="Trade complete">The players have moved. Check your squad and lineup.<div style={{ marginTop: 8 }}><button type="button" className="btn p" onClick={() => navigate("squad")}>Open squad</button></div></State>}
    </Phone>
  );
}


// Counter composer. A counter swaps roles: I become the proposer to the original proposer.
// The only players known to be tradable between the two clubs are the ones in the original offer.
function Counter({ t, onBack, onDone }: { t: Trade; onBack: () => void; onDone: (n: Trade) => void }) {
  const myPlayers = t.get, theirPlayers = t.give; // received offer: get = mine, give = theirs
  const [give, setGive] = useState<string[]>(myPlayers.map((p) => p.id));
  const [get, setGet] = useState<string[]>(theirPlayers.map((p) => p.id));
  const [topup, setTopup] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toggle = (set: (f: (s: string[]) => string[]) => void, id: string) =>
    set((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= MAX_SIDE ? s : [...s, id]));
  const u = moneyUnit();
  const topupN = topup ? u.parse(topup) || 0 : 0;
  const topupProblem = topup ? checkMoney(topupN, 0, 1500, "Money added") : null;
  const submit = async () => {
    setBusy(true); setErr(null);
    try { const n = await tradesApi.counter(t.id, { give_player_ids: give, get_player_ids: get, topup_lakh: topupN }); await useServer.getState().load(); onDone(n); }
    catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  const pick = (list: Player[], sel: string[], set: (f: (s: string[]) => string[]) => void) => (
    <div style={{ display: "grid", gap: 8 }}>
      {list.map((p) => (
        <label key={p.id} className="row" style={{ gap: 8, alignItems: "center" }}>
          <input type="checkbox" checked={sel.includes(p.id)} onChange={() => toggle(set, p.id)} style={{ width: 22, height: 22 }} aria-label={p.name} />
          <div style={{ flex: 1 }}><PlayerRow n={p.name} role={desc(p)} ovr={p.rating} /></div>
        </label>
      ))}
    </div>
  );
  return (
    <Phone active="Market" title="Counter offer" sub={`To ${t.other_club_name}`}>
      <BackBtn label="trade" onClick={onBack} />
      <div style={{ fontSize: 14, color: "var(--muted)" }}>Choose up to {MAX_SIDE} players each way. Your counter replaces their offer, and they have 24 hours to answer.</div>
      <div className="lbl">You ask for</div>
      {pick(theirPlayers, get, setGet)}
      <div className="lbl">You give</div>
      {myPlayers.length === 0 ? <div style={{ fontSize: 14, color: "var(--muted)" }}>No players of yours were in the original offer.</div> : pick(myPlayers, give, setGive)}
      <label className="lbl" htmlFor="tu">Add money ({u.symbol} {u.name}, up to {lakh(1500)}). A 5% fee is held with it.</label>
      <input id="tu" className="card num" inputMode={u.inputMode} maxLength={6} aria-invalid={!!topupProblem} value={topup} placeholder="0" onChange={(e) => setTopup(u.clean(e.target.value))} style={{ height: 48, padding: "0 12px", fontSize: 20, color: "var(--ink)" }} />
      <FieldNote id="tu-note" problem={topupProblem} />
      {topupN > 0 && !topupProblem && <div style={{ fontSize: 13, color: "var(--muted)" }}>You would pay {lakh(topupN)} plus a fee, held until they answer.</div>}
      {err && <State tone="err" icon="lock" label="Not done" title={err} />}
      <button type="button" className="btn p" style={{ width: "100%", minHeight: 52 }} disabled={busy || !!topupProblem || get.length === 0 || (give.length === 0 && topupN === 0)} onClick={() => void submit()}>{busy ? "Sending…" : "Send counter offer"}</button>
    </Phone>
  );
}

// New offer: find a club, see its tradable players, choose up to 2 each way, optionally add money.
function NewOffer({ onBack, onDone }: { onBack: () => void; onDone: (n: Trade) => void }) {
  const mine = useFetched(() => api.roster(), [], 0);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<ClubHit[] | null>(null);
  const [club, setClub] = useState<ClubHit | null>(null);
  const theirs = useFetched(() => (club ? tradesApi.clubPlayers(club.id) : Promise.resolve([])), [club?.id], 0);
  const [give, setGive] = useState<string[]>([]);
  const [get, setGet] = useState<string[]>([]);
  const [topup, setTopup] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toggle = (set: (f: (s: string[]) => string[]) => void, id: string) =>
    set((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= MAX_SIDE ? s : [...s, id]));
  const u = moneyUnit();
  const topupN = topup ? u.parse(topup) || 0 : 0;
  const topupProblem = topup ? checkMoney(topupN, 0, 1500, "Money added") : null;
  const search = async () => {
    setErr(null);
    try { setHits(await tradesApi.searchClubs(q.trim())); } catch (e) { setErr(errMsg(e)); }
  };
  const submit = async () => {
    if (!club) return;
    setBusy(true); setErr(null);
    try { const n = await tradesApi.offer({ to_club_id: club.id, give_player_ids: give, get_player_ids: get, topup_lakh: topupN }); await useServer.getState().load(); onDone(n); }
    catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  const pick = (list: { id: string; name: string; role: string; age: number; rating: number }[], sel: string[], set: (f: (s: string[]) => string[]) => void) => (
    <div style={{ display: "grid", gap: 8 }}>
      {list.map((p) => (
        <label key={p.id} className="row" style={{ gap: 8, alignItems: "center" }}>
          <input type="checkbox" checked={sel.includes(p.id)} onChange={() => toggle(set, p.id)} style={{ width: 22, height: 22 }} aria-label={p.name} />
          <div style={{ flex: 1 }}><PlayerRow n={p.name} role={`${p.role}, age ${p.age}`} ovr={p.rating} /></div>
        </label>
      ))}
    </div>
  );
  const myTradable = (mine.data?.players ?? []).filter((p) => p.tradable);
  return (
    <Phone active="Market" title="New trade offer" sub={club ? `To ${club.name}` : "Find a club"}>
      <BackBtn label={club ? "club search" : "trades"} onClick={club ? () => { setClub(null); setGive([]); setGet([]); } : onBack} />
      {!club && (
        <>
          <label className="lbl" htmlFor="cs">Club name (at least 2 letters)</label>
          <div className="row" style={{ gap: 8 }}>
            <input id="cs" className="card" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && q.trim().length >= 2) void search(); }} style={{ flex: 1, height: 48, padding: "0 12px", fontSize: 16, color: "var(--ink)" }} />
            <button type="button" className="btn p" disabled={q.trim().length < 2} onClick={() => void search()}>Search</button>
          </div>
          {hits && hits.length === 0 && <State icon="user" label="No clubs" title="No club matches that name">Try the first letters of the club&apos;s name.</State>}
          {hits?.map((h) => (
            <button key={h.id} type="button" className="card row" style={{ all: "unset", cursor: "pointer", display: "flex", boxSizing: "border-box", width: "100%", minHeight: 52, padding: "0 12px", alignItems: "center", gap: 8, border: "1px solid var(--line)" }} onClick={() => setClub(h)}>
              <span style={{ flex: 1, fontWeight: 700 }}>{h.name}</span><span style={{ color: "var(--muted)" }}>{h.city}</span>
            </button>
          ))}
        </>
      )}
      {club && (
        <>
          <div style={{ fontSize: 14, color: "var(--muted)" }}>Choose up to {MAX_SIDE} players each way. They have 24 hours to answer.</div>
          <div className="lbl">You ask for</div>
          {theirs.loading && !theirs.data && <div style={{ color: "var(--muted)" }} role="status">Loading their players…</div>}
          {theirs.error && <State tone="err" icon="clock" label="Couldn't load" title="Their players didn't load">{theirs.error}</State>}
          {theirs.data && theirs.data.length === 0 && <State icon="lock" label="Locked" title="No players available to trade">New clubs keep their starting squad for 28 days.</State>}
          {theirs.data && theirs.data.length > 0 && pick(theirs.data, get, setGet)}
          <div className="lbl">You give</div>
          {mine.data && myTradable.length === 0 && <div style={{ fontSize: 14, color: "var(--muted)" }}>None of your players can be traded yet. You can still add money.</div>}
          {myTradable.length > 0 && pick(myTradable, give, setGive)}
          <label className="lbl" htmlFor="tu2">Add money ({u.symbol} {u.name}, up to {lakh(1500)}). A 5% fee is held with it.</label>
          <input id="tu2" className="card num" inputMode={u.inputMode} maxLength={6} aria-invalid={!!topupProblem} value={topup} placeholder="0" onChange={(e) => setTopup(u.clean(e.target.value))} style={{ height: 48, padding: "0 12px", fontSize: 20, color: "var(--ink)" }} />
          <FieldNote id="tu-note" problem={topupProblem} />
      {topupN > 0 && !topupProblem && <div style={{ fontSize: 13, color: "var(--muted)" }}>You would pay {lakh(topupN)} plus a fee, held until they answer.</div>}
        </>
      )}
      {err && <State tone="err" icon="lock" label="Not done" title={err} />}
      {club && <button type="button" className="btn p" style={{ width: "100%", minHeight: 52 }} disabled={busy || !!topupProblem || get.length === 0 || (give.length === 0 && topupN === 0)} onClick={() => void submit()}>{busy ? "Sending…" : "Send offer"}</button>}
    </Phone>
  );
}

export function ServerTrades() {
  const r = useFetched(() => tradesApi.list(), [], 15000);
  const [sel, setSel] = useState<{ id: string; counter: boolean } | null>(null);
  const [composing, setComposing] = useState(false);
  const [tab, setTab] = useState<"received" | "sent">("received");
  const list = r.data ?? [];
  const t = sel ? list.find((x) => x.id === sel.id) : undefined;
  const refresh = (n?: Trade) => { void r.reload(); if (n && n.id !== sel?.id) setSel({ id: n.id, counter: false }); };

  if (composing) return <NewOffer onBack={() => setComposing(false)} onDone={(n) => { setComposing(false); setTab("sent"); setSel({ id: n.id, counter: false }); void r.reload(); }} />;
  if (sel && t && sel.counter) return <Counter t={t} onBack={() => setSel({ id: t.id, counter: false })} onDone={(n) => { setSel({ id: n.id, counter: false }); void r.reload(); }} />;
  if (sel && t) return <Detail t={t} onBack={() => setSel(null)} onChanged={(n) => refresh(n)} onCounter={() => setSel({ id: t.id, counter: true })} />;

  const shown = list.filter((x) => x.direction === tab);
  const waiting = list.filter((x) => x.direction === "received" && x.status === OPEN).length;
  return (
    <Phone active="Market" title="Trades" sub={r.data ? `${waiting} waiting for you` : ""}>
      <BackBtn label="market" onClick={() => navigate("market")} />
      <div className="row" style={{ gap: 8 }} role="group" aria-label="Direction">
        {(["received", "sent"] as const).map((k) => <button type="button" key={k} aria-pressed={tab === k} className={tab === k ? "btn p" : "btn s"} style={{ flex: 1 }} onClick={() => setTab(k)}>{k === "received" ? "Received" : "Sent"}</button>)}
      </div>
      <button type="button" className="btn p" style={{ width: "100%", minHeight: 48 }} onClick={() => setComposing(true)}>New trade offer</button>
      {r.loading && !r.data && <div style={{ color: "var(--muted)" }} role="status">Loading your trades…</div>}
      {r.error && !r.data && <State tone="err" icon="clock" label="Couldn't load" title="Your trades didn't load">{r.error}<div style={{ marginTop: 8 }}><button type="button" className="btn s" onClick={() => void r.reload()}>Try again</button></div></State>}
      {r.data && shown.length === 0 && <State icon="user" label="No trades" title={tab === "received" ? "No offers received" : "You haven't sent any offers"}>{tab === "received" ? "When another club offers you a trade, it shows up here." : "Offers you send to other clubs show up here."}</State>}
      {shown.length > 0 && <div role="list" style={{ display: "grid", gap: 10 }}>{shown.map((x) => <div role="listitem" key={x.id}><Row t={x} onOpen={() => setSel({ id: x.id, counter: false })} /></div>)}</div>}
    </Phone>
  );
}
