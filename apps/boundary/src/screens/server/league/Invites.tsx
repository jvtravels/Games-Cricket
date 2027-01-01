import { useEffect, useState } from "react";
import { invitesApi, type LeagueInvite } from "../../../api/invites";
import { friendsApi, type FriendClub } from "../../../api/friends";
import { Btn, errText } from "./shared";

const load = <T,>(p: Promise<T>) => p.then((v) => v, () => null);

/** Invitations friends sent to this club. Hidden when there are none or friends are switched off. */
export function InvitesCard({ onJoined }: { onJoined?: () => void }) {
  const [items, setItems] = useState<LeagueInvite[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => { let on = true; void load(invitesApi.mine()).then((r) => { if (on) setItems(r?.items ?? []); }); return () => { on = false; }; }, []);
  if (!items || items.length === 0) return null;

  const act = async (i: LeagueInvite, yes: boolean) => {
    setBusy(i.id); setMsg("");
    try {
      if (yes) await invitesApi.accept(i.id); else await invitesApi.decline(i.id);
      setItems((xs) => (xs ?? []).filter((x) => x.id !== i.id));
      if (yes) onJoined?.();
    } catch (e) { setMsg(errText(e)); }
    setBusy(null);
  };
  return (
    <section className="raise" aria-label="League invitations" style={{ padding: 12, display: "grid", gap: 10 }}>
      <div className="lbl">League invitations</div>
      {items.map((i) => (
        <div key={i.id} style={{ display: "grid", gap: 8, borderTop: "1.5px dashed var(--seam-soft)", paddingTop: 10 }}>
          <div>
            <div className="serif" style={{ fontSize: 18, fontWeight: 800 }}>{i.league_name}</div>
            <div className="num" style={{ fontSize: 13, color: "var(--muted)" }}>From {i.from_name}. {i.members} of {i.capacity} clubs, {i.seats_left} seat{i.seats_left === 1 ? "" : "s"} left{i.private ? ", invite only" : ""}.</div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <Btn grow label={`Join ${i.league_name}`} disabled={busy === i.id || i.seats_left === 0} onClick={() => act(i, true)}>{busy === i.id ? "Working…" : "Join league"}</Btn>
            <Btn kind="g" grow label={`Decline invitation to ${i.league_name}`} disabled={busy === i.id} onClick={() => act(i, false)}>Decline</Btn>
          </div>
        </div>
      ))}
      {msg && <div role="alert" style={{ color: "var(--err)", fontSize: 13, fontWeight: 600 }}>{msg}</div>}
    </section>
  );
}

/** Lets a member of a recruiting season invite a friend directly. Hidden without friends. */
export function InviteFriends({ seasonId, joined }: { seasonId: string; joined: string[] }) {
  const [friends, setFriends] = useState<FriendClub[] | null>(null);
  const [sent, setSent] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { let on = true; void load(friendsApi.list()).then((r) => { if (on) setFriends(r?.friends ?? []); }); return () => { on = false; }; }, []);
  const open = (friends ?? []).filter((f) => !joined.includes(f.name));
  if (open.length === 0) return null;

  const send = async (f: FriendClub) => {
    setBusy(f.club_id);
    try { await invitesApi.send(seasonId, f.club_id); setSent((s) => ({ ...s, [f.club_id]: "Invited" })); }
    catch (e) { setSent((s) => ({ ...s, [f.club_id]: errText(e) })); }
    setBusy(null);
  };
  return (
    <div role="group" aria-label="Invite friends" style={{ display: "grid", gap: 6 }}>
      <div className="lbl">Invite friends</div>
      {open.map((f) => (
        <div key={f.club_id} className="row" style={{ gap: 8, minHeight: 44 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{f.name}</div>
            {sent[f.club_id] && <div role="status" style={{ fontSize: 12, color: sent[f.club_id] === "Invited" ? "#8FB0FF" : "var(--err)" }}>{sent[f.club_id]}</div>}
          </div>
          <Btn kind="s" label={`Invite ${f.name}`} disabled={busy === f.club_id || sent[f.club_id] === "Invited"} onClick={() => send(f)}>{sent[f.club_id] === "Invited" ? "Sent" : "Invite"}</Btn>
        </div>
      ))}
    </div>
  );
}
