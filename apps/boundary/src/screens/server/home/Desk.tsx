import type { ReactNode } from "react";
import { ClubBadge } from "../../../ui/ClubBadge";
import { Ico } from "../../../ui/art";
import { navigate } from "../../../nav";
import { lakh } from "../squad/shared";
import { fxLink } from "../league/shared";
import { useFocus } from "../../../prefs";
import type { Badge as BadgeT, Desk, DeskNext } from "../../../api/desk";

const Badge = ({ b, size }: { b: BadgeT; size: number }) => (
  <ClubBadge name={b.name} crest={b.crest} primary={b.kit_primary} secondary={b.kit_secondary} pattern={b.kit_pattern} size={size} />
);

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
};
const Lbl = ({ children }: { children: ReactNode }) => <div className="lbl" style={{ margin: "2px 0 6px" }}>{children}</div>;

/** Original floodlit ground at night: two light towers, beams, stands and a pitch strip with an amber seam. */
/* Floodlit sky with two soft beams from off-screen lights: sits behind the text, so it carries nothing busy. */
function Sky() {
  return (
    <svg aria-hidden viewBox="0 0 360 200" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
      <defs>
        <radialGradient id="sky" cx="50%" cy="0%" r="100%"><stop offset="0" stopColor="#27377F" /><stop offset=".6" stopColor="#1B2557" /><stop offset="1" stopColor="#14161F" /></radialGradient>
        <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F2F4FA" stopOpacity=".16" /><stop offset="1" stopColor="#8FB0FF" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width="360" height="200" fill="url(#sky)" />
      <polygon points="0,0 24,0 150,200 0,200" fill="url(#beam)" />
      <polygon points="336,0 360,0 360,200 210,200" fill="url(#beam)" />
    </svg>
  );
}

