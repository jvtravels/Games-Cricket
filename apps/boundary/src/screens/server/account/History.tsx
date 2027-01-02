import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { accountApi } from "../../../api/account";
import { useServer } from "../../../api/server";
import { BackBtn, State, useFetched } from "../market/shared";
import { Row } from "../../extra/parts";
import { RetiredArchive } from "../profile/Career";

const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
const STATUS: Record<string, string> = { recruiting: "Recruiting", active: "In progress", playoffs: "Playoffs", completed: "Finished", cancelled: "Cancelled" };
const nrr = (n: number) => (n > 0 ? "+" : "") + n.toFixed(2);

export function ServerHistory() {
  const clubId = useServer((s) => s.me?.club?.id);
  const { data, error, loading, reload } = useFetched(async () => {
    const seasons = (await accountApi.myLeagues()).filter((s) => s.status !== "recruiting" && s.status !== "cancelled");
    return Promise.all(seasons.map(async (s) => {
      const table = await accountApi.standings(s.id);
      return { s, table, mine: table.find((r) => r.club_id === clubId) ?? null };
    }));
  }, [clubId]);
  const rows = (data ?? []).filter((r) => r.mine);
  const done = rows.filter((r) => r.s.status === "completed");
  const sum = (k: "played" | "wins" | "losses" | "ties") => rows.reduce((a, r) => a + (r.mine?.[k] ?? 0), 0);

  return (
    <Phone active="Club" title="Club history" sub="Seasons and records">
      <BackBtn label="club" onClick={() => navigate("club")} />
      {loading && !data && <State icon="clock" label="Loading" title="Loading your seasons" />}
      {error && <State tone="err" icon="lock" label="Not loaded" title={error}><button type="button" className="btn s" onClick={() => void reload()} style={{ minHeight: 48 }}>Try again</button></State>}
      {data && rows.length === 0 && <State icon="user" label="Nothing yet" title="No seasons played yet">Seasons you play in appear here once their fixtures begin.</State>}
      {rows.length > 0 && (
        <div className="raise" style={{ padding: 14, display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8, textAlign: "center" }} aria-label="Record across all seasons">
          {([["Played", sum("played")], ["Won", sum("wins")], ["Lost", sum("losses")], ["Tied", sum("ties")]] as const).map(([l, v]) => (
            <div key={l}><div className="serif num" style={{ fontSize: 30, fontWeight: 800 }}>{v}</div><div style={{ fontSize: 12, color: "var(--muted)" }}>{l}</div></div>
          ))}
        </div>
      )}
      {rows.length > 0 && <div className="lbl">Seasons</div>}
      {rows.map(({ s, table, mine }) => mine && (
        <Row key={s.id} label={`${s.league_name} season ${s.number}, ${STATUS[s.status] ?? s.status}, ${ord(mine.rank)} of ${table.length}`}>
          <span style={{ display: "grid", gap: 2 }}>
            <span><b>{s.league_name}</b>, season {s.number}</span>
            <span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{STATUS[s.status] ?? s.status}. {mine.wins}-{mine.losses}-{mine.ties}, {mine.points} pts, NRR {nrr(mine.nrr)}</span>
          </span>
          <span className="num" style={{ fontWeight: 800 }}>{ord(mine.rank)}<span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 400 }}> of {table.length}</span></span>
        </Row>
      ))}
      {data && rows.length > 0 && done.length === 0 && <div style={{ fontSize: 12, color: "var(--muted)" }}>No season has finished yet. Positions shown are current.</div>}
      {data && rows.length > 0 && <div style={{ fontSize: 12, color: "var(--muted)" }}>Record is from league matches in your latest 50 seasons.</div>}
      <RetiredArchive />
    </Phone>
  );
}
