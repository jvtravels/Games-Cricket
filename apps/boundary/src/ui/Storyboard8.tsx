import { Phone } from "./kit";
import { PlayerRow } from "./game";

// Mobile 2: Market list with filters. Virtualised in the real build; never renders the whole market.
export default function MobMarket() {
  const rows = [
    ["Sami Karlsen", "Fast bowler, 26", 77, "58", "1h 12m", true],
    ["Dara Okonjo", "Spinner, 23", 71, "44", "3h 40m", false],
    ["Nico Valdés", "Opener, 30", 76, "61", "5h 05m", false],
    ["Eli Sarkar", "Wicketkeeper, 22", 68, "40", "23h 10m", false],
    ["Bram Voss", "All-rounder, 27", 73, "52", "1d 02h", false],
  ] as const;
  return (
    <Phone active="Market" title="Market" sub="Updated 12 seconds ago">
      <div className="card row" style={{ height: 48, padding: "0 14px", color: "var(--muted)" }}>Search players</div>
      <div className="row" style={{ gap: 8, overflow: "hidden" }}>{["All roles", "Closing soon", "Fits my squad", "Under CR 60"].map((f, i) => <span key={f} className="chip" style={{ height: 34, flex: "none", background: i === 2 ? "var(--pitch)" : "transparent", color: i === 2 ? "var(--on-pitch)" : "var(--ink)", borderColor: i === 2 ? "var(--pitch)" : "var(--line)" }}>{f}</span>)}</div>
      {rows.map(([n, r, o, p, t, mine]) => (
        <PlayerRow key={n} n={n} role={r} ovr={o} h={72}
          sub={mine ? <span className="chip" style={{ height: 20, fontSize: 11, background: "var(--ink)", color: "var(--paper)", borderColor: "var(--ink)", fontWeight: 700 }}>You were outbid</span> : <span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Closes in {t}</span>}
          right={<div style={{ textAlign: "right" }}><div className="num" style={{ fontWeight: 800 }}>CR {p}</div></div>} />
      ))}
    </Phone>
  );
}
