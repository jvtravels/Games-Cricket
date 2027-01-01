import { useState } from "react";
import { Phone } from "../../../ui/kit";
import { Crest } from "../../../ui/Crest";
import { navigate } from "../../../nav";
import { api, leagueApi, type Season } from "../../../api/client";
import { qk, reloadClub, useApiQuery } from "../../../api/queries";
import { squadExtraApi } from "../../../api/squadExtra";
import { FieldNote } from "../../../ui/field";
import { checkInvite, checkName, cleanInvite } from "../../../validate";
import { BackLink, Btn, Empty, ErrorBox, Loading, errText, useMyClubId, useSeason, when } from "../league/shared";
import { KV } from "../market/shared";
import { slotText } from "./Season";

const CAPS = [4, 6, 8, 10]; const FREQS = [1, 2, 3, 7];
const field = { minHeight: 48, padding: "0 12px", borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", fontSize: 15, width: "100%", boxSizing: "border-box" } as const;

async function copyText(t: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(t); return true; } catch { return false; }
}

function Invite({ s, onSeason }: { s: Season; onSeason: (s: Season) => void }) {
  // The server only returns the code when it is created, so it lives in this component and nowhere else.
  const [token, setToken] = useState<string | null>(null);
  const [expires, setExpires] = useState<string | null>(s.invite_expires_at);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const rotate = async () => {
    setBusy(true); setMsg(null); setCopied(null);
    try { const n = await squadExtraApi.rotateInvite(s.id); setToken(n.invite_token); setExpires(n.invite_expires_at); onSeason(n); }
    catch (e) { setMsg(errText(e)); } finally { setBusy(false); }
  };
  const copy = async (what: string, text: string) => setCopied((await copyText(text)) ? `${what} copied` : "Copy is not available here. Select the text and copy it.");
  return (
    <div className="card" style={{ padding: 12, display: "grid", gap: 10 }}>
      <div className="lbl">Invite code</div>
      {token ? (
        <>
          <div className="num" style={{ fontSize: 15, wordBreak: "break-all", userSelect: "all" }} aria-label="Invite code">{token}</div>
          {expires && <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Valid until {when(expires)}</div>}
          <div className="row" style={{ gap: 8 }}>
            <Btn kind="s" grow label="Copy invite code" onClick={() => void copy("Code", token)}>Copy code</Btn>
          </div>
          {copied && <div role="status" style={{ fontSize: 13, color: "var(--muted)" }}>{copied}</div>}
        </>
      ) : (
        <div style={{ fontSize: 13, color: "var(--muted)" }}>{expires ? `A code is active until ${when(expires)}. ` : ""}For safety the server shows a code only when you create it. Create a new one to share it; the old code stops working.</div>
      )}
      {msg && <ErrorBox message={msg} />}
      <Btn kind={token ? "g" : "p"} label="Create a new invite code" disabled={busy} onClick={() => void rotate()}>{busy ? "Working…" : token ? "Replace this code" : "Create invite code"}</Btn>
    </div>
  );
}

const SegmentedNumbers = ({ label, items, value, set }: { label: string; items: number[]; value: number; set: (n: number) => void }) => (
  <div style={{ display: "grid", gap: 6 }}>
    <div className="lbl">{label}</div>
    <div className="row" role="radiogroup" aria-label={label} style={{ gap: 4 }}>
      {items.map((v) => <button key={v} type="button" role="radio" aria-checked={v === value} onClick={() => set(v)} className="chip" style={{ flex: 1, minHeight: 48, cursor: "pointer", background: v === value ? "var(--pitch)" : undefined, color: v === value ? "var(--on-pitch)" : undefined }}>{v}</button>)}
    </div>
  </div>
);

function Edit({ s, onSeason }: { s: Season; onSeason: (s: Season) => void }) {
  const [name, setName] = useState(s.league_name);
  const [cap, setCap] = useState(s.capacity);
  const [fr, setFr] = useState(s.frequency);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const dirty = name.trim() !== s.league_name || cap !== s.capacity || fr !== s.frequency;
  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const b: { name?: string; capacity?: number; frequency?: number } = {};
      if (name.trim() !== s.league_name) b.name = name.trim();
      if (cap !== s.capacity) b.capacity = cap;
      if (fr !== s.frequency) b.frequency = fr;
      onSeason(await squadExtraApi.editSeason(s.id, b));
    } catch (e) { setMsg(errText(e)); } finally { setBusy(false); }
  };
  return (
    <div className="card" style={{ padding: 12, display: "grid", gap: 12 }}>
      <div className="lbl">Edit league</div>
      <div style={{ fontSize: 13, color: "var(--muted)" }}>You can change the format only while you are the only club in a recruiting league.</div>
      <label className="lbl" htmlFor="edit-name">League name</label>
      <input id="edit-name" value={name} maxLength={40} autoComplete="off" aria-invalid={!!checkName(name, 2, 40)} onChange={(e) => setName(e.target.value)} style={field} />
      <FieldNote id="edit-name-note" problem={checkName(name, 2, 40)} />
      <SegmentedNumbers label="Clubs" items={CAPS} value={cap} set={setCap} />
      <SegmentedNumbers label="Matchdays per week" items={FREQS} value={fr} set={setFr} />
      {msg && <ErrorBox message={msg} />}
      <Btn label="Save changes" disabled={busy || !dirty || name.trim().length < 2 || !!checkName(name, 2, 40)} onClick={() => void save()}>{busy ? "Saving…" : "Save changes"}</Btn>
    </div>
  );
}