/* Crowd arc and pitch: a strip under the content, never behind words. */
function Ground() {
  return (
    <svg aria-hidden viewBox="0 0 360 44" preserveAspectRatio="none" style={{ position: "relative", display: "block", width: "100%", height: 44 }}>
      <path d="M0 24 Q180 0 360 24 L360 44 L0 44 Z" fill="#14161F" />
      <path d="M0 24 Q180 0 360 24" stroke="#3D63F5" strokeOpacity=".5" strokeWidth="1.5" fill="none" vectorEffect="non-scaling-stroke" />
      {Array.from({ length: 36 }, (_, i) => <circle key={i} cx={6 + i * 10} cy={24 - 16 * Math.sin((Math.PI * (6 + i * 10)) / 360) + 4} r="1.3" fill="#8FB0FF" opacity=".35" />)}
      <ellipse cx="180" cy="42" rx="150" ry="12" fill="#1B2557" />
      <rect x="170" y="32" width="20" height="12" fill="#2A3366" />
      <line x1="180" y1="32" x2="180" y2="44" stroke="var(--seam)" strokeDasharray="3 3" strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const PREP: [keyof DeskNext["prep"], string][] = [["xi_ok", "XI picked"], ["keeper_ok", "Keeper"], ["bowlers_ok", "5 bowlers"], ["tactics_saved", "Match plan"]];

export function NextMatchHero({ desk, myName, extra }: { desk: Desk; myName: string; extra?: ReactNode }) {
  const n = desk.next_match, r = desk.last_result;
  const live = n?.status === "live";
  return (
    <section aria-label={n ? "Next match" : "Fixtures"} style={{ position: "relative", overflow: "hidden", borderRadius: 6, background: "#14161F" }}>
      <Sky />
      <div style={{ position: "relative", padding: 16, display: "grid", gap: 10 }}>
        {n ? (<>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className={live ? "chip live" : "chip"}>{live ? "Live now" : `${n.league_name}, ${n.stage === "league" ? `round ${n.round}` : n.stage}`}</span>
            {!live && <span style={{ fontSize: 12, opacity: 0.85 }}>{n.side === "home" ? "Home" : "Away"}</span>}
          </div>
          <div className="row" style={{ justifyContent: "space-around", alignItems: "center" }}>
            <div style={{ textAlign: "center", width: 110 }}><Badge b={desk.badge} size={56} /><div style={{ fontSize: 12, fontWeight: 700, marginTop: 4, overflowWrap: "anywhere" }}>{myName}</div></div>
            <div className="serif" style={{ fontSize: 20, fontWeight: 800, opacity: 0.8 }}>{n.side === "home" ? "vs" : "at"}</div>
            <div style={{ textAlign: "center", width: 110 }}><Badge b={n.opponent_badge} size={56} /><div style={{ fontSize: 12, fontWeight: 700, marginTop: 4, overflowWrap: "anywhere" }}>{n.opponent_name} <span className="num" style={{ opacity: 0.7 }}>({n.opponent_abbr})</span></div></div>
          </div>
          <div className="num" style={{ fontSize: 13, textAlign: "center", opacity: 0.9 }}>{when(n.scheduled_at)}</div>
          {!live && (
            <div role="list" aria-label={n.prep.ready ? "Ready to play" : "Match preparation"} style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
              {PREP.map(([k, label]) => (
                <span role="listitem" key={k} style={{ fontSize: 11, padding: "3px 8px", borderRadius: 6, border: `1px solid ${n.prep[k] ? "#3D63F5" : "var(--seam)"}`, background: "rgba(11,12,18,.55)" }}>{n.prep[k] ? "✓" : "!"} {label}</span>
              ))}
            </div>
          )}
          {live
            ? <button className="btn p" onClick={() => navigate(`live?${fxLink(n.fixture_id, n.season_id)}`)} style={{ minHeight: 48, width: "100%", boxShadow: "0 0 18px rgba(61,99,245,.55)" }}>Open live match</button>
            : <button className="btn p" onClick={() => navigate(n.prep.xi_ok && n.prep.keeper_ok && n.prep.bowlers_ok ? "s20" : "s18")} style={{ minHeight: 48, width: "100%" }}>{n.prep.ready ? "Review preparation" : "Prepare for match"}</button>}
          {!live && n.opponent_id && <button className="btn g" onClick={() => navigate(`opp?c=${n.opponent_id}`)} style={{ minHeight: 44, justifySelf: "start" }}>Scout {n.opponent_name} <span aria-hidden="true">›</span></button>}
        </>) : (<>
          <span className="chip" style={{ justifySelf: "start" }}>Fixtures</span>
          <div className="serif" style={{ fontSize: 24, fontWeight: 800 }}>No fixture scheduled</div>
          <div style={{ fontSize: 13, opacity: 0.85 }}>Join a league to get fixtures.</div>
          {extra}
        </>)}
        {r && (
          <button onClick={() => navigate(`s37?${fxLink(r.fixture_id, r.season_id)}`)} aria-label={`Last result: ${r.outcome} against ${r.opponent_name}. Open the result`} className="row" style={{ all: "unset", cursor: "pointer", display: "flex", gap: 8, alignItems: "center", padding: "8px 10px", borderRadius: 6, background: "rgba(11,12,18,.6)", borderTop: "1px dashed var(--seam-soft)" }}>
            <span className="serif" style={{ fontWeight: 800, textTransform: "uppercase", fontSize: 13 }}>{r.outcome === "won" ? "Won" : r.outcome === "lost" ? "Lost" : r.outcome === "tie" ? "Tied" : "No result"}</span>
            <span style={{ flex: 1, fontSize: 13 }}>v {r.opponent_name} <span className="num">{r.my_score} to {r.their_score}</span></span>
            <span style={{ fontSize: 12, opacity: 0.8 }}>Result ›</span>
          </button>
        )}
      </div>
      <Ground />
    </section>
  );
}

const PRI_COLOR = { 1: "var(--seam)", 2: "#3D63F5", 3: "var(--line)" } as Record<number, string>;

export function Attention({ items }: { items: Desk["attention"] }) {
  return (
    <section className="raise" aria-label="Needs your attention" style={{ padding: "8px 14px" }}>
      <Lbl>Needs your attention{items.length ? `, ${items.length}` : ""}</Lbl>
      {items.length === 0 && <div style={{ fontSize: 13, color: "var(--muted)", paddingBottom: 6 }}>All clear. Nothing needs you right now.</div>}
      {items.map((a, i) => (
        <button key={a.key} onClick={() => navigate(a.route)} style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", width: "100%", display: "flex", gap: 10, alignItems: "center", minHeight: 52, padding: "6px 0", borderTop: i ? "1px dashed var(--line)" : "none" }}>
          <span aria-hidden style={{ width: 4, alignSelf: "stretch", borderRadius: 2, background: PRI_COLOR[a.priority] }} />
          <span style={{ flex: 1 }}>
            <span style={{ display: "block", fontWeight: 700, fontSize: 14 }}>{a.title}</span>
            <span style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>{a.reason}</span>
          </span>
          <span style={{ fontSize: 12, fontWeight: 700, color: "#8FB0FF", whiteSpace: "nowrap" }}>{a.action_label}<span aria-hidden> ›</span></span>
        </button>
      ))}
    </section>
  );
}

export function Overview({ o }: { o: Desk["overview"] }) {
  const cell = (label: string, value: ReactNode, sub?: string, color?: string) => (
    <div style={{ minWidth: 0 }}><div className="lbl" style={color ? { color } : undefined}>{label}</div><div className="serif num" style={{ fontSize: 20, fontWeight: 800, color }}>{value}</div>{sub && <div className="num" style={{ fontSize: 11, color: "var(--muted)" }}>{sub}</div>}</div>
  );
  return (
    <section className="raise" aria-label="Club overview" style={{ padding: 12, display: "grid", gap: 10 }}>
      <button onClick={() => navigate("s41")} aria-label="Open wallet" style={{ all: "unset", cursor: "pointer", display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 10 }}>
        {cell("Purse", lakh(o.purse_available), o.purse_reserved > 0 ? `Reserved ${lakh(o.purse_reserved)}` : undefined)}
        {cell("Coins", o.coins, undefined, "var(--bail)")}
        {cell("Squad", `${o.squad_size}/${o.max_squad}`)}
      </button>
      <div style={{ borderTop: "1px dashed var(--line)" }} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 10 }}>
        <div><div className="lbl">Form</div><div aria-label={o.form.length ? `Last ${o.form.length}: ${o.form.join(" ")}` : "No matches yet"} style={{ display: "flex", gap: 3, marginTop: 4 }}>
          {o.form.length === 0 ? <span style={{ fontSize: 13, color: "var(--muted)" }}>None yet</span> : o.form.map((f, i) => <span key={i} className="num" style={{ width: 18, height: 18, borderRadius: 4, fontSize: 11, fontWeight: 800, display: "grid", placeItems: "center", background: f === "W" ? "#3D63F5" : f === "T" ? "#5B6278" : "transparent", border: f === "L" ? "1px solid var(--line)" : "none", color: "#F2F4FA" }}>{f}</span>)}
        </div></div>
        {cell("Leagues", o.active_competitions)}
        <button onClick={() => navigate("club")} aria-label={`Manager reputation ${o.reputation_tier}, ${o.reputation_score} points`} style={{ all: "unset", cursor: "pointer" }}>{cell("Reputation", o.reputation_score, o.reputation_tier)}</button>
      </div>
    </section>
  );
}

