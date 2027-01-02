import { useParams } from "../../nav";
import { Phone } from "../../ui/kit";
import { ClubBadge } from "../../ui/ClubBadge";
import { navigate } from "../../nav";
import { clubsApi, type ClubPublic } from "../../api/clubs";
import { BackLink, ErrorBox, Loading, useLoad, useMyClubId } from "./league/shared";
import { RetiredArchive } from "./profile/Career";

// Screen 39: club history and public profile. `s39` is my club; `s39?c=<id>` is any club as other managers see it.
// Shows only public facts (record, trophies, form, best players); never balances or account data.
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const seam = { borderTop: "1px dashed var(--line)" } as const;
const chip = (won: boolean | null) => ({ minWidth: 28, height: 28, borderRadius: 6, display: "inline-grid", placeItems: "center", fontWeight: 800, fontSize: 13,
  background: won === true ? "#3D63F5" : "transparent", color: won === true ? "#fff" : "var(--text)", border: won === true ? "none" : "1px solid var(--line)" });
const res = (won: boolean | null) => (won === true ? "W" : won === false ? "L" : "–");
const margin = (won: boolean | null, t: string | null) => (won === null ? (t ?? "Tied or no result") : `${won ? "Won" : "Lost"}${t ? ` by ${t}` : ""}`);
const resWord = (won: boolean | null) => (won === true ? "Won" : won === false ? "Lost" : "Tied or no result");

function Stat({ k, v }: { k: string; v: string | number }) {
  return <div style={{ display: "grid", gap: 2 }}><div className="lbl">{k}</div><div className="serif num" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1 }}>{v}</div></div>;
}

