import type { ReactNode } from "react";
import { Bp, Logo, Meter, Cr, Coins } from "./kit";
import { Ico, StumpsFlat } from "./art";
import { PlayerCard, PlayerRow, Seg, OverStrip, Comm } from "./game";
import { Coin3, Credit3 } from "./art3d";

// Element moodboard 2: cards, lists, data, feedback, loading, empty states.
const Sec = ({ t, note, children, span }: { t: string; note: string; children: ReactNode; span?: number }) => (
  <section className="raise" style={{ padding: 22, display: "grid", gap: 16, alignContent: "start", gridColumn: span ? `span ${span}` : undefined }}>
    <div><div className="serif" style={{ fontSize: 24, fontWeight: 800 }}>{t}</div><div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>{note}</div></div>
    {children}
  </section>
);
const Cap = ({ children }: { children: ReactNode }) => <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>{children}</div>;
const Sk = ({ w, h = 14 }: { w: string | number; h?: number }) => <div style={{ width: w, height: h, borderRadius: 4, background: "linear-gradient(90deg,#1A1F33,#262B40,#1A1F33)" }} />;

export default function ElementsTwo() {
  return (
    <Bp style={{ width: 1280, padding: 40, display: "grid", gap: 20 }}>
      <div className="row" style={{ justifyContent: "space-between" }}><Logo /><span className="chip gate">Moodboard, candidate</span></div>
      <div className="serif" style={{ fontSize: 38, fontWeight: 800 }}>Elements: cards, data, feedback</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 20 }}>
        <Sec t="Three surface levels" note="Base for content, raised for things you act on, glow for the one live item.">
          <div className="card" style={{ padding: 14 }}><b>Base</b><div style={{ fontSize: 13, color: "var(--muted)" }}>Flat panel, 6 px corners, 1 px line.</div></div>
          <div className="raise" style={{ padding: 14 }}><b>Raised</b><div style={{ fontSize: 13, color: "var(--muted)" }}>Soft top light, used for players, lots and fixtures.</div></div>
          <div className="raise glow" style={{ padding: 14 }}><b>Active</b><div style={{ fontSize: 13, color: "var(--muted)" }}>Cobalt glow. One per screen: the live decision or winning bid.</div></div>
          <div style={{ padding: 14, borderRadius: 8, background: "linear-gradient(160deg,#243170,#1B2557 60%,#141B45)" }}><b>Hero</b><div style={{ fontSize: 13, opacity: .85 }}>Score and result headers only.</div></div>
        </Sec>
        <Sec t="Player cards" note="Tier shows as a word and a frame: Elite amber, Rising cobalt, Core steel.">
          <div className="row" style={{ gap: 10, justifyContent: "space-between" }}>
            <PlayerCard n="Aarav Nandal" role="Opener" ovr={78} age={24} form="up" w={110} tag="C" />
            <PlayerCard n="Mateo Salgado" role="Finisher" ovr={74} age={27} form="flat" icon="shield" w={110} />
            <PlayerCard n="Tomas Vela" role="Spinner" ovr={70} age={31} form="down" icon="ball" w={110} />
          </div>
          <Cap>Selected card gets a bright cobalt frame. Form always has an arrow and words.</Cap>
        </Sec>
        <Sec t="List rows" note="Portrait, name, role, form, rating badge. 64 px minimum.">
          <PlayerRow n="Sami Karlsen" role="Fast bowler, 26" ovr={77} form="up" right={<span className="num" style={{ fontWeight: 800 }}>CR 58</span>} />
          <PlayerRow n="Dara Okonjo" role="Spinner, 23" ovr={71} sub={<span className="chip" style={{ height: 20, fontSize: 11, background: "#3B1D18", color: "var(--ball-t)", borderColor: "transparent" }}>You were outbid</span>} right={<span className="num" style={{ fontWeight: 800 }}>CR 44</span>} />
          <div className="row" style={{ gap: 12, padding: 12, border: "1.5px dashed var(--line)", borderRadius: 8, minHeight: 64, color: "var(--muted)" }}><Ico n="lock" size={22} />Locked until the squad has 16 players</div>
        </Sec>
        <Sec t="Auction lot" note="The timer is the loudest thing. Winning state glows.">
          <div className="raise glow" style={{ padding: 16, display: "grid", gap: 10 }}>
            <div className="row" style={{ justifyContent: "space-between" }}><span className="chip warn num">Closes 01:12:44</span><span className="chip" style={{ background: "var(--pitch)", borderColor: "var(--pitch)", color: "#fff" }}>You are winning</span></div>
            <div className="row" style={{ gap: 12 }}><Credit3 size={56} /><div><div className="lbl">Current bid</div><div className="serif num" style={{ fontSize: 40, fontWeight: 800, lineHeight: 1 }}>CR 58</div></div></div>
            <Meter v={72} /><div style={{ fontSize: 12, color: "var(--muted)" }}>9 bids, next minimum CR 63</div>
          </div>
        </Sec>
        <Sec t="Data: stats, tables, meters" note="Numbers use tabular figures and right-align.">
          <div className="row" style={{ gap: 12 }}>
            {[["Played", "7"], ["Won", "5"], ["NRR", "+0.842"]].map(([l, v]) => <div key={l} className="card" style={{ flex: 1, padding: 12 }}><div className="lbl">{l}</div><div className="serif num" style={{ fontSize: 30, fontWeight: 800 }}>{v}</div></div>)}
          </div>
          <table><thead><tr><th>#</th><th>Club</th><th>P</th><th>Pts</th></tr></thead><tbody>
            {[["1", "Harbour Hawks", "7", "10"], ["2", "Marlow XI", "7", "10"], ["3", "Northgate Rovers", "7", "8"]].map((r, i) => <tr key={r[0]} style={{ background: i === 1 ? "#1B2557" : "transparent", fontWeight: i === 1 ? 700 : 400 }}>{r.map((c, j) => <td key={j} className="num">{c}</td>)}</tr>)}
          </tbody></table>
          <div className="row" style={{ gap: 10 }}><span className="lbl" style={{ width: 56 }}>Batting</span><Seg v={82} /><b className="num">82</b></div>
          <div className="row" style={{ gap: 10 }}><span className="lbl" style={{ width: 56 }}>Fitness</span><Seg v={55} color="var(--bail)" /><b className="num">55</b></div>
        </Sec>
        <Sec t="Match feed" note="Ball strip and commentary. Result bubbles have letters, not only colours.">
          <OverStrip balls={["1", "0", "4", "W", "2", "6"]} label="Over 14" />
          <div style={{ display: "grid", gap: 10 }}>
            <Comm ov="14.3" r="W" text="Okafor takes the off stump." />
            <Comm ov="14.2" r="4" text="Cover drive, no chance for the sweeper." />
            <Comm ov="14.1" r="0" text="Dot ball, short of a length." />
          </div>
        </Sec>
        <Sec t="Feedback" note="Banner, toast and inline messages say what happened and what to do.">
          <div className="card row" style={{ padding: 12, gap: 10, background: "#3A2E10", borderColor: "var(--bail)", fontSize: 13 }}><Ico n="shield" size={20} /><span><b>Lineup needs a 5th bowler.</b> Swap Tomas Vela into the XI.</span></div>
          <div className="row" style={{ gap: 12, padding: "12px 14px", borderRadius: 8, background: "#F2F4FA", color: "#0B0C12", fontWeight: 600, justifyContent: "space-between" }}><span>Bid placed. You are winning.</span><span style={{ color: "#2C47B8", fontWeight: 800 }}>Undo</span></div>
          <div className="card row" style={{ padding: 12, gap: 10, borderColor: "var(--ball)", fontSize: 13 }}><span style={{ color: "var(--ball-t)", fontWeight: 800 }}>Bid failed.</span>Your balance is unchanged. Try again.</div>
          <div className="card row" style={{ padding: 12, gap: 10, fontSize: 13, borderStyle: "dashed" }}><Ico n="clock" size={20} />Offline. Showing saved data, bids are paused.</div>
        </Sec>
        <Sec t="Loading and empty" note="Skeletons match the final layout. Empty states invite one action.">
          <div className="card row" style={{ padding: 12, gap: 12 }}><div style={{ width: 48, height: 48, borderRadius: 6, background: "#1A1F33" }} /><div style={{ display: "grid", gap: 8, flex: 1 }}><Sk w="60%" /><Sk w="40%" h={10} /></div><Sk w={44} h={44} /></div>
          <div className="card" style={{ padding: 18, display: "grid", justifyItems: "center", textAlign: "center", gap: 6 }}>
            <StumpsFlat size={84} /><div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>No bids yet</div><div style={{ fontSize: 13, color: "var(--muted)" }}>Browse the market and place your first bid.</div><span className="btn p" style={{ marginTop: 6 }}>Open market</span>
          </div>
        </Sec>
        <Sec t="Reward and wallet" note="Rewards use a 3D object and a short sentence. Never paired with a purchase.">
          <div className="card row" style={{ padding: 14, gap: 14, background: "linear-gradient(160deg,#2A2208,#14161F)", borderColor: "var(--bail)" }}><Coin3 size={64} /><div><div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>Coins +30</div><div style={{ fontSize: 12, color: "var(--muted)" }}>Win reward, paid once</div></div></div>
          <div className="row" style={{ gap: 10 }}><Cr v="400" big /><Coins v="250" big /></div>
          <div className="card" style={{ padding: 0 }}>{[["Win reward", "+30", "Coins"], ["Bid held", "−58", "CR"]].map(([l, v, c], i) => <div key={l} className="row num" style={{ justifyContent: "space-between", padding: "12px 14px", borderTop: i ? "1px solid var(--line)" : 0 }}><span>{l}</span><b style={{ color: c === "Coins" ? "var(--bail)" : "var(--ink)" }}>{v} {c}</b></div>)}</div>
        </Sec>
      </div>
    </Bp>
  );
}
