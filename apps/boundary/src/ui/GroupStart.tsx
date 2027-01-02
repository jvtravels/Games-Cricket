import type { ReactNode } from "react";
import { Phone, Cr, Coins } from "./kit";
import { Ico } from "./art";
import { Portrait, tierOf } from "./game";
import { Ball3, Bat3, Stumps3, Trophy3, Helmet3 } from "./art3d";
import { Crest } from "./GroupSquad";

/* Group: Start and account. S01, S03, S04, S07, S39, S47, S48. */

const Back = ({ label }: { label: string }) => (
  <div className="row" style={{ gap: 4, paddingTop: 14 }}>
    <span className="btn g" style={{ padding: "0 8px 0 0" }} aria-label="Back">‹ Back</span>
    <div className="serif" style={{ fontSize: 22, fontWeight: 800, marginLeft: 8 }}>{label}</div>
  </div>
);

const Field = ({ label, value, hint, focus }: { label: string; value: string; hint?: string; focus?: boolean }) => (
  <div>
    <div className="lbl">{label}</div>
    <div className="card row" style={{ height: 52, padding: "0 14px", marginTop: 6, fontSize: 16, fontWeight: 600, borderColor: focus ? "var(--pitch)" : "var(--line)", borderWidth: focus ? 2 : 1 }}>{value}{focus && <span style={{ width: 2, height: 22, background: "var(--pitch-t)", marginLeft: 2 }} aria-hidden />}</div>
    {hint && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>{hint}</div>}
  </div>
);

const Toggle = ({ on, label }: { on: boolean; label: string }) => (
  <span className="row" style={{ gap: 8, flex: "none" }} role="switch" aria-checked={on} aria-label={label}>
    <span style={{ fontSize: 12, fontWeight: 700, color: on ? "var(--pitch-t)" : "var(--muted)", minWidth: 20, textAlign: "right" }}>{on ? "On" : "Off"}</span>
    <span style={{ width: 44, height: 26, borderRadius: 26, background: on ? "var(--pitch)" : "var(--field)", border: "1px solid var(--line)", position: "relative", display: "block" }}>
      <span style={{ position: "absolute", top: 3, left: on ? 21 : 3, width: 18, height: 18, borderRadius: 18, background: on ? "var(--on-pitch)" : "var(--muted)" }} />
    </span>
  </span>
);

const SRow = ({ icon, title, sub, right, first }: { icon: string; title: string; sub?: string; right: ReactNode; first?: boolean }) => (
  <div className="row" style={{ gap: 12, minHeight: 52, padding: "6px 14px", borderTop: first ? "none" : "1px solid var(--line)" }}>
    <span style={{ color: "var(--pitch-t)", flex: "none" }}><Ico n={icon} size={20} /></span>
    <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 14, fontWeight: 700 }}>{title}</div>{sub && <div style={{ fontSize: 12, color: "var(--muted)" }}>{sub}</div>}</div>
    {right}
  </div>
);

/* S01 */
export function S01Welcome() {
  return (
    <Phone active="" noTabs>
      <div style={{ borderRadius: 6, padding: "34px 0 26px", background: "radial-gradient(ellipse at 50% 55%, #27377F 0%, #1B2557 55%, #141B45 100%)", border: "1px dashed var(--seam-soft)", display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 0, marginTop: 8 }} aria-label="Ball, bat and stumps">
        <span style={{ marginRight: -14, marginBottom: 6 }}><Bat3 size={112} /></span>
        <Ball3 size={190} />
        <span style={{ marginLeft: -14, marginBottom: 6 }}><Stumps3 size={112} /></span>
      </div>
      <div>
        <div className="serif" style={{ fontSize: 38, fontWeight: 800, lineHeight: 1.05 }}>Run a cricket club. Never touch a delivery.</div>
        <div style={{ fontSize: 15, color: "var(--muted)", marginTop: 10 }}>Boundary is a management game. You build the squad, win auctions and set tactics at over boundaries. The match engine plays every ball.</div>
      </div>
      <div className="div" />
      <div style={{ display: "grid", gap: 10 }}>
        {[["gavel", "Global auctions, 2 hours between managers"], ["clock", "Decide at over boundaries, or a saved policy plays"], ["shield", "Free to play, no paid advantage"]].map(([i, t]) => (
          <div key={t} className="row" style={{ gap: 12, fontSize: 15 }}><span style={{ color: "var(--pitch-t)", flex: "none" }}><Ico n={i} size={22} /></span>{t}</div>
        ))}
      </div>
      <div style={{ flex: 1 }} />
      <div style={{ textAlign: "center", fontSize: 12, color: "var(--muted)" }}>A guest tutorial is on the next screen. Guest progress never joins a league.</div>
      <span className="btn p" style={{ minHeight: 56, fontSize: 17 }}>Sign in or create account</span>
    </Phone>
  );
}

