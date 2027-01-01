import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { intelApi, type TransferReview } from "../../../api/intel";
import { BackBtn, KV, State, lakh, useFetched } from "./shared";

// MI-12: how your signings turned out. Price paid, training gained, resale or current value.
type Item = TransferReview["items"][number];
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const STATUS: Record<Item["status"], string> = { in_squad: "In your squad", sold: "Sold on", left: "No longer in your squad" };

function Signing({ i }: { i: Item }) {
  const net = i.net_lakh;
  return (
    <li className="card" style={{ padding: "10px 14px", display: "grid", gap: 4, listStyle: "none" }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
        <button type="button" onClick={() => navigate(`player?p=${i.player_id}`)} style={{ all: "unset", cursor: "pointer", fontWeight: 800, fontSize: 16, color: "#8FB0FF", minHeight: 44, display: "flex", alignItems: "center" }}>{i.name}</button>
        <span className="chip">{STATUS[i.status]}</span>
      </div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>{i.role}, age {i.age}, rated {i.rating_now} now</div>
      <KV k={`Bought ${day(i.bought_at)}`} v={lakh(i.bought_lakh)} />
      <KV k="Skill points gained with you" v={i.skill_points_gained > 0 ? `+${i.skill_points_gained}` : "0"} />
      {i.status === "sold" && i.sold_lakh != null && <KV k={`Sold ${i.sold_at ? day(i.sold_at) : ""}`} v={lakh(i.sold_lakh)} />}
      {net != null && <KV k="Net after fee" v={<span style={{ color: net < 0 ? "var(--seam)" : "#8FB0FF" }}>{net >= 0 ? `+${lakh(net)}` : `−${lakh(-net)}`}</span>} />}
      {i.status === "in_squad" && <KV k="Typical price today" v={i.value_now_lakh == null ? "Too few sales" : lakh(i.value_now_lakh)} />}
    </li>
  );
}

export function ServerTransferReview() {
  const r = useFetched(() => intelApi.transferReview(), []);
  return (
    <Phone active="Market" title="Transfer review" sub="How your signings turned out">
      <BackBtn label="previous screen" />
      {r.error ? <State tone="err" icon="clock" label="Not available" title="Review didn't load">{r.error}</State>
        : !r.data ? <div style={{ color: "var(--muted)" }}>Loading…</div>
        : r.data.items.length === 0 ? <State icon="gavel" label="No signings" title="You haven't bought a player yet">Players you win at auction appear here.<div style={{ marginTop: 8 }}><button type="button" className="btn p" onClick={() => navigate("market")}>Open Market</button></div></State> : (
          <>
            <ul style={{ margin: 0, padding: 0, display: "grid", gap: 8 }}>{r.data.items.map((i) => <Signing key={`${i.player_id}-${i.bought_at}`} i={i} />)}</ul>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>{r.data.note}</div>
          </>
        )}
    </Phone>
  );
}