function Body({ c }: { c: ClubPublic }) {
  const r = c.record, h = c.head_to_head;
  return (
    <>
      <div className="row" style={{ gap: 14, paddingTop: 4 }}>
        <ClubBadge name={c.badge.name} crest={c.badge.crest} primary={c.badge.kit_primary} secondary={c.badge.kit_secondary} pattern={c.badge.kit_pattern} size={58} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className="serif" style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.05, margin: 0, overflowWrap: "anywhere" }}>{c.name}</h1>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>{c.city}. Founded {day(c.founded_at)}</div>
          <div style={{ fontSize: 13, color: "#8FB0FF", fontWeight: 700 }}>{c.reputation.tier} <span className="num">({c.reputation.score})</span></div>
        </div>
      </div>

      <section className="raise" aria-label="Record" style={{ padding: 12, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
        <Stat k="Played" v={r.played} /><Stat k="Won" v={r.wins} /><Stat k="Win %" v={r.win_pct === null ? "–" : `${r.win_pct}%`} /><Stat k="Titles" v={r.titles} />
      </section>

      {h && (
        <section className="raise" aria-label="Head to head with your club" style={{ padding: 12, display: "grid", gap: 6 }}>
          <div className="lbl">Head to head</div>
          <div className="num" style={{ fontSize: 14 }}>{h.played ? `You ${h.my_wins}, ${c.name} ${h.their_wins}${h.other ? `, ${h.other} tied or no result` : ""}` : "You haven't played each other yet."}</div>
        </section>
      )}

      <section className="raise" aria-label="Recent form" style={{ padding: 12, display: "grid", gap: 8 }}>
        <div className="lbl">Recent form</div>
        {c.recent.length === 0 ? <div style={{ fontSize: 13, color: "var(--muted)" }}>No finished matches yet.</div> : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid" }}>
            {c.recent.map((m, i) => (
              <li key={m.fixture_id} style={{ ...(i ? seam : {}), padding: "8px 0" }}>
                <button onClick={() => navigate(`s39?c=${m.opponent_id}`)} aria-label={`${resWord(m.won)} against ${m.opponent_name}, ${day(m.at)}. Open ${m.opponent_name}`}
                  style={{ all: "unset", cursor: "pointer", display: "flex", gap: 10, alignItems: "center", width: "100%", minHeight: 44 }}>
                  <span aria-hidden style={chip(m.won)}>{res(m.won)}</span>
                  <span style={{ flex: 1, minWidth: 0 }}><b>v {m.opponent_name}</b><br /><span style={{ fontSize: 12, color: "var(--muted)" }}>{margin(m.won, m.result_text)}. {day(m.at)}</span></span>
                  <span aria-hidden style={{ color: "var(--muted)" }}>›</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="raise" aria-label="Trophy cabinet" style={{ padding: 12, display: "grid", gap: 8 }}>
        <div className="lbl">Trophy cabinet <span className="num">{r.titles} titles, {r.runner_ups} runner-up</span></div>
        {c.trophies.length === 0 ? <div style={{ fontSize: 13, color: "var(--muted)" }}>No trophies yet. Win or finish second in a league season to fill the cabinet.</div>
          : c.trophies.map((t, i) => (
            <div key={`${t.league_name}-${t.season_number}-${t.kind}`} style={{ ...(i ? seam : {}), paddingTop: i ? 8 : 0, display: "flex", gap: 10, alignItems: "center" }}>
              <span aria-hidden style={{ width: 10, height: 10, borderRadius: 10, background: t.kind === "champion" ? "var(--seam)" : "var(--line)" }} />
              <span style={{ flex: 1 }}><b>{t.kind === "champion" ? "Champions" : "Runner-up"}</b>, {t.league_name} season {t.season_number}<br /><span style={{ fontSize: 12, color: "var(--muted)" }}>{day(t.at)}</span></span>
            </div>
          ))}
      </section>

      <section className="raise" aria-label="Best players" style={{ padding: 12, display: "grid", gap: 6 }}>
        <div className="lbl">Best players</div>
        {c.top_players.map((p, i) => (
          <div key={p.id} className="row" style={{ ...(i ? seam : {}), paddingTop: i ? 6 : 0, gap: 8 }}>
            <span style={{ flex: 1, minWidth: 0 }}><button type="button" onClick={() => navigate(`player?p=${p.id}`)} style={{ all: "unset", cursor: "pointer", fontWeight: 700, color: "#8FB0FF", minHeight: 44 }}>{p.name}</button> <span style={{ fontSize: 12, color: "var(--muted)" }}>{p.role}, {p.age}</span></span>
            <span className="serif num" style={{ fontWeight: 800 }} aria-label={`rating ${p.rating}`}>{p.rating}</span>
          </div>
        ))}
      </section>

      {c.achievements.length > 0 && (
        <section className="raise" aria-label="Achievements" style={{ padding: 12, display: "grid", gap: 6 }}>
          <div className="lbl">Achievements <span className="num">{c.achievements.length}</span></div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {c.achievements.map((a) => <span key={a.key} style={{ padding: "4px 8px", borderRadius: 6, border: "1px solid var(--seam)", color: "var(--seam)", fontSize: 12, fontWeight: 700 }}>{a.title}</span>)}
          </div>
        </section>
      )}
    </>
  );
}

export function ServerClubHistory() {
  const { c: param } = useParams<{ c?: string }>();
  const mine = useMyClubId();
  const id = typeof param === "string" && param ? param : mine;
  const r = useLoad(() => (id ? clubsApi.publicProfile(id) : Promise.resolve(null)), [id]);
  const own = !param || r.data?.is_me;
  return (
    <Phone active="Club" title={own ? "Club history" : "Club profile"} sub={own ? "What other managers see" : "Public record"}>
      <BackLink />
      {r.error ? <ErrorBox message={r.error} onRetry={r.reload} /> : !r.data ? <Loading what="club" /> : <Body c={r.data} />}
      {r.data && !r.data.is_me && <button type="button" className="btn s" aria-label={`Opposition report on ${r.data.name}`} onClick={() => navigate(`opp?c=${r.data!.id}`)}>Opposition report</button>}
      {r.data && !r.data.is_me && <button type="button" className="btn s" aria-label={`Report ${r.data.name} to the Boundary team`} onClick={() => navigate(`s48?cat=offensive_name&club=${encodeURIComponent(r.data!.id)}&about=${encodeURIComponent(r.data!.name)}`)}>Report this club</button>}
      {own && r.data && <button type="button" className="btn s" aria-label="All your matches, with analysis" onClick={() => navigate("mh")}>Match history</button>}
      {own && <RetiredArchive />}
    </Phone>
  );
}