/* S03 */
export function S03SetupClub() {
  const crests = ["Cobalt", "Navy", "Ice", "Night", "Sky", "Deep"];
  return (
    <Phone active="" noTabs>
      <Back label="Name your team" />
      <div style={{ fontSize: 14, color: "var(--muted)" }}>Step 1 of 2. Your team is permanent and carries its history.</div>
      <div className="row" style={{ gap: 14 }}>
        <div className="raise" style={{ width: 84, height: 96, display: "grid", placeItems: "center", flex: "none" }}><Crest n="Marlow XI" size={64} tone={3} /></div>
        <div style={{ flex: 1 }}><Field label="Team name" value="Marlow XI" hint="3 to 24 characters, checked before it goes public." focus /></div>
      </div>
      <Field label="Home country" value="India" hint="Search the list and pick one. Money shows in rupees." />
      <div>
        <div className="row" style={{ justifyContent: "space-between" }}><div className="lbl">Logo options</div><span className="chip" style={{ height: 22 }}>Selected: Night</span></div>
        <div role="radiogroup" aria-label="Logo" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginTop: 6 }}>
          {crests.map((c, i) => (
            <div key={c} role="radio" aria-checked={i === 3} aria-label={`Logo ${c}${i === 3 ? ", selected" : ""}`} style={{ height: 92, borderRadius: 6, background: i === 3 ? "var(--pitch-d)" : "var(--field)", border: i === 3 ? "2px solid var(--pitch)" : "1px solid var(--line)", display: "grid", placeItems: "center", alignContent: "center", gap: 2 }}>
              <Crest n="Marlow XI" size={46} tone={i} />
              <span style={{ fontSize: 12, fontWeight: 700, color: i === 3 ? "var(--pitch-x)" : "var(--muted)" }}>{c}</span>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>Free, original marks. Change the logo later from Home.</div>
      </div>
      <div className="raise" style={{ padding: 12, display: "grid", gap: 6, fontSize: 13 }}>
        <div className="lbl">What happens next</div>
        <div>1. We create your team and check the name once more.</div>
        <div>2. You see your starting squad of 18 players and a welcome purse.</div>
        <div>3. Accept it and you land on Home, ready to set your first lineup.</div>
      </div>
      <div style={{ flex: 1 }} />
      <div className="row" style={{ gap: 8, justifyContent: "center" }}><span className="chip warn">Name moderation pending</span></div>
      <span className="btn p" style={{ minHeight: 56, fontSize: 17 }}>Create team</span>
    </Phone>
  );
}

/* S04 */
const squad18: [string, number, string][] = [
  ["Aarav Nandal", 78, "Opener"], ["Devin Okoro", 70, "Opener"], ["Kofi Mensah", 75, "Anchor"], ["Jonas Ek", 68, "Anchor"], ["Rohan Tiwari", 72, "Middle order"], ["Tariq Imani", 69, "Middle order"],
  ["Mateo Salgado", 74, "Finisher"], ["Ravi Kessler", 67, "Finisher"], ["Idris Bakr", 71, "Keeper"], ["Nico Farrell", 66, "Keeper"], ["Lukas Brandt", 73, "All-rounder"], ["Pavel Doran", 69, "All-rounder"],
  ["Elio Marsh", 68, "All-rounder"], ["Sami Karlsen", 77, "Fast"], ["Joel Abara", 70, "Fast"], ["Kian Sundar", 67, "Fast"], ["Tomas Vela", 70, "Spinner"], ["Hamid Lund", 68, "Spinner"],
];
export function S04SetupSquad() {
  return (
    <Phone active="" noTabs>
      <Back label="Your starting squad" />
      <div className="raise" style={{ padding: 12, display: "grid", gap: 8, borderColor: "var(--pitch-t)", borderStyle: "dashed" }}>
        <div className="row" style={{ gap: 10 }}>
          <div className="lbl" style={{ flex: 1 }}>Welcome purse, yours to keep</div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <span style={{ flex: "none", whiteSpace: "nowrap" }}><Cr v="400" big /></span>
          <span style={{ flex: "none", whiteSpace: "nowrap" }}><Coins v="250" big /></span>
        </div>
        <div style={{ fontSize: 12, color: "var(--muted)" }}>Two currencies, kept apart and never converted</div>
      </div>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="serif" style={{ fontSize: 20, fontWeight: 800 }}>18 players</span>
        <span className="chip">Roster 16 to 22</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: "14px 4px" }} aria-label="18 starting players">
        {squad18.map(([n, o, r]) => {
          const t = tierOf(o);
          return (
            <div key={n} style={{ display: "grid", justifyItems: "center", gap: 2 }} aria-label={`${n}, ${r}, rating ${o}, ${t.name}`}>
              <span style={{ position: "relative", display: "block", width: 48, height: 48 }}>
                <Portrait n={n} size={48} />
                <span className="serif num" style={{ position: "absolute", right: -3, bottom: -3, minWidth: 20, height: 18, padding: "0 3px", borderRadius: 5, background: t.c, color: t.ink, fontSize: 12, fontWeight: 800, display: "grid", placeItems: "center", border: "1.5px solid #0B0C12" }}>{o}</span>
              </span>
              <span style={{ fontSize: 12, fontWeight: 700, whiteSpace: "nowrap", lineHeight: 1.15 }}>{n.split(" ")[1]}</span>
            </div>
          );
        })}
      </div>
      <div className="row" style={{ gap: 6 }}>
        {["Batters 8", "Keepers 2", "All-rounders 3", "Bowlers 5"].map((c) => <span key={c} className="chip num" style={{ padding: "0 8px", flex: "none" }}>{c}</span>)}
      </div>
      <div className="card row" style={{ padding: 10, gap: 10, fontSize: 12, color: "var(--muted)", alignItems: "flex-start" }}>
        <span style={{ color: "var(--pitch-t)", flex: "none" }}><Ico n="lock" size={20} /></span>
        <span><b style={{ color: "var(--ink)", fontSize: 14 }}>This squad is final.</b> It is the same for every new club, with no rerolls.</span>
      </div>
      <div className="row" style={{ gap: 10, fontSize: 12, color: "var(--muted)" }}>
        <span style={{ color: "var(--pitch-t)", flex: "none" }}><Ico n="shield" size={20} /></span>
        <span>Receipt SQ-1042 is kept under Club, Receipts, even after reconnecting.</span>
      </div>
      <div style={{ flex: 1 }} />
      <span className="btn p" style={{ minHeight: 56, fontSize: 17 }}>Accept squad and enter club</span>
    </Phone>
  );
}