const ICON: Record<string, string> = { acquired: "user", sold: "gavel", refund: "coin", match: "bat", training: "train", league: "shield", trophy: "trophy" };

const open = (e: Desk["activity"][number]) => {
  if (!e.route) return;
  if (e.player_id) useFocus.getState().set(e.player_id);
  navigate(e.route);
};

export function Activity({ items }: { items: Desk["activity"] }) {
  return (
    <section className="raise" aria-label="Recent activity" style={{ padding: "8px 14px" }}>
      <Lbl>Recent activity</Lbl>
      {items.length === 0 && <div style={{ fontSize: 13, color: "var(--muted)", paddingBottom: 6 }}>Signings, results and training will show here.</div>}
      <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {items.slice(0, 8).map((e, i) => {
          const body = (<>
            <span aria-hidden style={{ color: e.kind === "trophy" ? "var(--seam)" : "#8FB0FF" }}><Ico n={ICON[e.kind] ?? "bell"} size={18} /></span>
            <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontWeight: 700, fontSize: 13 }}>{e.title}</span><span style={{ display: "block", fontSize: 12, color: "var(--muted)", overflowWrap: "anywhere" }}>{e.detail}</span></span>
            <span className="num" style={{ fontSize: 11, color: "var(--muted)", whiteSpace: "nowrap" }}>{ago(e.at)}</span>
            {e.route && <span aria-hidden style={{ color: "var(--muted)" }}>›</span>}
          </>);
          const row = { display: "flex", gap: 10, alignItems: "center", padding: "7px 0", minHeight: 44, boxSizing: "border-box", width: "100%" } as const;
          return (
            <li key={`${e.kind}-${e.at}-${i}`} style={{ borderTop: i ? "1px solid var(--line)" : "none" }}>
              {e.route
                ? <button type="button" onClick={() => open(e)} aria-label={`${e.title}. ${e.detail} ${ago(e.at)}. Open`} style={{ all: "unset", cursor: "pointer", ...row }}>{body}</button>
                : <div style={row}>{body}</div>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function QuickActions({ items }: { items: Desk["quick_actions"] }) {
  return (
    <nav aria-label="Quick actions" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 8 }}>
      {items.map((q) => <button key={q.key} className="btn s" onClick={() => navigate(q.route)} style={{ minHeight: 48 }}>{q.label}</button>)}
    </nav>
  );
}

export function Recommendations({ items }: { items: Desk["recommendations"] }) {
  if (items.length === 0) return null;
  return (
    <section className="raise" aria-label="Suggestions for your club" style={{ padding: "8px 14px" }}>
      <Lbl>Suggestions, optional</Lbl>
      {items.map((r, i) => (
        <div key={r.key} style={{ padding: "8px 0", borderTop: i ? "1px dashed var(--line)" : "none", display: "grid", gap: 4 }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>{r.title}</div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}><b style={{ color: "var(--text)" }}>Why: </b>{r.reason}</div>
          <button className="btn g" onClick={() => navigate(r.route)} style={{ minHeight: 44, justifySelf: "start" }}>{r.action_label} ›</button>
        </div>
      ))}
    </section>
  );
}
