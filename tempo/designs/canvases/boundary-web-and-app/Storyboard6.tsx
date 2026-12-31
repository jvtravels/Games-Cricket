import { Bp, DeskNav } from "./kit";
import { Portrait, Field, Comm, OverStrip, Raise } from "./game";
import { Ico } from "./art";

// Desktop 6: Live match centre. Decisions only at over boundaries, no delivery control, saved policy plays if missed.
const Stat = ({ k, v }: { k: string; v: string }) => (
  <div style={{ background: "var(--field)", borderRadius: 6, padding: "6px 10px" }}><div className="lbl" style={{ fontSize: 11 }}>{k}</div><div className="serif num" style={{ fontSize: 20, fontWeight: 800 }}>{v}</div></div>
);
export default function MatchDesk() {
  return (
    <Bp style={{ width: 1440, minHeight: 1000 }}>
      <DeskNav active="" />
      <main style={{ padding: "24px 40px", display: "grid", gridTemplateColumns: "1fr 468px", gap: 24, alignItems: "stretch" }}>
        <section style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <div className="card" style={{ padding: "20px 28px", background: "linear-gradient(160deg,#243170,#1B2557 60%,#141B45)", color: "#fff", border: 0 }}>
            <div className="row" style={{ justifyContent: "space-between" }}><span className="chip live">Live, over 14.3</span><span style={{ fontSize: 14, opacity: .85 }}>Harbour Premier, Round 7, Marlow XI chasing 168</span></div>
            <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end", marginTop: 8 }}>
              <div><div style={{ opacity: .8, fontSize: 14 }}>Marlow XI v Northgate Rovers</div><div className="serif num" style={{ fontSize: 88, fontWeight: 800, lineHeight: 1 }}>112/4</div></div>
              <div style={{ textAlign: "right" }}>
                <div className="serif num" style={{ fontSize: 34, fontWeight: 800 }}>Need 56 off 33</div>
                <div className="num" style={{ fontSize: 15, opacity: .85, marginTop: 4 }}>Target 168, current rate 7.72, required rate 10.18</div>
              </div>
            </div>
          </div>
          <Raise style={{ padding: "12px 18px" }}><OverStrip balls={["1", "0", "4", "W", "2", "6"]} label="Over 14" /></Raise>
          <Raise style={{ padding: 8 }}>
            <Field w={820} h={250} shot="cover" />
          </Raise>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <Raise style={{ padding: 14, display: "grid", gap: 10 }}>
              <div className="row" style={{ gap: 14 }}><Portrait n="Mateo Salgado" size={64} />
                <div style={{ flex: 1 }}><div className="lbl">On strike</div><div className="serif" style={{ fontWeight: 800, fontSize: 22, lineHeight: 1.1 }}>Mateo Salgado</div><div className="num" style={{ fontSize: 14, color: "var(--muted)" }}>31 off 19</div></div></div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}><Stat k="Runs" v="31" /><Stat k="Balls" v="19" /><Stat k="Strike rate" v="163" /></div>
            </Raise>
            <Raise style={{ padding: 14, display: "grid", gap: 10 }}>
              <div className="row" style={{ gap: 14 }}><Portrait n="R. Okafor" size={64} />
                <div style={{ flex: 1 }}><div className="lbl">Bowling</div><div className="serif" style={{ fontWeight: 800, fontSize: 22, lineHeight: 1.1 }}>R. Okafor</div><div className="num" style={{ fontSize: 14, color: "var(--muted)" }}>2-0-19-1</div></div></div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}><Stat k="Overs" v="2" /><Stat k="Wickets" v="1" /><Stat k="Economy" v="9.5" /></div>
            </Raise>
          </div>
          <div className="card" style={{ padding: "16px 20px", display: "grid", gap: 10 }}>
            <div className="serif" style={{ fontSize: 18, fontWeight: 800 }}>Commentary</div>
            <Comm ov="14.4" r="W" text="Okafor beats the drive and takes the off stump. Marlow XI are 4 down." />
            <Comm ov="14.3" r="4" text="Salgado leans into a cover drive, no chance for the sweeper." />
            <Comm ov="14.2" r="0" text="Defended back to the bowler, no run." />
            <Comm ov="14.1" r="1" text="Quick single to mid-wicket to rotate the strike." />
          </div>
        </section>
        <aside style={{ display: "grid" }}>
          <Raise glow style={{ padding: 26, display: "flex", flexDirection: "column", gap: 16 }}>
            <div className="row" style={{ justifyContent: "space-between" }}><div className="serif" style={{ fontSize: 28, fontWeight: 800 }}>Plan the next over</div><span className="chip warn num">Locks in 0:14</span></div>
            <div style={{ height: 8, borderRadius: 8, background: "var(--field)" }}><div style={{ width: "78%", height: "100%", borderRadius: 8, background: "var(--pitch-t)" }} /></div>
            <div className="lbl">Batting intent for over 15</div>
            <div className="row" style={{ gap: 8 }}>{["Defend", "Balanced", "Attack"].map((x, i) => <span key={x} className="btn" style={{ flex: 1, minHeight: 52, background: i === 2 ? "var(--pitch)" : "transparent", color: i === 2 ? "var(--on-pitch)" : "var(--ink)", borderColor: i === 2 ? "var(--pitch)" : "var(--line)" }}>{x}</span>)}</div>
            <div style={{ fontSize: 13, color: "var(--muted)" }}>Attack suits a required rate of 10.18 with 6 wickets in hand.</div>
            <div className="div" />
            <div className="lbl">Next batter if a wicket falls</div>
            <div className="raise row" style={{ padding: 10, gap: 12 }}><Portrait n="Lukas Brandt" size={52} /><div style={{ flex: 1 }}><div className="serif" style={{ fontWeight: 800, fontSize: 18 }}>Lukas Brandt</div><div style={{ fontSize: 12, color: "var(--muted)" }}>All-rounder, rating 73</div></div><span style={{ color: "var(--pitch-t)", fontWeight: 700 }}>Change</span></div>
            <div className="lbl">Impact substitution, once per match</div>
            <div className="raise row" style={{ padding: 10, gap: 12 }}><Portrait n="Tomas Vela" size={52} /><div style={{ flex: 1 }}><div className="serif" style={{ fontWeight: 800, fontSize: 18 }}>Auto, Adaptive policy</div><div style={{ fontSize: 12, color: "var(--muted)" }}>Tomas Vela, spinner, comes on if needed</div></div><span style={{ color: "var(--pitch-t)", fontWeight: 700 }}>Set manually</span></div>
            <div className="lbl">Saved policy if you miss the lock</div>
            <div className="card" style={{ padding: "4px 14px" }}>
              {[["Policy", "Adaptive"], ["Intent while chasing", "Attack above 9 an over"], ["Next batter", "Lukas Brandt"]].map(([a, b], i) => <div key={a} className="row num" style={{ justifyContent: "space-between", padding: "10px 0", borderTop: i ? "1px solid var(--line)" : 0, fontSize: 14 }}><span style={{ color: "var(--muted)" }}>{a}</span><b>{b}</b></div>)}
            </div>
            <div style={{ flex: 1 }} />
            <div className="row" style={{ gap: 10, fontSize: 13, color: "var(--muted)" }}><Ico n="lock" size={20} /><span>Decisions are only open between overs. You never control a delivery.</span></div>
            <span className="btn p" style={{ minHeight: 58, fontSize: 17 }}>Confirm for over 15</span>
            <div style={{ fontSize: 12, color: "var(--muted)", textAlign: "center" }}>Your latest valid plan before the lock counts. If you miss it, your saved policy plays. The server has not simulated any future ball.</div>
          </Raise>
        </aside>
      </main>
    </Bp>
  );
}