/* S07 */
type Note = { icon?: string; who?: string; t: string; d: string; when: string; unread?: boolean };
const today: Note[] = [
  { who: "Sami Karlsen", t: "You were outbid on Sami Karlsen", d: "Now CR 63. Your proxy max is untouched.", when: "4 min ago", unread: true },
  { icon: "clock", t: "Decision window opens at over 12", d: "Marlow XI v Northgate Rovers, 90 seconds", when: "21 min ago", unread: true },
  { icon: "ball", t: "Marlow XI won by 14 runs", d: "Harbour Premier, round 6", when: "Yesterday 19:40" },
];
const earlier: Note[] = [
  { who: "Idris Bakr", t: "Training finished for Idris Bakr", d: "Batting up by 1", when: "Yesterday 08:15" },
  { icon: "trophy", t: "Invite to Dunmore Friends league", d: "Private, free entry, 8 clubs", when: "2 days ago" },
  { icon: "lock", t: "New sign-in on Android", d: "If this was not you, review sessions", when: "3 days ago" },
];
const NoteRow = ({ n, first }: { n: Note; first?: boolean }) => (
  <div className="row" style={{ gap: 12, padding: "10px 12px", borderTop: first ? "none" : "1px solid var(--line)", alignItems: "flex-start", background: n.unread ? "var(--field)" : "transparent" }}>
    {n.who ? <Portrait n={n.who} size={40} /> : <span style={{ width: 40, height: 40, borderRadius: 6, background: "var(--pitch-d)", color: "var(--pitch-x)", display: "grid", placeItems: "center", flex: "none" }}><Ico n={n.icon!} size={22} /></span>}
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 14, fontWeight: n.unread ? 800 : 600, lineHeight: 1.25 }}>{n.t}</div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>{n.d}</div>
      <div className="row" style={{ gap: 8, marginTop: 3 }}>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>{n.when}</span>
        {n.unread ? <span className="chip" style={{ height: 20, fontSize: 12, color: "var(--pitch-t)", borderColor: "var(--pitch)" }}>Unread</span> : <span style={{ fontSize: 12, color: "var(--muted)" }}>Read</span>}
      </div>
    </div>
  </div>
);
export function S07Activity() {
  return (
    <Phone active="Home" title="Activity" sub="2 unread">
      <div className="row" style={{ gap: 8 }}>
        <span className="chip" style={{ borderColor: "var(--pitch)", color: "var(--pitch-t)" }}>All</span><span className="chip">Auctions</span><span className="chip">Matches</span><span className="chip">Account</span>
      </div>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: -6 }}><span className="lbl">Today</span><span style={{ fontSize: 13, fontWeight: 700, color: "var(--pitch-t)" }}>Mark all read</span></div>
      <div className="raise" style={{ overflow: "hidden" }}>{today.map((n, i) => <NoteRow key={n.t} n={n} first={!i} />)}</div>
      <div className="lbl" style={{ marginBottom: -6 }}>Earlier</div>
      <div className="raise" style={{ overflow: "hidden" }}>{earlier.map((n, i) => <NoteRow key={n.t} n={n} first={!i} />)}</div>
      <div className="card row" style={{ padding: "8px 12px", gap: 10, borderStyle: "dashed" }}>
        <span style={{ color: "var(--muted)", flex: "none" }}><Ico n="clock" size={20} /></span>
        <div style={{ flex: 1, fontSize: 12 }}><b style={{ fontSize: 13 }}>Auction ended: Tomas Vela</b><div style={{ color: "var(--muted)" }}>Link out of date, moved to History.</div></div>
        <span className="chip gate">History</span>
      </div>
    </Phone>
  );
}