export function ServerClubs() {
  const season = useSeason();
  const me = useMyClubId();
  const s = season.data;
  const members = useApiQuery(qk.members(s?.id), () => (s ? leagueApi.members(s.id) : Promise.resolve([])));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [joinBusy, setJoinBusy] = useState(false);
  const [joinMsg, setJoinMsg] = useState<string | null>(null);
  const apply = (n: Season) => { season.setData(n); void members.reload(); void reloadClub(); };
  const leave = async () => {
    if (!s) return;
    setBusy(true); setMsg(null);
    try { await api.leaveSeason(s.id); navigate("leagues"); } catch (e) { setMsg(errText(e)); } finally { setBusy(false); }
  };
  const join = async () => {
    setJoinBusy(true); setJoinMsg(null);
    try { const n = await leagueApi.joinInvite(cleanInvite(code)); navigate(`s24?s=${n.id}`); } catch (e) { setJoinMsg(errText(e)); } finally { setJoinBusy(false); }
  };
  const err = season.error ?? members.error;
  const recruiting = s?.status === "recruiting";
  return (
    <Phone active="Leagues" title="Clubs in league" sub={s?.league_name}>
      <BackLink label="Back to season" onClick={() => navigate(s ? `s25?s=${s.id}` : "leagues")} />
      {(season.loading || members.loading) && !members.data && <Loading what="clubs" />}
      {err && <ErrorBox message={err} onRetry={() => { season.reload(); members.reload(); }} />}
      {s && (
        <>
          <div className="card" style={{ padding: "6px 14px" }}>
            <KV k="Clubs" v={`${s.member_count} of ${s.capacity}`} />
            {recruiting && <KV k="Seats left" v={s.seats_left} />}
            {recruiting && <KV k="Joining closes" v={when(s.recruiting_deadline)} />}
            <KV k="Match start" v={`${slotText(s.start_minute)} ${s.timezone}`} />
          </div>
          {members.data?.map((m, i) => (
            <div key={m.club_id} className="raise" style={{ padding: "10px 12px", display: "flex", alignItems: "center", gap: 10, minHeight: 48 }}>
              <Crest n={m.name} size={32} tone={i + 1} />
              <div style={{ flex: 1, minWidth: 0 }}><b>{m.name}</b><div style={{ fontSize: 12, color: "var(--muted)" }}>{m.city}</div></div>
              {m.is_host && <span className="chip" style={{ height: 22, fontSize: 12 }}>Host club</span>}
              {m.is_commissioner && !m.is_host && <span className="chip" style={{ height: 22, fontSize: 12 }}>Commissioner</span>}
              {m.club_id === me && <span className="chip" style={{ height: 22, fontSize: 12 }}>You</span>}
            </div>
          ))}
          {members.data && members.data.length === 0 && <Empty title="No clubs" text="No clubs are in this league." />}
          {recruiting && s.i_am_commissioner && <Invite s={s} onSeason={apply} />}
          {recruiting && s.i_am_commissioner && s.member_count <= 1 && <Edit s={s} onSeason={apply} />}
          {recruiting && !s.i_am_commissioner && s.i_am_member && <div style={{ fontSize: 13, color: "var(--muted)" }}>Only the commissioner, {s.commissioner_name}, can create invite codes.</div>}
          {!recruiting && <div style={{ fontSize: 13, color: "var(--muted)" }}>{s.status === "cancelled" ? "This season is cancelled." : "Invites are closed because the season has started."}</div>}
          {msg && <ErrorBox message={msg} />}
          {recruiting && s.i_am_member && <Btn kind="g" label={busy ? "Leaving…" : `Leave this league: ${s.league_name}`} disabled={busy} onClick={() => void leave()}>{busy ? "Leaving…" : "Leave this league"}</Btn>}
        </>
      )}
      <div className="card" style={{ padding: 12, display: "grid", gap: 8 }}>
        <label className="lbl" htmlFor="join-code">Have an invite code for another league?</label>
        <div className="row" style={{ gap: 8 }}>
          <input id="join-code" value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="Paste the code" style={{ ...field, flex: 1, minWidth: 0 }} />
          <Btn label="Join with code" disabled={!cleanInvite(code) || !!checkInvite(code) || joinBusy} onClick={() => void join()}>{joinBusy ? "Joining…" : "Join"}</Btn>
        </div>
        <FieldNote id="join-note" problem={checkInvite(code)} hint="Paste the code or link your commissioner sent you." />
        {joinMsg && <ErrorBox message={joinMsg} />}
      </div>
    </Phone>
  );
}
