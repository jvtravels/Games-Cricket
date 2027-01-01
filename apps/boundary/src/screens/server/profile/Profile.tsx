import { Phone } from "../../../ui/kit";
import { Portrait, tierOf } from "../../../ui/game";
import { back, navigate } from "../../../nav";
import { BackLink, Btn, Empty, ErrorBox, Loading } from "../league/shared";
import { KV, useFetched } from "../market/shared";
import { intelApi } from "../../../api/intel";
import { TransferHistory } from "../market/PlayerHistory";
import { CareerPanel } from "./Career";
import { FormPanel } from "./Form";
import { SpecSection } from "../Specialisations";
import { PlayerPicker, skillName, useRosterPlayer } from "./shared";

const Stat = ({ l, v }: { l: string; v: number | string }) => (
  <div className="raise" style={{ padding: 10, textAlign: "center" }}>
    <div className="serif num" style={{ fontSize: 26, fontWeight: 800 }}>{v}</div>
    <div style={{ fontSize: 12, color: "var(--muted)" }}>{l}</div>
  </div>
);

/** Identity and derived roles from the profile endpoint (hand, style, region are identity only). */
function Identity({ id }: { id: string }) {
  const r = useFetched(() => intelApi.profile(id), [id]);
  const d = r.data;
  if (!d) return null;
  return (
    <>
    <div className="card" style={{ padding: "6px 14px" }}>
      {d.secondary_role && <KV k="Second job" v={d.secondary_role} />}
      {d.stage && <KV k="Career stage" v={d.stage} />}
      <KV k="Bats" v={`${d.batting_hand}-handed`} />
      <KV k="Bowls" v={d.bowling_style ?? "Does not bowl"} />
      <KV k="From" v={d.region} />
      <div style={{ fontSize: 12, color: "var(--muted)", paddingBottom: 4 }}>{d.identity_note}</div>
    </div>
    <SpecSection rows={d.specialisations} note={d.specialisation_note} />
    </>
  );
}

export function ServerProfile() {
  const { p, players, lineup, pick, error, loading, reload } = useRosterPlayer();
  const inXi = p && lineup.data ? lineup.data.xi.includes(p.id) : null;
  const t = p ? tierOf(p.rating) : null;
  return (
    <Phone active="Squad" title="Player profile" sub={p?.name}>
      {/* Back to wherever the player was opened from (squad, scouting, a line-up); opened directly, it falls back to Home. */}
      <BackLink label="Back" onClick={back} />
      {loading && !p && <Loading what="your squad" />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {!loading && !error && players.length === 0 && <Empty title="No players yet" text="Your squad is empty. Sign players in the market." ><Btn kind="s" label="Open market" onClick={() => navigate("market")}>Open market</Btn></Empty>}
      {p && t && (
        <>
          <PlayerPicker players={players} current={p.id} onPick={pick} />
          <div className="raise" style={{ padding: 14, display: "flex", gap: 14, alignItems: "center" }}>
            <Portrait n={p.name} size={88} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="serif" style={{ fontSize: 24, fontWeight: 800 }}>{p.name}</div>
              <div style={{ color: "var(--muted)", fontSize: 13 }}>{p.role}, age {p.age}</div>
              <span className="chip" style={{ marginTop: 6, background: t.c, color: t.ink, borderColor: t.c }}>{t.name}</span>
            </div>
            <div className="serif num" style={{ fontSize: 44, fontWeight: 800 }} aria-label={`Rating ${p.rating}`}>{p.rating}</div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
            <Stat l="Batting" v={p.batting} /><Stat l="Bowling" v={p.bowling} /><Stat l="Potential" v={p.potential} />
          </div>
          <FormPanel playerId={p.id} />
          <div className="card" style={{ padding: "6px 14px" }}>
            <KV k="Match status" v={inXi === null ? "Loading" : inXi ? "In your XI" : "On the bench"} />
            {(["fielding", "pace_handling", "spin_handling", "power", "accuracy", "composure"] as const).map((k) => <KV key={k} k={skillName(k)} v={p[k]} />)}
            <KV k="Can be traded" v={p.tradable ? "Yes" : "Not now"} />
          </div>
          <Identity id={p.id} />
          <Btn kind="s" label="Full profile with what each skill does" onClick={() => navigate(`player?p=${p.id}`)}>Full profile: what each skill does</Btn>
          <TransferHistory playerId={p.id} />
          <div className="row" style={{ gap: 8 }}>
            <Btn kind="s" grow label="Open lineup" onClick={() => navigate("s18")}>Lineup</Btn>
            <Btn kind="s" grow label="Training" onClick={() => navigate("s17")}>Training</Btn>
          </div>
          <CareerPanel playerId={p.id} />
        </>
      )}
    </Phone>
  );
}
