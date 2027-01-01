import type { GuestNotice } from "../../api/client";
import { GuestCard } from "./GuestCard";

const day = (iso: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
};

/** Guest inactivity release (guest-release-v1). "warning": a guest came back after a long absence; the club will
 * go back to the pool on the date shown unless they keep visiting or add an email (the GuestCard below).
 * "released": the club was released while they were away; they can start a new one. Cobalt, never coral
 * (coral is for live state only) and never amber (Coins only). */
export function GuestReleaseNotice({ notice }: { notice: GuestNotice | null | undefined }) {
  if (!notice) return null;
  if (notice.state === "warning") {
    const when = day(notice.release_at);
    const text = when ? `Your guest club will be released on ${when} unless you sign in or link an account.` : notice.message;
    return (
      <>
        <section className="raise" role="status" aria-label={`Guest club warning. ${text}`} style={{ padding: 12, display: "flex", gap: 10 }}>
          <span aria-hidden style={{ width: 4, alignSelf: "stretch", borderRadius: 2, background: "#3D63F5" }} />
          <span style={{ display: "grid", gap: 4 }}>
            <span className="lbl" style={{ color: "#8FB0FF" }}>Guest club</span>
            <span style={{ fontSize: 14, fontWeight: 700, color: "var(--text)" }}>{text}</span>
            <span style={{ fontSize: 12, color: "var(--muted)" }}>Each visit restarts the 30 days. Add an email below to keep the club for good.</span>
          </span>
        </section>
        <GuestCard />
      </>
    );
  }
  const when = day(notice.released_at);
  const text = when
    ? `Your guest club ${notice.club_name} was released on ${when} after 30 days without a visit. Its players went back to the pool. You can start a new club.`
    : notice.message;
  return (
    <section className="raise" role="status" aria-label={`Guest club released. ${text}`} style={{ padding: 12, display: "flex", gap: 10 }}>
      <span aria-hidden style={{ width: 4, alignSelf: "stretch", borderRadius: 2, background: "#3D63F5" }} />
      <span style={{ display: "grid", gap: 4 }}>
        <span className="lbl" style={{ color: "#8FB0FF" }}>Guest club released</span>
        <span style={{ fontSize: 14, color: "var(--text)" }}>{text}</span>
      </span>
    </section>
  );
}
