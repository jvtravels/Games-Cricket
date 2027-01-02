import { Bp, DeskNav, Meter, Cr } from "./kit";
import { lot } from "./data";
import { PlayerCard, PlayerRow, Portrait } from "./game";
import { Credit3 } from "./art3d";
import { Ico } from "./art";

// Desktop 3: Auction room. Proxy second price, +5 steps, private maximum. The bid panel is the one glowing item.
export default function AuctionRoom() {
  const skills = [["Pace", 82], ["Accuracy", 76], ["Swing", 79], ["Death overs", 74], ["Fielding", 66], ["Fitness", 80]] as const;
  return (
    <Bp style={{ width: 1440, minHeight: 920 }}>
      <DeskNav active="Market" />
      <main style={{ padding: "24px 40px", display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 24 }}>
        <section style={{ display: "grid", gap: 18, alignContent: "start" }}>
          <div className="row" style={{ gap: 8, fontSize: 14, color: "var(--muted)" }}><span>Market</span><span>/</span><span style={{ color: "var(--ink)" }}>{lot.type}</span></div>
          <div className="raise row" style={{ padding: 22, gap: 26, alignItems: "flex-start" }}>
            <PlayerCard n={lot.name} role={lot.role} ovr={lot.ovr} age={lot.age} form="up" icon="ball" w={200} />
            <div style={{ flex: 1, display: "grid", gap: 12 }}>
              <h1 className="serif" style={{ margin: 0, fontSize: 48, lineHeight: 1 }}>{lot.name}</h1>
              <div style={{ color: "var(--muted)", fontSize: 16 }}>{lot.role}, age {lot.age}, owned by Eastside Comets</div>
              <div className="row" style={{ gap: 8, flexWrap: "wrap" }}><span className="chip">Rating {lot.ovr}</span><span className="chip">Potential {lot.pot}</span><span className="chip">Peer auction, 2 h</span><span className="chip warn">Role gap: you have 1 fast bowler in XI</span></div>
              <div className="div" />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 28px" }}>
                {skills.map(([k, v]) => <div key={k}><div className="row num" style={{ justifyContent: "space-between", fontSize: 14 }}><span>{k}</span><b>{v}</b></div><Meter v={v} /></div>)}
              </div>
            </div>
          </div>
          <div className="card" style={{ padding: 22 }}>
            <div className="serif" style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>Public bid activity</div>
            {[["Dunmore Ironclads", "58", "4 min ago"], ["Kestrel Park", "53", "11 min ago"], ["Dunmore Ironclads", "48", "32 min ago"]].map(([a, b, c]) => <div key={c} className="row num" style={{ justifyContent: "space-between", padding: "10px 0", borderTop: "1px solid var(--line)" }}><span style={{ flex: 1 }}>{a}</span><span style={{ flex: 1 }}><Cr v={b} /></span><span style={{ color: "var(--muted)" }}>{c}</span></div>)}
            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>Only public prices and times appear here. Maximum bids are never shown.</div>
          </div>
          <div className="card" style={{ padding: 22, display: "grid", gap: 10 }}>
            <div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>Similar lots</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <PlayerRow n="Dara Okonjo" role="Spinner, 23, system auction, 18 h" ovr={71} h={68} right={<span className="row num" style={{ fontWeight: 800, gap: 6 }}><Credit3 size={24} />CR 44</span>} />
              <PlayerRow n="Emil Voss" role="Fast bowler, 24, peer auction, 1 h" ovr={69} h={68} right={<span className="row num" style={{ fontWeight: 800, gap: 6 }}><Credit3 size={24} />CR 36</span>} />
            </div>
          </div>
        </section>
        <aside className="raise glow" style={{ padding: 26, alignSelf: "start", display: "grid", gap: 16 }}>
          <div className="row" style={{ justifyContent: "space-between" }}><span className="lbl">Time left</span><span className="chip live">Ends in {lot.left}</span></div>
          <div className="row" style={{ gap: 16 }}>
            <Credit3 size={84} />
            <div><div className="lbl">Current price</div><div className="serif num" style={{ fontSize: 60, fontWeight: 800, lineHeight: 1 }}>CR {lot.current}</div><div style={{ color: "var(--muted)", fontSize: 14, marginTop: 4 }}>Reserve CR {lot.reserve} met, {lot.bids} bids</div></div>
          </div>
          <div className="row" style={{ gap: 10, background: "var(--field)", borderRadius: 6, padding: "8px 12px" }}><Portrait n="Dunmore Ironclads" size={28} round /><span style={{ fontSize: 14 }}>Leading: Dunmore Ironclads. You are not leading.</span></div>
          <div className="div" />
          <div>
            <label className="lbl" htmlFor="max">Your maximum bid</label>
            <div className="row card num" style={{ minHeight: 64, padding: "0 16px", marginTop: 6, fontSize: 30, fontWeight: 800, justifyContent: "space-between", borderWidth: 2, borderColor: "var(--pitch)" }}><span id="max">CR 90</span><span style={{ fontSize: 13, color: "var(--muted)", fontWeight: 600 }}>min CR {lot.next}, steps of 5</span></div>
          </div>
          <div style={{ background: "var(--field)", borderRadius: 6, padding: 14, fontSize: 14 }}>
            <b>How you pay:</b> you only pay one CR 5 step above the next-highest bidder, up to your maximum. If nobody tops CR 58, you pay CR 63.
          </div>
          <div className="row num" style={{ justifyContent: "space-between", fontSize: 14 }}><span>Held until result or outbid</span><b>CR 90</b></div>
          <div className="row num" style={{ justifyContent: "space-between", fontSize: 14 }}><span>Available after hold</span><Cr v="310" /></div>
          <div className="row num" style={{ justifyContent: "space-between", fontSize: 14 }}><span>Seller fee on sale</span><b>5%, paid by the seller</b></div>
          <div className="row num" style={{ justifyContent: "space-between", fontSize: 14 }}><span>Roster slots</span><b>18 of 22 used</b></div>
          <span className="btn p" style={{ minHeight: 58, fontSize: 17 }}>Place maximum bid</span>
          <div className="row" style={{ gap: 8, fontSize: 12, color: "var(--muted)", justifyContent: "center" }}><Ico n="lock" size={16} />Retrying after a timeout never bids twice.</div>
        </aside>
      </main>
    </Bp>
  );
}
