import { useEffect, useState } from "react";
import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { usePrefs } from "../../../prefs";
import { accountApi, type DeleteOut, type PrivacyState } from "../../../api/account";
import { LEGAL_VERSION } from "../../../legal/content";
import { signOutAndForget } from "../../../api/server";
import { BackBtn, State, errMsg } from "../market/shared";
import { Btn } from "../../match/common";
import { Row, Switch } from "../../extra/parts";
import { RegionCard } from "./Region";

const day = (iso: string) => { const t = Date.parse(iso); return Number.isNaN(t) ? iso : new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }); };

function download(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const link = { color: "var(--pitch-t)", fontWeight: 700 } as const;

/** consent-v1: what the player agreed to, the one-time 18+ confirmation and the personalised ads choice. */
function PrivacyAndAds() {
  const [st, setSt] = useState<PrivacyState | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [askAdult, setAskAdult] = useState(false);
  useEffect(() => { let on = true; accountApi.privacy().then((s) => { if (on) setSt(s); }).catch((e) => { if (on) setErr(errMsg(e)); }); return () => { on = false; }; }, []);
  const run = async (f: () => Promise<PrivacyState>) => {
    setBusy(true); setErr(null);
    try { setSt(await f()); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); setAskAdult(false); }
  };
  return (
    <>
      <div className="lbl">Privacy and ads</div>
      <div className="row" style={{ gap: 16, flexWrap: "wrap", fontSize: 14 }} role="navigation" aria-label="Legal pages">
        <a href="/privacy" style={link}>Privacy Notice</a>
        <a href="/terms" style={link}>Terms of Play</a>
        <a href="/cookies" style={link}>Cookies and ads</a>
      </div>
      {!st && !err && <div style={{ fontSize: 13, color: "var(--muted)" }}>Loading your choices…</div>}
      {st && (<>
        <div className="card" style={{ padding: 12, display: "grid", gap: 6, fontSize: 13 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>Terms of Play and Privacy Notice</div>
          {st.legal_accepted
            ? <div style={{ color: "var(--muted)" }}>You accepted the current version{st.accepted_at ? ` on ${day(st.accepted_at)}` : ""}.</div>
            : (<>
              <div style={{ color: "var(--muted)" }}>{st.accepted_version ? "They have changed since you last accepted them." : "You have not accepted them yet."} Please read them, then accept.</div>
              <Btn kind="s" label="Accept Terms of Play and Privacy Notice" disabled={busy} onClick={() => void run(() => accountApi.acceptLegal(LEGAL_VERSION))}>{busy ? "Saving…" : "I accept"}</Btn>
            </>)}
        </div>
        <div className="card" style={{ padding: 12, display: "grid", gap: 6, fontSize: 13 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>Age 18 or older</div>
          {st.adult_confirmed
            ? <div style={{ color: "var(--muted)" }}>You confirmed you are 18 or older{st.adult_confirmed_at ? ` on ${day(st.adult_confirmed_at)}` : ""}. To correct this, contact Support.</div>
            : (<>
              <div style={{ color: "var(--muted)" }}>Until you confirm, we treat you as under 18: no personalised ads and no bonus videos for rewards. Only confirm if it is true; you cannot undo it yourself.</div>
              {askAdult ? (
                <div className="row" style={{ gap: 8 }}>
                  <Btn kind="s" grow label="Cancel" onClick={() => setAskAdult(false)}>Cancel</Btn>
                  <Btn grow label="Yes, I am 18 or older" disabled={busy} onClick={() => void run(accountApi.confirmAdult)}>{busy ? "Saving…" : "Yes, I am 18 or older"}</Btn>
                </div>
              ) : <Btn kind="s" label="I am 18 or older" disabled={busy} onClick={() => setAskAdult(true)}>I am 18 or older</Btn>}
            </>)}
        </div>
        {st.adult_confirmed
          ? <Switch label="Personalised ads" on={st.personalized_ads} set={(v) => { if (!busy) void run(() => accountApi.setPersonalizedAds(v)); }} hint="Off: ads are not based on your interests. Bonus videos are off while Boundary is in development" />
          : <div style={{ fontSize: 12, color: "var(--muted)" }}>Personalised ads: off. Only players who confirm they are 18 or older can turn them on.</div>}
      </>)}
      {err && <State tone="err" icon="lock" label="Not done" title={err} />}
    </>
  );
}

export function ServerSettings() {
  const p = usePrefs();
  const [busy, setBusy] = useState<"" | "export" | "delete" | "out">("");
  const [exported, setExported] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [deleted, setDeleted] = useState<DeleteOut | null>(null);

  const exportMine = async () => {
    setBusy("export"); setErr(null); setExported(false);
    try { download("boundary-my-data.json", await accountApi.exportData()); setExported(true); }
    catch (e) { setErr(errMsg(e)); } finally { setBusy(""); }
  };
  const del = async () => {
    setBusy("delete"); setErr(null);
    try { setDeleted(await accountApi.deleteAccount()); setStep(0); }
    catch (e) { setErr(errMsg(e)); setStep(0); } finally { setBusy(""); }
  };
  const out = async () => { setBusy("out"); try { await signOutAndForget(); } finally { setBusy(""); navigate("s01"); } };

  return (
    <Phone active="Club" title="Settings" sub="Country and money are saved to your account; the rest stays on this device">
      <BackBtn label="club" onClick={() => navigate("club")} />
      <Switch label="Sound" on={p.sound} set={(v) => p.set("sound", v)} hint="Match and auction sounds" />
      <Switch label="Reduce motion" on={p.reduceMotion} set={(v) => p.set("reduceMotion", v)} hint="Turns off animations" />
      <Switch label="Larger text" on={p.largeText} set={(v) => p.set("largeText", v)} hint="Scales the whole app on the web. Phones also follow system text size" />
      <div className="card" style={{ padding: 12, fontSize: 13, color: "var(--muted)" }}>Text size follows your device setting.</div>

      <div className="lbl">Country and money</div>
      <RegionCard />

      <PrivacyAndAds />

      <div className="lbl">Help and data</div>
      <Row onClick={() => navigate("s48")} label="Open support"><span>Support and reports</span><span style={{ color: "var(--pitch-t)" }}>›</span></Row>
      <Btn kind="s" label="Export my data" disabled={busy !== ""} onClick={() => void exportMine()}>{busy === "export" ? "Preparing export…" : "Export my data"}</Btn>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>Downloads a JSON file of what we hold about you: account, club, players, wallet history, bids, listings, trades, leagues, your consent record and bonus video history. Exports are limited to 3 an hour.</div>
      {exported && <State tone="ok" icon="user" label="Done" title="Export downloaded">Check your downloads for boundary-my-data.json.</State>}
      {err && <State tone="err" icon="lock" label="Not done" title={err} />}

      <div className="lbl">Account</div>
      <Btn kind="s" label="Sign out" disabled={busy !== ""} onClick={() => void out()}>Sign out</Btn>

      {deleted ? (
        <State tone="warn" icon="lock" label="Deletion requested" title="Your account is scheduled for deletion">
          Your account is now deactivated. To undo it, sign in again before {day(deleted.purge_at)} and tap Keep my account. Personal details are anonymised after that date. Match results, auctions and ledger entries are kept, detached from you, because other clubs&apos; records depend on them.
          <div style={{ marginTop: 8 }}><Btn kind="s" label="Sign out" onClick={() => void out()}>Sign out</Btn></div>
        </State>
      ) : step === 0 ? (
        <Btn kind="s" label="Delete account" disabled={busy !== ""} onClick={() => setStep(1)}>Delete account</Btn>
      ) : (
        <div className="card" style={{ padding: 12, display: "grid", gap: 8, borderColor: "var(--err)" }} role="alertdialog" aria-label="Delete account">
          <div style={{ fontWeight: 700 }}>{step === 1 ? "Delete your account?" : "Last check"}</div>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>
            {step === 1
              ? "Your account is deactivated at once and its tokens stop working. Personal details are anonymised after a 14 day grace period. Competitive history (results, auctions, ledger) is kept without your identity. You must first finish or cancel open listings, bids, trades, a live match, or a league you run."
              : "This deactivates your account now. To undo it, sign in again within 14 days and tap Keep my account. After that it cannot be restored. Continue?"}
          </div>
          <div className="row" style={{ gap: 8 }}>
            <Btn kind="s" grow label="Keep account" onClick={() => setStep(0)}>Keep account</Btn>
            {step === 1
              ? <Btn grow label="Continue to delete" onClick={() => setStep(2)}>Continue</Btn>
              : <Btn grow label="Delete my account now" disabled={busy !== ""} onClick={() => void del()}>{busy === "delete" ? "Deleting…" : "Delete my account"}</Btn>}
          </div>
        </div>
      )}
    </Phone>
  );
}
