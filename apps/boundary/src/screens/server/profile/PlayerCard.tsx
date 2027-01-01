import { useLocalSearchParams } from "expo-router";
import { Phone } from "../../../ui/kit";
import { Portrait } from "../../../ui/game";
import { navigate } from "../../../nav";
import { intelApi, type PlayerProfile } from "../../../api/intel";
import { TransferHistory } from "../market/PlayerHistory";
import { CareerPanel } from "./Career";
import { BackBtn, KV, State, useFetched } from "../market/shared";
import { SpecSection } from "../Specialisations";

// Detailed player profile (PP-01..). `player?p=<id>`: any player. Full attribute sheet for your own players and
// players up for auction; other clubs' players show identity, role, age and rating only. Every attribute shown
// is one the match engine reads; form and a separate technique skill are not shown because no engine uses them.
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function Bar({ v }: { v: number }) {
  return <span aria-hidden style={{ display: "block", height: 6, borderRadius: 6, background: "var(--line)", overflow: "hidden" }}><span style={{ display: "block", width: `${Math.max(0, Math.min(100, v))}%`, height: "100%", background: "#3D63F5" }} /></span>;
}

function Body({ p }: { p: PlayerProfile }) {
  const f = p.franchise;
  return (
    <>
      <section className="raise" aria-label="Player" style={{ padding: 14, display: "grid", gap: 10 }}>
        <div className="row" style={{ gap: 14 }}>
          <Portrait n={p.name} size={72} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 className="serif" style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.05, margin: 0, overflowWrap: "anywhere" }}>{p.name}</h1>
            <div style={{ fontSize: 14 }}>{p.role}{p.secondary_role ? `, ${p.secondary_role.toLowerCase()}` : ""}</div>
            {f.kind === "club" && f.club_id
              ? <button type="button" onClick={() => navigate(`s39?c=${f.club_id}`)} style={{ all: "unset", cursor: "pointer", fontSize: 14, fontWeight: 700, color: "#8FB0FF", minHeight: 44, display: "flex", alignItems: "center" }}>{f.name}{p.mine ? " (your club)" : ""}</button>
              : <div style={{ fontSize: 14, color: "var(--muted)", minHeight: 44, display: "flex", alignItems: "center" }}>{f.name}</div>}
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, borderTop: "1px dashed var(--line)", paddingTop: 10 }}>
          <div><div className="lbl">Rating</div><div className="serif num" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1 }}>{p.rating}</div></div>
          <div><div className="lbl">Potential</div><div className="serif num" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1 }}>{p.potential ?? "–"}</div></div>
          <div><div className="lbl">Age</div><div className="serif num" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1 }}>{p.age}</div></div>
        </div>
        {p.stage && <div style={{ fontSize: 14, color: "#8FB0FF", fontWeight: 700 }}>{p.stage}</div>}
      </section>

      {p.auction_id && !p.mine && <button type="button" className="btn p" style={{ minHeight: 48 }} onClick={() => navigate(`bid?l=${p.auction_id}`)}>Open the auction</button>}

      <section className="card" aria-label="Identity" style={{ padding: "8px 14px" }}>
        <KV k="Bats" v={`${p.batting_hand}-handed`} />
        <KV k="Bowls" v={p.bowling_style ?? "Does not bowl"} />
        <KV k="From" v={p.region} />
        <div style={{ fontSize: 12, color: "var(--muted)", paddingBottom: 4 }}>{p.identity_note} Regions are fictional.</div>
      </section>

      <SpecSection rows={p.specialisations} note={p.specialisation_note} />

      {!p.full && <State icon="lock" label="Scouting" title="Detailed skills are private">The club keeps this player&apos;s skill sheet and potential private. They show here if the player is listed for auction.</State>}
      {p.full && p.groups.map((g) => (
        <section key={g.name} className="card" aria-label={`${g.name} skills`} style={{ padding: "10px 14px", display: "grid", gap: 8 }}>
          <div className="lbl">{g.name}</div>
          {g.attributes.map((a) => (
            <div key={a.key} style={{ display: "grid", gap: 3 }}>
              <div className="row" style={{ justifyContent: "space-between" }}><span style={{ fontSize: 14, fontWeight: 700 }}>{a.label}</span><span className="num" style={{ fontWeight: 800 }}>{a.value ?? "–"}</span></div>
              {a.value != null && <Bar v={a.value} />}
              <div style={{ fontSize: 12, color: "var(--muted)" }}>{a.effect}</div>
            </div>
          ))}
        </section>
      ))}

      {p.training && (
        <section className="card" aria-label="Training" style={{ padding: "8px 14px" }}>
          <div className="lbl" style={{ paddingTop: 4 }}>Training with you</div>
          <KV k="Sessions" v={p.training.sessions} />
          <KV k="Skill points gained" v={p.training.points_gained} />
          <KV k="XP per session at this age" v={p.training.xp_per_session} />
          {p.training.last_at && <KV k="Last session" v={day(p.training.last_at)} />}
        </section>
      )}
      {p.mine && (
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn s" style={{ flex: 1, minHeight: 44 }} onClick={() => navigate("s17")}>Train</button>
          {p.tradable && <button type="button" className="btn s" style={{ flex: 1, minHeight: 44 }} onClick={() => navigate("s12")}>Sell</button>}
        </div>
      )}
      {p.tradable === false && <div style={{ fontSize: 12, color: "var(--muted)" }}>This player can&apos;t be sold yet.</div>}
      <TransferHistory playerId={p.id} />
      <CareerPanel playerId={p.id} />
    </>
  );
}

export function ServerPlayerCard() {
  const { p: id } = useLocalSearchParams<{ p: string }>();
  const r = useFetched(() => intelApi.profile(String(id)), [id]);
  return (
    <Phone active="Market" title="Player profile" sub={r.data?.mine ? "Your player" : ""}>
      <BackBtn label="previous screen" />
      {!id ? <State icon="user" label="No player" title="Pick a player from your squad, a club or an auction" />
        : r.error ? <State tone="err" icon="clock" label="Not available" title="This player didn't load">{r.error}</State>
        : !r.data ? <div style={{ color: "var(--muted)" }}>Loading…</div> : <Body p={r.data} />}
    </Phone>
  );
}