/* S39 */
export function S39ClubHistory() {
  const seasons: [string, string, string, string, boolean][] = [
    ["Season 2", "Harbour Premier", "Champions", "11 wins, 3 losses", true],
    ["Season 1", "Harbour Premier", "Runners-up", "10 wins, 4 losses", false],
    ["Season 1", "Marlow Open cup", "Semi-final", "2 wins, 1 loss", false],
  ];
  const careers: [string, string, string][] = [
    ["Aarav Nandal", "Opener", "41 matches, 1,284 runs"],
    ["Sami Karlsen", "Fast bowler", "38 matches, 52 wickets"],
  ];
  return (
    <Phone active="Club" title="Club history" sub="Marlow XI, since Season 1">
      <div className="raise row" style={{ padding: 12, gap: 14 }}>
        <Crest n="Marlow XI" size={52} tone={3} />
        <div className="row num" style={{ flex: 1, justifyContent: "space-around" }}>
          {[["Titles", "1"], ["Seasons", "2"], ["Matches", "52"]].map(([l, v]) => <div key={l} style={{ textAlign: "center" }}><div className="serif" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1, color: l === "Titles" ? "var(--ink)" : "var(--ink)" }}>{v}</div><div style={{ fontSize: 12, color: "var(--muted)" }}>{l}</div></div>)}
        </div>
      </div>
      <div className="serif" style={{ fontSize: 18, fontWeight: 800, marginBottom: -4 }}>Seasons</div>
      {seasons.map(([s, l, r, d, champ]) => (
        <div key={s + l} className={champ ? "raise glow row" : "raise row"} style={{ gap: 12, padding: "8px 12px" }}>
          {champ ? <Trophy3 size={48} /> : <span style={{ width: 48, height: 48, borderRadius: 6, background: "var(--field)", color: "var(--pitch-t)", display: "grid", placeItems: "center", flex: "none" }}><Ico n="trophy" size={24} /></span>}
          <div style={{ flex: 1, minWidth: 0 }}><div className="serif" style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.1 }}>{s}, {l}</div><div style={{ fontSize: 12, color: "var(--muted)" }}>{d}</div></div>
          <span className={champ ? "chip warn" : "chip"} style={{ flex: "none" }}>{r}</span>
        </div>
      ))}
      <div className="serif" style={{ fontSize: 18, fontWeight: 800, marginBottom: -4 }}>Player careers</div>
      <div className="raise" style={{ overflow: "hidden" }}>
        {careers.map(([n, r, d], i) => (
          <div key={n} className="row" style={{ gap: 12, padding: "8px 12px", borderTop: i ? "1px solid var(--line)" : "none" }}>
            <Portrait n={n} size={40} round />
            <div style={{ flex: 1 }}><div style={{ fontSize: 14, fontWeight: 700 }}>{n}</div><div style={{ fontSize: 12, color: "var(--muted)" }}>{r}, {d}</div></div>
          </div>
        ))}
      </div>
      <span className="btn s" style={{ minHeight: 44 }}>Load older seasons</span>
      <div style={{ fontSize: 12, color: "var(--muted)", textAlign: "center" }}>A new club shows no seasons until its first one ends.</div>
    </Phone>
  );
}

