import { Phone, Cr } from "./kit";
import { Portrait, Raise } from "./game";
import { Credit3 } from "./art3d";
import { Ico } from "./art";
import { lot } from "./data";

// Mobile 3: Bid sheet. Binding escrow preview, private maximum, retry-safe. Timer is the loudest element.
export default function MobBid() {
  return (
    <Phone active="" noTabs>
      <div className="row" style={{ gap: 8, paddingTop: 10, minHeight: 44 }}><span style={{ fontSize: 26, color: "var(--pitch-t)", lineHeight: 1 }} aria-label="Back">‹</span><div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>Place a bid</div></div>
      <Raise glow style={{ padding: 12 }}>
        <div className="row" style={{ gap: 12 }}>
          <Portrait n={lot.name} size={64} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="serif" style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.1 }}>{lot.name}</div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>{lot.role}, age {lot.age}, rating {lot.ovr}</div>
            <span className="chip live" style={{ marginTop: 6, height: 22 }}>Live auction</span>
          </div>
        </div>
        <div className="div" style={{ margin: "10px 0 6px" }} />
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
          <div><div className="lbl">Ends in</div><div className="serif num" style={{ fontSize: 44, fontWeight: 800, lineHeight: 1 }}>1:12:44</div></div>
          <div style={{ fontSize: 12, color: "var(--muted)", textAlign: "right", maxWidth: 130 }}>A bid in the last 2 min extends it by 2 min</div>
        </div>
      </Raise>
      <div className="row num" style={{ justifyContent: "space-between" }}>
        <div><div className="lbl">Current</div><div className="serif" style={{ fontSize: 28, fontWeight: 800 }}>CR {lot.current}</div></div>
        <div style={{ textAlign: "right" }}><div className="lbl">Minimum next, steps of 5</div><div className="serif" style={{ fontSize: 28, fontWeight: 800 }}>CR {lot.next}</div></div>
      </div>
      <div>
        <div className="row" style={{ justifyContent: "space-between" }}><span className="lbl">Your maximum, private</span><span className="row" style={{ gap: 4, fontSize: 12, color: "var(--muted)" }}><Ico n="lock" size={14} />Rivals never see it</span></div>
        <div className="card row num" style={{ height: 56, padding: "0 16px", marginTop: 6, fontSize: 30, fontWeight: 800, borderWidth: 2, borderColor: "var(--pitch)" }}>CR 90</div>
        <div className="row" style={{ gap: 8, marginTop: 8 }}>{["+5", "+10", "+25"].map((x) => <span key={x} className="btn s num" style={{ flex: 1, minHeight: 44 }}>{x}</span>)}</div>
      </div>
      <Raise style={{ padding: 12, display: "grid", gap: 6 }}>
        <div className="row" style={{ gap: 12 }}>
          <Credit3 size={48} />
          <div style={{ flex: 1, fontSize: 13 }}>You pay one CR 5 step above the runner-up, never above your maximum.</div>
        </div>
        <div className="div" />
        <div className="row num" style={{ justifyContent: "space-between", fontSize: 14 }}><span>Held now</span><b>CR 90</b></div>
        <div className="row num" style={{ justifyContent: "space-between", fontSize: 14 }}><span>Available after</span><Cr v="310" /></div>
        <div className="row num" style={{ justifyContent: "space-between", fontSize: 14 }}><span>Roster slots</span><b>18 / 22</b></div>
      </Raise>
      <div style={{ flex: 1 }} />
      <span className="btn p" style={{ minHeight: 56, fontSize: 17 }}>Place maximum bid</span>
    </Phone>
  );
}
