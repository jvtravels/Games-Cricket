import { useEffect, useState } from "react";
import { Phone } from "../../../ui/kit";
import { Ico } from "../../../ui/art";
import { Raise } from "../../../ui/game";
import { navigate } from "../../../nav";
import { useServer } from "../../../api/server";
import { usePrefs } from "../../../prefs";
import { lakh, Status } from "./shared";
import { PlayNowButton } from "../league/PlayNow";

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const Link = ({ icon, label, sub, to }: { icon: string; label: string; sub?: string; to: string }) => (
  <button onClick={() => navigate(to)} aria-label={label} className="row" style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", width: "100%", display: "flex", alignItems: "center", gap: 12, minHeight: 48, padding: "6px 0" }}>
    <span style={{ color: "var(--pitch-t)" }}><Ico n={icon} size={22} /></span>
    <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 15 }}>{label}</div>{sub && <div style={{ fontSize: 12, color: "var(--muted)" }}>{sub}</div>}</div>
    <span style={{ color: "var(--pitch-t)", fontSize: 20 }}>›</span>
  </button>
);

const STEPS = [
  { id: "squad", label: "Check your starting 11", sub: "Your best players are picked. Change anyone you like.", to: "squad" },
  { id: "plan", label: "Set your match plan", sub: "Choose how you bat and bowl. It is saved for you.", to: "s20" },
  { id: "league", label: "Join a league", sub: "Fixtures come from leagues. Find one that is open.", to: "leagues" },
] as const;

function FirstRun() {
  const done = usePrefs((s) => s.guideDone), hidden = usePrefs((s) => s.guideHidden);
  const mark = usePrefs((s) => s.markGuide), hide = usePrefs((s) => s.hideGuide);
  if (hidden || STEPS.every((s) => done.includes(s.id))) return null;
  return (
    <section className="raise" aria-label="Getting started" style={{ padding: "10px 14px", display: "grid", gap: 4 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="serif" style={{ fontSize: 18, fontWeight: 800 }}>Get started, {done.length} of {STEPS.length} done</div>
        <button type="button" className="btn g" onClick={hide} aria-label="Hide the getting started list" style={{ minHeight: 44 }}>Hide</button>
      </div>
      {STEPS.map((s) => {
        const ok = done.includes(s.id);
        return (
          <button key={s.id} type="button" onClick={() => { mark(s.id); navigate(s.to); }} style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", width: "100%", display: "flex", alignItems: "center", gap: 12, minHeight: 52, padding: "6px 0", borderTop: "1px dashed var(--line)" }}>
            <span aria-hidden style={{ width: 22, height: 22, borderRadius: 22, border: `2px solid ${ok ? "var(--pitch-t)" : "var(--line)"}`, background: ok ? "var(--pitch-t)" : "transparent", color: "#0B0C12", display: "grid", placeItems: "center", fontSize: 13, fontWeight: 800 }}>{ok ? "✓" : ""}</span>
            <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 15 }}>{s.label}{ok && <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>, done</span>}</div><div style={{ fontSize: 12, color: "var(--muted)" }}>{s.sub}</div></div>
          </button>
        );
      })}
      <div style={{ fontSize: 12, color: "var(--muted)", paddingTop: 6, borderTop: "1px dashed var(--line)" }}>Money: ₹ is your purse for buying players. L is lakh, 100 L = 1 Cr (crore). Coins are a separate currency and never mix with the purse.</div>
    </section>
  );
}