/* S47 */
export function S47Settings() {
  const chev = <span style={{ color: "var(--muted)", fontSize: 18 }} aria-hidden>›</span>;
  const val = (t: string) => <span className="row" style={{ gap: 6, fontSize: 13, color: "var(--muted)" }}>{t}{chev}</span>;
  return (
    <Phone active="Club" title="Settings">
      <div className="raise row" style={{ padding: 10, gap: 12 }}>
        <Crest n="Marlow XI" size={36} tone={3} />
        <div style={{ flex: 1 }}><div className="serif" style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.1 }}>Marlow XI</div><div style={{ fontSize: 12, color: "var(--muted)" }}>Manager Harper K</div></div>
        <span className="chip">Signed in</span>
      </div>
      <div className="lbl">Language and accessibility</div>
      <div className="card" style={{ overflow: "hidden" }}>
        <SRow first icon="user" title="Language" right={val("English (India)")} />
        <SRow icon="chart" title="Large text" sub="Scales every screen" right={<Toggle on label="Large text" />} />
        <SRow icon="ball" title="Reduced motion" sub="Calm transitions" right={<Toggle on={false} label="Reduced motion" />} />
        <SRow icon="bell" title="Sound" right={<Toggle on={false} label="Sound" />} />
      </div>
      <div className="lbl">Notifications and privacy</div>
      <div className="card" style={{ overflow: "hidden" }}>
        <SRow first icon="clock" title="Decision reminders" sub="Over boundary alerts" right={<Toggle on label="Decision reminders" />} />
        <SRow icon="gavel" title="Auction alerts" sub="Outbid and ending soon" right={<Toggle on label="Auction alerts" />} />
        <SRow icon="shield" title="Public profile" sub="Club name and history only" right={val("Visible")} />
      </div>
      <div className="lbl">Your data</div>
      <div className="card" style={{ overflow: "hidden" }}>
        <SRow first icon="chart" title="Export my data" sub="Secure link, valid 24 hours" right={val("Request")} />
        <SRow icon="lock" title="Delete account" sub="Asks you to sign in again first" right={<span className="chip gate">Reauth</span>} />
      </div>
    </Phone>
  );
}

