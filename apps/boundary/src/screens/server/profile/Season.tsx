import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { api } from "../../../api/client";
import { BackLink, Btn, DONE, Empty, ErrorBox, Loading, fixtureStatus, fxLink, nrr, ord, seasonStatus, stageName, useMyClubId, useSeason, when } from "../league/shared";
import { KV } from "../market/shared";
import { qk, useApiQuery, useCalendar } from "../../../api/queries";

export const slotText = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${m % 60 ? String(m % 60).padStart(2, "0") : "00"}`;

const Stat = ({ l, v }: { l: string; v: number | string }) => (
  <div className="raise" style={{ padding: 10, textAlign: "center" }}>
    <div className="serif num" style={{ fontSize: 26, fontWeight: 800 }}>{v}</div>
    <div style={{ fontSize: 12, color: "var(--muted)" }}>{l}</div>
  </div>
);
const Chev = () => <span aria-hidden style={{ color: "var(--pitch-t)", fontSize: 20 }}>›</span>;
const LinkRow = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" className="raise" aria-label={label} onClick={onClick} style={{ appearance: "none", font: "inherit", color: "inherit", textAlign: "left", boxSizing: "border-box", width: "100%", cursor: "pointer", minHeight: 48, padding: "10px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, fontSize: 14 }}>
    {children}<Chev />
  </button>
);

export function ServerSeasonHub() {
  const season = useSeason();
  const me = useMyClubId();
  const s = season.data;
  const id = s?.id;
  const table = useApiQuery(qk.standings(id), () => (id ? api.standings(id) : Promise.resolve([])));
  const fx = useApiQuery(qk.fixtures(id), () => (id ? api.fixtures(id) : Promise.resolve([])));
  const cal = useCalendar();
  const err = season.error ?? table.error ?? fx.error ?? cal.error;
  const reload = () => { season.reload(); table.reload(); fx.reload(); cal.reload(); };

  const league = (fx.data ?? []).filter((f) => f.stage === "league");
  const totalRounds = league.reduce((m, f) => Math.max(m, f.round), 0);
  const openRound = league.filter((f) => !DONE.has(f.status)).reduce((m, f) => Math.min(m, f.round), Infinity);
  const next = id ? cal.data?.find((c) => c.season_id === id) : undefined;
  const mine = table.data?.find((r) => r.club_id === me);
  const progress = !s || league.length === 0 ? undefined
    : s.status === "playoffs" ? "Playoffs"
    : s.status === "completed" ? "Season finished"
    : s.status === "cancelled" ? "Cancelled"
    : Number.isFinite(openRound) ? `Round ${openRound} of ${totalRounds}` : `${totalRounds} rounds played`;
  const playoffs = s ? (s.capacity === 4 ? "Top 2 meet in the final" : "Top 4 play semi-finals, then the final") : "";

  return (
    <Phone active="Leagues" title={s?.league_name ?? "Season"} sub={progress ?? (s ? seasonStatus(s.status) : undefined)}>
      <BackLink label="Leagues" onClick={() => navigate("leagues")} />
      {(season.loading || table.loading || fx.loading) && !s && <Loading what="the season" />}
      {err && <ErrorBox message={err} onRetry={reload} />}
      {!season.loading && !s && !season.error && <Empty title="No league yet" text="Join a public league or start your own to see a season here."><Btn kind="s" label="Discover leagues" onClick={() => navigate("s22")}>Discover leagues</Btn></Empty>}
      {s && (
        <>
          <div className="row" style={{ gap: 8 }}>
            <span className="chip">{seasonStatus(s.status)}</span>
            <span className="num" style={{ fontSize: 13, color: "var(--muted)" }}>Season {s.number}, run by {s.commissioner_name}</span>
          </div>
          {s.status === "cancelled" && <Empty title="Season cancelled" text={s.cancel_reason ? `Reason: ${s.cancel_reason.replace(/_/g, " ")}.` : "This season did not go ahead."} />}
          {s.status === "recruiting" && (
            <Empty title="Waiting for clubs" text={`${s.member_count} of ${s.capacity} clubs have joined, ${s.seats_left} seat${s.seats_left === 1 ? "" : "s"} left. Joining closes ${when(s.recruiting_deadline)}.${s.starts_at ? ` The season starts ${when(s.starts_at)}.` : " The season starts once every seat is filled."}`} />
          )}
          {s.status !== "recruiting" && s.status !== "cancelled" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
              <Stat l="Position" v={mine ? `${ord(mine.rank)}/${table.data?.length ?? s.capacity}` : "None"} />
              <Stat l="Points" v={mine?.points ?? "None"} />
              <Stat l="Played" v={mine?.played ?? "None"} />
            </div>
          )}
          {mine && <div className="num" style={{ fontSize: 13, color: "var(--muted)" }}>Won {mine.wins}, lost {mine.losses}, tied {mine.ties}, net run rate {nrr(mine.nrr)}</div>}
          {next && (
            <div className={next.status === "live" ? "raise glow" : "raise"} style={{ padding: 12, display: "grid", gap: 8 }}>
              <div className="lbl">{next.status === "live" ? "Live now" : "Next fixture"}, {stageName(next.stage)} round {next.round}</div>
              <div className="serif" style={{ fontSize: 18, fontWeight: 800 }}>{next.home_name} v {next.away_name}</div>
              <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{when(next.scheduled_at)}, {fixtureStatus(next.status)}</div>
              <Btn label={next.status === "live" ? "Open live match" : "Open fixture lobby"} onClick={() => navigate(`${next.status === "live" ? "live" : "s29"}?${fxLink(next.id, s.id)}`)}>{next.status === "live" ? "Open live match" : "Fixture lobby"}</Btn>
            </div>
          )}
          <div className="row" style={{ gap: 8 }}>
            <Btn kind="s" grow label="League table" onClick={() => navigate(`s27?s=${s.id}`)}>Table</Btn>
            <Btn kind="s" grow label="Fixture calendar" onClick={() => navigate(`s26?s=${s.id}`)}>Calendar</Btn>
          </div>
          <div className="lbl">Rules (set by the commissioner)</div>
          <div className="card" style={{ padding: "6px 14px" }}>
            <KV k="Clubs" v={s.capacity} />
            <KV k="Who can join" v={s.visibility === "public" ? "Public" : "Invite only"} />
            <KV k="Matchdays a week" v={s.frequency} />
            <KV k="Match start" v={`${slotText(s.start_minute)} ${s.timezone}`} />
            <KV k="Format" v="T20, 20 overs a side" />
            <KV k="Points" v="Win 2, tie 1" />
            <KV k="Playoffs" v={playoffs} />
          </div>
          <LinkRow label="Clubs in league" onClick={() => navigate(`s24?s=${s.id}`)}><span>Clubs in league, {s.member_count} of {s.capacity}</span></LinkRow>
          <LinkRow label="Playoff bracket" onClick={() => navigate(`s28?s=${s.id}`)}><span>Playoff bracket</span></LinkRow>
        </>
      )}
    </Phone>
  );
}