export function ServerHome() {
  const me = useServer((s) => s.me);
  const wallet = useServer((s) => s.wallet);
  const calendar = useServer((s) => s.calendar);
  const inbox = useServer((s) => s.inbox);
  const refresh = useServer((s) => s.refreshHome);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = async () => { setLoading(true); setError(await refresh()); setLoading(false); };
  // First load on mount: state is set only once the request settles (loading starts true).
  useEffect(() => {
    let live = true;
    void refresh().then((e) => { if (live) { setError(e); setLoading(false); } });
    return () => { live = false; };
  }, [refresh]);
  const ready = !!(calendar && inbox);
  const next = calendar?.[0];
  const club = me?.club;
  const mine = next && club ? (next.home_club_id === club.id ? { vs: "vs", opp: next.away_name } : { vs: "at", opp: next.home_name }) : null;
  return (
    <Phone active="Home" title={club?.name ?? "Home"} sub={club?.city}>
      <Status error={ready ? null : error} loading={loading && !ready} what="your club" onRetry={reload} />
      {error && ready && <div role="alert" style={{ fontSize: 12, color: "var(--ball-t)" }}>Couldn&apos;t refresh: {error}</div>}
      {ready && (
        <div className="card" style={{ padding: 16, background: "var(--hero, #1B2557)", border: 0 }} aria-label="Next fixture">
          {next && mine ? (
            <>
              <span className="chip">{next.status === "live" ? "Live now" : `${next.league_name}, round ${next.round}`}</span>
              <div className="serif" style={{ fontSize: 24, fontWeight: 800, margin: "10px 0 0", overflowWrap: "anywhere" }}>{mine.vs} {mine.opp}</div>
              <div style={{ fontSize: 13, opacity: 0.85 }}>{when(next.scheduled_at)}</div>
              {next.status === "live" && <button className="btn p" onClick={() => navigate("live")} aria-label="Open live match" style={{ marginTop: 14, width: "100%" }}>Open live match</button>}
            </>
          ) : (
            <>
              <span className="chip">Fixtures</span>
              <div className="serif" style={{ fontSize: 24, fontWeight: 800, margin: "10px 0 0" }}>No fixture scheduled</div>
              <div style={{ fontSize: 13, opacity: 0.85 }}>Join a league to get fixtures.</div>
              <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
                <PlayNowButton />
                <button className="btn s" onClick={() => navigate("leagues")} style={{ width: "100%" }}>Find a league</button>
              </div>
            </>
          )}
        </div>
      )}
      {ready && <FirstRun />}
      {wallet && (
        <button type="button" onClick={() => navigate("s41")} className="raise row" style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", display: "flex", gap: 20, padding: "10px 12px", flexWrap: "wrap" }}>
          <div><div className="lbl">Purse</div><div className="serif num" style={{ fontSize: 22, fontWeight: 800 }}>{lakh(wallet.purse_available)}</div>{wallet.purse_reserved > 0 && <div className="num" style={{ fontSize: 11, color: "var(--muted)" }}>Reserved {lakh(wallet.purse_reserved)}</div>}</div>
          <div><div className="lbl" style={{ color: "var(--bail)" }}>Coins</div><div className="serif num" style={{ fontSize: 22, fontWeight: 800, color: "var(--bail)" }}>{wallet.coins_available}</div></div>
          <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>, open wallet</span>
        </button>
      )}
      {ready && inbox && (
        <Raise style={{ padding: "6px 14px" }}>
          <div className="lbl" style={{ margin: "4px 0" }}>Inbox{inbox.unread > 0 ? `, ${inbox.unread} unread` : ""}</div>
          {inbox.items.length === 0 && <div style={{ fontSize: 13, color: "var(--muted)", padding: "6px 0 10px" }}>Nothing new yet. Outbids, wins and league news appear here.</div>}
          {inbox.items.slice(0, 3).map((it, i) => (
            <div key={it.seq} style={{ padding: "8px 0", borderTop: i ? "1px solid var(--line)" : "none" }}>
              <div style={{ fontSize: 14, fontWeight: it.seq > inbox.last_read_seq ? 800 : 600 }}>{it.title}</div>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>{it.body}</div>
            </div>
          ))}
        </Raise>
      )}
      <Raise style={{ padding: "4px 14px" }}>
        <Link icon="gavel" label="Market" sub="Browse and bid on auctions" to="market" />
        <Link icon="user" label="Squad" sub="Players, lineup and order" to="squad" />
        <Link icon="swap" label="Match plan" sub="Your saved batting and bowling plans" to="s20" />
      </Raise>
    </Phone>
  );
}