/* S48 */
export function S48Support() {
  const topics: [string, string][] = [["gavel", "Auctions and bids"], ["clock", "Match decisions"], ["coin", "Credits and Coins"], ["user", "Account and sign-in"]];
  return (
    <Phone active="Club" title="Support">
      <div className="card row" style={{ height: 46, padding: "0 14px", gap: 10, color: "var(--muted)", fontSize: 14 }}><Ico n="scout" size={20} />Search help articles</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {topics.map(([i, t]) => (
          <div key={t} className="card" style={{ padding: 12, display: "grid", gap: 6, minHeight: 80, alignContent: "space-between" }}>
            <span style={{ color: "var(--pitch-t)" }}><Ico n={i} size={22} /></span><b style={{ fontSize: 13 }}>{t}</b>
          </div>
        ))}
      </div>
      <div className="card" style={{ padding: 14, display: "grid", gap: 10 }}>
        <div className="row" style={{ gap: 10 }}><Helmet3 size={44} /><b style={{ fontSize: 15, flex: 1 }}>Your open report</b><span className="chip warn">In review</span></div>
        <div style={{ fontSize: 13 }}>Bid shown twice on Sami Karlsen</div>
        <div className="div" />
        <div className="num" style={{ display: "grid", gap: 4, fontSize: 12, color: "var(--muted)" }}>
          <div className="row" style={{ justifyContent: "space-between" }}><span>Sent</span><span>Today 09:12</span></div>
          <div className="row" style={{ justifyContent: "space-between" }}><span>Evidence attached</span><span>1 screenshot, your account only</span></div>
          <div className="row" style={{ justifyContent: "space-between" }}><span>Next update</span><span>Within 2 days</span></div>
        </div>
      </div>
      <div className="card row" style={{ padding: 12, gap: 12 }}>
        <span style={{ color: "var(--pitch-t)" }}><Ico n="shield" size={22} /></span>
        <div style={{ flex: 1, fontSize: 12 }}><b style={{ fontSize: 14 }}>Report abuse or appeal a decision</b><div style={{ color: "var(--muted)" }}>Reviewed in private. Outcomes are never posted publicly.</div></div>
        <span style={{ color: "var(--muted)", fontSize: 18 }} aria-hidden>›</span>
      </div>
      <div style={{ flex: 1 }} />
      <span className="btn p" style={{ minHeight: 52 }}>Report a problem</span>
    </Phone>
  );
}

export const screens = [
  { id: "S01", name: "Welcome", group: "Start and account", w: 390, h: 844, component: S01Welcome },
  { id: "S03", name: "Set up club", group: "Start and account", w: 390, h: 844, component: S03SetupClub },
  { id: "S04", name: "Starting squad", group: "Start and account", w: 390, h: 844, component: S04SetupSquad },
  { id: "S07", name: "Activity", group: "Start and account", w: 390, h: 844, component: S07Activity },
  { id: "S39", name: "Club history", group: "Start and account", w: 390, h: 844, component: S39ClubHistory },
  { id: "S47", name: "Settings", group: "Start and account", w: 390, h: 844, component: S47Settings },
  { id: "S48", name: "Support", group: "Start and account", w: 390, h: 844, component: S48Support },
];
