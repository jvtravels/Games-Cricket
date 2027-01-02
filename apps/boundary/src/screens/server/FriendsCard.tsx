import { useState, useEffect } from "react";
import { ApiError } from "../../api/client";
import { FieldNote } from "../../ui/field";
import { checkName } from "../../validate";
import { friendsApi, type CompareOut, type FriendClub, type FriendsOut } from "../../api/friends";

const Row = ({ k, a, b }: { k: string; a: number; b: number }) => (
  <div className="row num" style={{ justifyContent: "space-between", fontSize: 14, gap: 8 }}>
    <b style={{ color: a >= b ? "var(--ink)" : "var(--muted)" }}>{a}</b><span style={{ color: "var(--muted)", fontSize: 12 }}>{k}</span><b style={{ color: b >= a ? "var(--ink)" : "var(--muted)" }}>{b}</b>
  </div>
);

/** Friends by club name, with an aggregate-only compare. Hidden while the server flag is off (the call 404s). */
export function FriendsCard() {
  const [d, setD] = useState<FriendsOut | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [cmp, setCmp] = useState<CompareOut | null>(null);
  const reload = async () => { try { setD(await friendsApi.list()); } catch { setD(null); } };
  useEffect(() => { let on = true; friendsApi.list().then((r) => { if (on) setD(r); }, () => { if (on) setD(null); }); return () => { on = false; }; }, []);
  if (!d) return null;

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true); setNote(null);
    try { await fn(); if (ok) setNote(ok); } catch (e) { setNote(e instanceof ApiError ? e.message : "Something went wrong. Try again."); }
    finally { setBusy(false); await reload(); }
  };
  const compare = async (f: FriendClub) => { try { setCmp(await friendsApi.compare(f.club_id)); } catch (e) { setNote(e instanceof ApiError ? e.message : "Couldn't compare."); } };
  const btn = (label: string, on: () => void, off = false) => <button type="button" className="btn s" style={{ minHeight: 44, padding: "0 12px" }} disabled={busy || off} onClick={on}>{label}</button>;
  const line = (f: FriendClub, actions: React.ReactNode) => (
    <div key={f.club_id} className="row" style={{ justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
      <span style={{ fontSize: 14, overflowWrap: "anywhere" }}>{f.name} <span style={{ color: "var(--muted)", fontSize: 12 }}>{f.city}</span></span>
      <span className="row" style={{ gap: 6 }}>{actions}</span>
    </div>
  );

  return (
    <section className="card" aria-label="Friends" style={{ padding: 12, display: "grid", gap: 10 }}>
      <div className="lbl">Friends</div>
      <div className="row" style={{ gap: 8 }}>
        <input aria-label="Club name to add" aria-invalid={!!checkName(name)} value={name} onChange={(e) => setName(e.target.value)} placeholder="Club name" maxLength={32}
          onKeyDown={(e) => { if (e.key === "Enter" && name.trim().length >= 2 && !checkName(name) && !busy) void run(async () => { await friendsApi.request(name.trim()); setName(""); }, "Request sent."); }}
          style={{ flex: 1, minWidth: 0, minHeight: 44, padding: "0 10px", background: "var(--panel)", color: "var(--ink)", border: "1px solid var(--line)", borderRadius: 6, font: "inherit" }} />
        {btn("Add", () => void run(async () => { await friendsApi.request(name.trim()); setName(""); }, "Request sent."), name.trim().length < 2 || !!checkName(name))}
      </div>
      <FieldNote id="friend-note" problem={checkName(name)} />
      {d.incoming.map((f) => line(f, <>{btn("Accept", () => void run(() => friendsApi.accept(f.club_id)))}{btn("Decline", () => void run(() => friendsApi.remove(f.club_id)))}</>))}
      {d.outgoing.map((f) => line(f, <>{<span style={{ fontSize: 12, color: "var(--muted)" }}>Waiting</span>}{btn("Cancel", () => void run(() => friendsApi.remove(f.club_id)))}</>))}
      {d.friends.map((f) => line(f, <>{btn("Compare", () => void compare(f))}{btn("Remove", () => void run(async () => { await friendsApi.remove(f.club_id); setCmp(null); }))}</>))}
      {d.friends.length + d.incoming.length + d.outgoing.length === 0 ? <div style={{ fontSize: 13, color: "var(--muted)" }}>Add a friend by their exact club name to compare squads.</div> : null}
      {cmp ? (
        <div className="raise" style={{ padding: 12, display: "grid", gap: 6 }} aria-label="Compare">
          <div className="row" style={{ justifyContent: "space-between", fontWeight: 700 }}><span>{cmp.me.name}</span><span>{cmp.them.name}</span></div>
          <Row k="Top 11 total" a={cmp.me.top11_total} b={cmp.them.top11_total} />
          <Row k="Top 11 average" a={cmp.me.top11_average} b={cmp.them.top11_average} />
          <Row k="Squad size" a={cmp.me.squad_size} b={cmp.them.squad_size} />
          <Row k="Days in game" a={cmp.me.age_days} b={cmp.them.age_days} />
          {cmp.head_to_head && (
            <div style={{ borderTop: "1px dashed var(--line)", paddingTop: 8, display: "grid", gap: 6 }} aria-label="Head to head">
              <div className="lbl">Head to head</div>
              {cmp.head_to_head.played === 0 ? <div style={{ fontSize: 13, color: "var(--muted)" }}>You haven&apos;t played each other yet.</div> : <>
                <div className="num" style={{ fontSize: 15, fontWeight: 700 }}>
                  {cmp.head_to_head.my_wins} won, {cmp.head_to_head.their_wins} lost{cmp.head_to_head.other ? `, ${cmp.head_to_head.other} tied or no result` : ""} in {cmp.head_to_head.played}
                </div>
                <div className="row" style={{ gap: 4 }} aria-label="Recent meetings, newest first">
                  {cmp.head_to_head.recent.map((m) => {
                    const t = m.won === null ? "T" : m.won ? "W" : "L";
                    return <span key={m.fixture_id} className="num" title={m.result_text ?? undefined} aria-label={m.won === null ? "Tied or no result" : m.won ? "Won" : "Lost"} style={{ width: 28, height: 28, display: "grid", placeItems: "center", borderRadius: 6, fontWeight: 800, fontSize: 13, background: t === "W" ? "#3D63F5" : "var(--card)", color: t === "W" ? "#fff" : "var(--text)", border: "1px solid var(--line)" }}>{t}</span>;
                  })}
                </div>
              </>}
            </div>
          )}
          <div style={{ fontSize: 12, color: "var(--muted)" }}>Totals only. Players, purse and tactics stay private.</div>
        </div>
      ) : null}
      {note ? <div role="status" style={{ fontSize: 13, color: "var(--muted)" }}>{note}</div> : null}
    </section>
  );
}
