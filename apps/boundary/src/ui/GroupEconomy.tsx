import type { CSSProperties, ReactNode } from "react";
import { Bp, Phone, Logo, Cr, Coins, Meter } from "./kit";
import { Ico, BallFlat } from "./art";
import { Coin3, Credit3 } from "./art3d";

/* Group: Economy, promotions and staff. S43 S44 S45 S46 (phone) and S49 S50 (staff desktop). */

const Back = ({ label }: { label: string }) => (
  <div className="row" style={{ gap: 4, minHeight: 28 }}>
    <span aria-label={`Back to ${label}`} role="button" style={{ display: "inline-grid", placeItems: "center", width: 28, height: 28, color: "var(--pitch-t)", fontSize: 22, fontWeight: 700 }}>‹</span>
    <span style={{ fontSize: 13, color: "var(--pitch-t)", fontWeight: 700 }}>{label}</span>
  </div>
);

/* Off-state button: dashed outline, muted text, no cobalt fill, so it can never read as enabled. */
const Off = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <span className="btn" aria-disabled="true" role="button" style={{ border: "1.5px dashed var(--line)", color: "var(--muted)", background: "transparent", cursor: "not-allowed", minHeight: 44, ...style }}>{children}</span>
);

const Gate = ({ title, body }: { title: string; body: string }) => (
  <div className="card" style={{ padding: 12, borderStyle: "dashed", display: "flex", gap: 12 }}>
    <span style={{ color: "var(--pitch-t)", flex: "none", paddingTop: 2 }}><Ico n="lock" size={22} /></span>
    <div>
      <div style={{ fontWeight: 700, fontSize: 14 }}>{title}</div>
      <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>{body}</div>
    </div>
  </div>
);

/* ------------------------------------------------------------------ S43 */
export function S43Buy() {
  const skus: [string, string][] = [
    ["Credit pack small", "100 CR"],
    ["Credit pack medium", "300 CR"],
    ["Credit pack large", "700 CR"],
  ];
  const future: [string, string][] = [
    ["Pending", "Waits for server verification."],
    ["Cancelled", "No charge, nothing granted."],
    ["Refunded", "The grant is reversed in the ledger."],
    ["Restored", "Re-verified and granted once."],
  ];
  return (
    <Phone active="Club" title="Buy credits" sub="Wallet">
      <Back label="Wallet" />
      <div role="alert" className="card" style={{ padding: "10px 12px", display: "flex", gap: 10, alignItems: "center", borderColor: "var(--pitch)", background: "var(--field)" }}>
        <span style={{ color: "var(--pitch-t)", flex: "none" }}><Ico n="lock" size={22} /></span>
        <div>
          <div style={{ fontWeight: 800, fontSize: 15 }}>Not available. Credit purchases are off.</div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>Nothing on this screen can be bought.</div>
        </div>
      </div>
      <div className="card" style={{ padding: "2px 12px", borderStyle: "dashed" }}>
        {skus.map(([n, c], i) => (
          <div key={n} className="row" style={{ gap: 12, minHeight: 48, borderTop: i ? "1px dashed var(--line)" : 0, opacity: 0.5 }}>
            <Credit3 size={30} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{n}</div>
              <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{c}, no price listed</div>
            </div>
            <span className="chip gate">Off</span>
          </div>
        ))}
      </div>
      <div className="card" style={{ padding: 12, display: "flex", gap: 10 }}>
        <span style={{ color: "var(--pitch-t)", flex: "none" }}><Ico n="shield" size={20} /></span>
        <div style={{ fontSize: 12, color: "var(--muted)" }}>CR can never be bought for competitive advantage. CR gives no player, training or auction edge, and it never converts to or from Coins.</div>
      </div>
      <div>
        <div className="lbl" style={{ marginBottom: 4 }}>If purchases ever open, these states would appear</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {future.map(([s, d]) => (
            <div key={s} className="card" style={{ padding: "8px 10px", borderStyle: "dashed" }}>
              <div style={{ fontWeight: 700, fontSize: 12, color: "var(--muted)" }}>{s}</div>
              <div style={{ fontSize: 11, color: "var(--muted)" }}>{d}</div>
            </div>
          ))}
        </div>
      </div>
      <div style={{ flex: 1 }} />
      <Off>Checkout unavailable</Off>
    </Phone>
  );
}

/* ------------------------------------------------------------------ S44 */
export function S44Earn() {
  const rates: [string, number][] = [["Win", 30], ["Tie", 20], ["Loss", 15]];
  const claims: [string, string, string][] = [
    ["Win vs Northgate Rovers", "Today, reward 1 of 2", "+30"],
    ["Tie vs Eastbank Kings", "Monday, rewarded", "+20"],
    ["Loss vs Dunmore Swifts", "Last Thursday, rewarded", "+15"],
  ];
  return (
    <Phone active="Club" title="Earn Coins" sub="Wallet">
      <Back label="Wallet" />
      <div className="card" style={{ padding: 12 }}>
        <div className="row" style={{ gap: 12 }}>
          <Coin3 size={44} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>Coins from rewarded matches</div>
            
          </div>
          <Coins v="250" />
        </div>
        <div className="div" style={{ margin: "10px 0" }} />
        <div className="row" style={{ justifyContent: "space-around" }}>
          {rates.map(([l, c]) => (
            <div key={l} style={{ textAlign: "center" }}>
              <div className="serif num" style={{ fontSize: 26, fontWeight: 800, color: "var(--bail)" }}>{c}</div>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>{l}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="card" style={{ padding: 12, display: "grid", gap: 10 }}>
        <div className="lbl">Reward limits, set by versioned policy</div>
        {([["First 2 rewarded matches per rolling 24 hours", 1, 2, "1 of 2"], ["Up to 10 per rolling 7 days", 4, 10, "4 of 10"]] as [string, number, number, string][]).map(([l, v, m, t]) => (
          <div key={l}>
            <div className="row num" style={{ justifyContent: "space-between", fontSize: 12, marginBottom: 5, gap: 8 }}><span style={{ fontWeight: 700 }}>{l}</span><span style={{ color: "var(--muted)", flex: "none" }}>{t}</span></div>
            <Meter v={v} max={m} color="var(--bail)" />
          </div>
        ))}
      </div>
      <div className="card" style={{ padding: "2px 12px" }}>
        <div className="row" style={{ justifyContent: "space-between", padding: "8px 0 4px" }}>
          <span className="lbl">Recent rewards</span>
          <span className="row" style={{ gap: 4, fontSize: 11, color: "var(--muted)" }}><Ico n="shield" size={14} />Server verified</span>
        </div>
        {claims.map(([a, b, c]) => (
          <div key={a} className="row" style={{ gap: 12, minHeight: 42, borderTop: "1px solid var(--line)" }}>
            <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 13 }}>{a}</div><div style={{ fontSize: 11, color: "var(--muted)" }}>{b}</div></div>
            <span className="num" style={{ color: "var(--bail)", fontWeight: 800 }}>{c}</span>
          </div>
        ))}
      </div>
      <div className="card" style={{ padding: 8, display: "flex", gap: 12, alignItems: "center", borderStyle: "dashed" }}>
        <span style={{ color: "var(--muted)" }}><Ico n="clock" size={20} /></span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 13 }}>Optional ad reward</div>
          <div style={{ fontSize: 11, color: "var(--muted)" }}>Off by default, unavailable now. Never shown in live decisions.</div>
        </div>
        <span className="chip gate">Unavailable</span>
      </div>
    </Phone>
  );
}

/* ------------------------------------------------------------------ S45 */
export function S45Promotions() {
  return (
    <Phone active="Club" title="Offers" sub="Sponsor placements">
      <Back label="Club" />
      <div role="status" className="card" style={{ padding: "10px 12px", display: "flex", gap: 10, alignItems: "center", borderColor: "var(--pitch)", background: "var(--field)" }}>
        <span style={{ color: "var(--pitch-t)", flex: "none" }}><Ico n="lock" size={22} /></span>
        <div>
          <div style={{ fontWeight: 800, fontSize: 15 }}>Offers are off</div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>The sponsor flag is disabled. Below is a preview of an approved listing, not an active offer.</div>
        </div>
      </div>
      <div className="card" style={{ padding: 14, display: "grid", gap: 10, opacity: 0.8, borderStyle: "dashed" }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="chip warn">Sponsored</span>
          <span className="chip gate">Preview only</span>
        </div>
        <div className="row" style={{ gap: 14 }}>
          <div style={{ width: 72, height: 72, borderRadius: 6, background: "var(--pitch-d)", display: "grid", placeItems: "center", flex: "none" }}><BallFlat size={44} /></div>
          <div>
            <div className="serif" style={{ fontSize: 21, fontWeight: 800 }}>Tidewater Cafe voucher</div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>One free flat white for managers 18 and over. Paid for by Tidewater Cafe Ltd.</div>
          </div>
        </div>
        <div className="div" />
        <div className="row num" style={{ justifyContent: "space-between", fontSize: 12 }}>
          <span>Approved 14 Dec, ref PR-2291</span>
          <span style={{ color: "var(--muted)" }}>Ends 31 Jan</span>
        </div>
        <div style={{ fontSize: 12, color: "var(--muted)" }}>Costs no CR or Coins. Not needed to enter any league.</div>
      </div>
      <div className="card" style={{ padding: 12 }}>
        <div className="row" style={{ gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>Show sponsor offers</div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>Off. Needs age 18 and over and your consent. Change it any time.</div>
          </div>
          <span role="switch" aria-checked="false" aria-label="Show sponsor offers" style={{ width: 48, height: 28, borderRadius: 28, background: "var(--field)", border: "1px solid var(--line)", position: "relative", flex: "none" }}><span style={{ position: "absolute", left: 3, top: 3, width: 20, height: 20, borderRadius: 20, background: "var(--muted)" }} /></span>
        </div>
      </div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>Sponsors never get your tactics, squad, balances or exact location. Offers give no match or auction advantage and never appear during live decisions.</div>
      <div style={{ flex: 1 }} />
      <span className="btn s" role="button" aria-label="Report this offer as inappropriate" style={{ gap: 8, minHeight: 44 }}><Ico n="bell" size={18} />Report inappropriate</span>
      <Off>Review terms unavailable</Off>
    </Phone>
  );
}

/* ------------------------------------------------------------------ S46 */
export function S46Claim() {
  const states: [string, string, boolean][] = [
    ["Off", "Sponsor flag is off, shown now", true],
    ["Expired", "Ended 31 Jan", false],
    ["Out of stock", "All 500 vouchers claimed", false],
    ["Already claimed", "One per account, claimed 9 Jan", false],
  ];
  return (
    <Phone active="" noTabs title="Claim voucher" sub="Tidewater Cafe, sponsored">
      <Back label="Offers" />
      <div className="card" style={{ padding: 14, display: "grid", gap: 10 }}>
        <div className="row" style={{ justifyContent: "space-between" }}><span className="chip warn">Sponsored</span><span className="chip gate">Claim is off</span></div>
        <div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>One free flat white</div>
        <div className="div" />
        <div style={{ display: "grid", gap: 6, fontSize: 13 }}>
          {[["Terms", "Approved version 2, 14 Dec"], ["Who", "Age 18 and over, opted in"], ["Where", "Tidewater Cafe, any branch"], ["Limit", "One per account"], ["Valid", "To 31 Jan, 23:59"]].map(([k, v]) => (
            <div key={k} className="row" style={{ justifyContent: "space-between", gap: 12 }}><span style={{ color: "var(--muted)" }}>{k}</span><span className="num" style={{ textAlign: "right" }}>{v}</span></div>
          ))}
        </div>
      </div>
      <div>
        <div className="lbl" style={{ marginBottom: 4 }}>States you can see here</div>
        <div className="card" style={{ padding: "0 12px" }}>
          {states.map(([s, d, on], i) => (
            <div key={s} className="row" style={{ gap: 12, minHeight: 40, borderTop: i ? "1px solid var(--line)" : 0 }}>
              <span className={on ? "chip warn" : "chip gate"} style={{ width: 120, justifyContent: "center" }}>{s}</span>
              <span style={{ fontSize: 12, color: "var(--muted)", flex: 1 }}>{d}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="card" style={{ padding: 12, display: "flex", gap: 12 }}>
        <span style={{ color: "var(--pitch-t)", flex: "none" }}><Ico n="shield" size={22} /></span>
        <div style={{ fontSize: 12, color: "var(--muted)" }}>Independent of the game. It costs no CR or Coins, needs no purchase, is never required to enter a league, and gives no competitive advantage.</div>
      </div>
      <div style={{ flex: 1 }} />
      <span className="btn s" role="button" aria-label="Report this offer as inappropriate" style={{ gap: 8, minHeight: 44 }}><Ico n="bell" size={18} />Report inappropriate</span>
      <Off>Claim unavailable</Off>
    </Phone>
  );
}

/* ------------------------------------------------------------------ staff shell */
function StaffBar({ role, page }: { role: string; page: string }) {
  return (
    <header className="row" style={{ height: 56, padding: "0 24px", background: "var(--card)", borderBottom: "1px solid var(--line)", gap: 16 }}>
      <Logo />
      <span className="chip gate" style={{ borderColor: "var(--pitch-t)", color: "var(--pitch-t)" }}>Staff only</span>
      <span className="serif" style={{ fontSize: 18, fontWeight: 800 }}>{page}</span>
      <div style={{ flex: 1 }} />
      <span className="chip"><Ico n="lock" size={14} />MFA verified 08:12</span>
      <span className="chip">Role {role}</span>
      <span style={{ fontSize: 12, color: "var(--muted)" }}>A. Okoye</span>
    </header>
  );
}

type Bar = { x: string; v: number };
function BarChart({ data, max, ticks, guard, guardLabel, failAbove, fmt, title, unit }: {
  data: Bar[]; max: number; ticks: number[]; guard: number; guardLabel: string; failAbove?: boolean; fmt: (n: number) => string; title: string; unit: string;
}) {
  const W = 380, H = 270, L = 40, R = 10, T = 22, B = 44;
  const pw = W - L - R, ph = H - T - B;
  const y = (v: number) => T + (1 - v / max) * ph;
  const bw = 36, step = pw / data.length;
  const gy = y(guard);
  return (
    <div className="card" style={{ padding: 14, minWidth: 0 }}>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 6, gap: 8 }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>{title}</div>
        <span className="chip gate" style={{ flex: "none" }}>Example data</span>
      </div>
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}. ${data.map((d) => `fee ${d.x}: ${fmt(d.v)}`).join(", ")}. ${guardLabel}.`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--line)" />
            <text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="12" fill="var(--muted)" className="num">{t}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = L + step * i + step / 2;
          const bad = failAbove ? d.v > guard : false;
          return (
            <g key={d.x}>
              <rect x={cx - bw / 2} y={y(d.v)} width={bw} height={Math.max(2, y(0) - y(d.v))} rx="2" fill={bad ? "var(--muted)" : "var(--pitch)"} />
              <text x={cx} y={y(d.v) - 6} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--ink)" className="num">{fmt(d.v)}</text>
              <text x={cx} y={H - 24} textAnchor="middle" fontSize="12" fill="var(--muted)" className="num">{d.x}</text>
            </g>
          );
        })}
        <line x1={L} x2={W - R} y1={gy} y2={gy} stroke="var(--pitch-t)" strokeWidth="1.5" strokeDasharray="5 4" />
        <text x={L + pw / 2} y={H - 6} textAnchor="middle" fontSize="12" fill="var(--muted)">{unit}</text>
      </svg>
      <div className="row" style={{ gap: 8, fontSize: 12, color: "var(--pitch-t)", fontWeight: 700 }}><svg width="24" height="6" aria-hidden><line x1="0" x2="24" y1="3" y2="3" stroke="var(--pitch-t)" strokeWidth="1.5" strokeDasharray="5 4" /></svg>{guardLabel}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ S49 */
export function S49EconomyLab() {
  const fees = ["0", "5", "10", "15", "20"];
  const share = [0.0, 0.1, 3.3, 16.6, 43.2];
  const med = [606, 484, 291, 113, 46];
  const checks: [string, boolean][] = [
    ["Value is a versioned, configurable policy", true],
    ["Simulation report attached to the flag change", true],
    ["Guardrail results reviewed", false],
    ["Founder approval recorded", false],
    ["Flag stays off until every box is ticked", false],
  ];
  return (
    <Bp style={{ width: 1280, height: 860, overflow: "hidden" }}>
      <StaffBar role="economy_analyst" page="Economy lab" />
      <main style={{ padding: 20, display: "grid", gridTemplateColumns: "1fr 380px", gap: 20, alignItems: "start" }}>
        <section style={{ display: "grid", gap: 14, minWidth: 0 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div>
              <h1 className="serif" style={{ fontSize: 28, fontWeight: 800, margin: 0 }}>League fee simulation</h1>
              <div style={{ fontSize: 13, color: "var(--muted)" }}>Example simulation inputs with synthetic managers. Not live player data.</div>
            </div>
            <div className="row" style={{ gap: 8 }}><span className="chip gate">Synthetic</span><span className="chip warn">Staff only, no live currency edits</span></div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <BarChart title="Managers below 40 CR at the end" data={fees.map((f, i) => ({ x: f, v: share[i] }))} max={50} ticks={[0, 10, 20, 30, 40, 50]} guard={5} guardLabel="Guardrail 5%" failAbove fmt={(n) => `${n.toFixed(1)}%`} unit="Entry fee in CR" />
            <BarChart title="Median CR balance at the end" data={fees.map((f, i) => ({ x: f, v: med[i] }))} max={700} ticks={[0, 100, 200, 300, 400, 500, 600, 700]} guard={40} guardLabel="Low balance line 40" fmt={(n) => String(n)} unit="Entry fee in CR" />
          </div>
          <div className="card" style={{ padding: 6 }}>
            <table>
              <thead><tr><th>Fee</th><th>Fee shape</th><th>Below 40 CR</th><th>Median end CR</th><th>Versus 5% guardrail</th><th>Result</th></tr></thead>
              <tbody>
                {fees.map((f, i) => {
                  const ok = share[i] <= 5;
                  return (
                    <tr key={f}>
                      <td className="num" style={{ padding: "7px 10px" }}>CR {f}</td>
                      <td style={{ color: "var(--muted)", padding: "7px 10px" }}>{f === "0" ? "Baseline, no fee" : "Flat per join"}</td>
                      <td className="num" style={{ padding: "7px 10px" }}>{share[i].toFixed(1)}%</td>
                      <td className="num" style={{ padding: "7px 10px" }}>{med[i]}</td>
                      <td className="num" style={{ padding: "7px 10px" }}>{ok ? `${(5 - share[i]).toFixed(1)} points under` : `${(share[i] - 5).toFixed(1)} points over`}</td>
                      <td style={{ padding: "7px 10px" }}><span className={ok ? "chip" : "chip warn"}>{ok ? "Within guardrail" : "Breaches guardrail"}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
        <aside style={{ display: "grid", gap: 14 }}>
          <div className="card" style={{ padding: 14, display: "grid", gap: 8 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div className="serif" style={{ fontSize: 19, fontWeight: 800 }}>Example simulation inputs</div>
              <span className="chip gate">Synthetic</span>
            </div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>Illustrative values chosen for this run. They are not a live policy and not a forecast.</div>
            <div className="div" />
            {[["Starting balance", "CR 400"], ["Cohort size", "10,000, example"], ["Horizon", "365 days, example"], ["Low balance line", "40 CR"], ["Guardrail", "5% of managers"], ["Fees tested", "CR 0, 5, 10, 15, 20"], ["Fee flag", "Off in production"]].map(([k, v]) => (
              <div key={k} className="row" style={{ justifyContent: "space-between", fontSize: 13 }}><span style={{ color: "var(--muted)" }}>{k}</span><span className="num" style={{ fontWeight: 700 }}>{v}</span></div>
            ))}
          </div>
          <div className="card" style={{ padding: 14, display: "grid", gap: 6 }}>
            <div className="row" style={{ gap: 8 }}><span style={{ color: "var(--pitch-t)" }}><Ico n="chart" size={18} /></span><div style={{ fontWeight: 700, fontSize: 14 }}>Reading the example</div></div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>CR 0, 5 and 10 stay under the 5% guardrail. CR 15 (16.6%) and CR 20 (43.2%) breach it, with median balance at CR 113 and CR 46.</div>
          </div>
          <div className="card" style={{ padding: 14, display: "grid", gap: 6, borderStyle: "dashed" }}>
            <div className="row" style={{ gap: 8 }}><span style={{ color: "var(--pitch-t)" }}><Ico n="lock" size={18} /></span><div style={{ fontWeight: 700, fontSize: 14 }}>Before any new faucet or sink goes live</div></div>
            {checks.map(([t, done]) => (
              <div key={t} className="row" style={{ gap: 8, fontSize: 12, alignItems: "flex-start" }}>
                <span aria-hidden style={{ width: 16, height: 16, borderRadius: 4, border: "1.5px solid " + (done ? "var(--pitch)" : "var(--line)"), background: done ? "var(--pitch)" : "transparent", color: "#fff", fontSize: 11, display: "grid", placeItems: "center", flex: "none", marginTop: 1 }}>{done ? "✓" : ""}</span>
                <span style={{ color: done ? "var(--ink)" : "var(--muted)" }}>{t}</span>
              </div>
            ))}
            <div style={{ fontSize: 11, color: "var(--muted)" }}>This page cannot change balances, grants or fees.</div>
          </div>
        </aside>
      </main>
    </Bp>
  );
}

/* ------------------------------------------------------------------ S50 */
export function S50Operations() {
  const alerts: [string, string, string][] = [
    ["warn", "Job reward_grant failed 3 of 5 attempts", "Retry in 4 min, nothing granted twice"],
    ["warn", "Dead letter queue holds 1 message", "outbox_dispatch, review needed"],
    ["", "Ledger check passed 08:00", "Debits equal credits in CR and Coins"],
  ];
  const jobs: [string, number, number, string, string][] = [
    ["outbox_dispatch", 12, 2, "3 s", "Healthy"],
    ["auction_settle", 2, 1, "11 s", "Healthy"],
    ["match_finalize", 0, 0, "0 s", "Idle"],
    ["reward_grant", 4, 0, "6 m", "Retrying"],
    ["dead_letter", 1, 0, "2 h", "Needs review"],
  ];
  const audit: [string, string, string, string][] = [
    ["08:41:07", "A. Okoye", "ledger.reverse", "refund R-4471, ticket #882"],
    ["08:12:30", "A. Okoye", "staff.mfa_verify", "role economy_ops"],
    ["07:58:02", "system", "job.retry", "reward_grant attempt 3"],
    ["07:40:51", "B. Tran", "club.restore_lineup", "club c_2041, ticket #879"],
    ["06:15:44", "B. Tran", "auction.void", "lot 8812, ticket #871"],
  ];
  const ledgers: [string, string, string, string][] = [
    ["CR", "842,150", "842,150", "0"],
    ["Coins", "442,150", "442,150", "0"],
  ];
  const tight = "#ops td{padding:6px 10px;font-size:13px}#ops th{padding:5px 10px}";
  return (
    <Bp style={{ width: 1280, height: 860, overflow: "hidden" }}>
      <style>{tight}</style>
      <StaffBar role="economy_ops" page="Operations" />
      <main id="ops" style={{ padding: 20, display: "grid", gap: 14 }}>
        <div className="card" style={{ padding: "10px 14px", display: "flex", gap: 12, alignItems: "center", borderColor: "var(--pitch)" }}>
          <span style={{ color: "var(--pitch-t)" }}><Ico n="shield" size={20} /></span>
          <span className="chip">MFA verified 08:12, session ends 16:12</span>
          <span className="chip">Role check passed, economy_ops</span>
          <span style={{ fontSize: 12, color: "var(--muted)", flex: 1, textAlign: "right" }}>Ordinary tools cannot edit live currency. Changes go through a reasoned remedy that posts a balanced ledger entry.</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 400px", gap: 20, alignItems: "start" }}>
          <section style={{ display: "grid", gap: 14, minWidth: 0 }}>
            <div className="card" style={{ padding: 6 }}>
              <div className="lbl" style={{ padding: "6px 10px 2px" }}>Alerts</div>
              {alerts.map(([k, a, b]) => (
                <div key={a} className="row" style={{ gap: 12, padding: "7px 10px", borderTop: "1px solid var(--line)" }}>
                  <span className={k ? "chip warn" : "chip"} style={{ width: 84, justifyContent: "center" }}>{k ? "Attention" : "Clear"}</span>
                  <span style={{ fontWeight: 700, fontSize: 13, flex: 1 }}>{a}</span>
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>{b}</span>
                </div>
              ))}
            </div>
            <div className="card" style={{ padding: 6 }}>
              <div className="lbl" style={{ padding: "6px 10px 2px" }}>Job queue</div>
              <table>
                <thead><tr><th>Job</th><th>Queued</th><th>Running</th><th>Oldest</th><th>State</th></tr></thead>
                <tbody>
                  {jobs.map(([n, q, r, o, s]) => (
                    <tr key={n}><td className="num">{n}</td><td className="num">{q}</td><td className="num">{r}</td><td className="num">{o}</td><td><span className={s === "Healthy" || s === "Idle" ? "chip" : "chip warn"}>{s}</span></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card" style={{ padding: 6 }}>
              <div className="row" style={{ justifyContent: "space-between", padding: "6px 10px 2px" }}>
                <span className="lbl">Audit log, newest 5 of 14 today</span>
                <span className="chip gate"><Ico n="lock" size={14} />Append only, immutable</span>
              </div>
              <table>
                <thead><tr><th>Time</th><th>Actor</th><th style={{ textAlign: "left" }}>Action</th><th style={{ textAlign: "left" }}>Detail</th></tr></thead>
                <tbody>
                  {audit.map(([t, a, ac, d]) => (
                    <tr key={t}><td className="num">{t}</td><td>{a}</td><td className="num" style={{ textAlign: "left" }}>{ac}</td><td style={{ textAlign: "left", color: "var(--muted)" }}>{d}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <aside style={{ display: "grid", gap: 14 }}>
            <div className="card" style={{ padding: 14, display: "grid", gap: 6 }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <div className="serif" style={{ fontSize: 19, fontWeight: 800 }}>Ledger balance check</div>
                <span className="chip">Balanced</span>
              </div>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>Debits must equal credits. CR and Coins are checked separately and never netted.</div>
              <table>
                <thead><tr><th>Currency</th><th>Debits</th><th>Credits</th><th>Gap</th></tr></thead>
                <tbody>
                  {ledgers.map(([c, d, cr, g]) => (
                    <tr key={c}><td style={{ color: c === "Coins" ? "var(--bail)" : "var(--ink)", fontWeight: 700 }}>{c}</td><td className="num">{d}</td><td className="num">{cr}</td><td className="num">{g}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card" style={{ padding: 14, display: "grid", gap: 10 }}>
              <div className="serif" style={{ fontSize: 19, fontWeight: 800 }}>Remedy request</div>
              <div className="row" style={{ gap: 8 }}>
                <div style={{ flex: 1 }}><div className="lbl">Action</div><div className="row" style={{ height: 38, padding: "0 12px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13 }}>Reverse ledger entry</div></div>
                <div style={{ flex: 1 }}><div className="lbl">Target</div><div className="row num" style={{ height: 38, padding: "0 12px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13 }}>entry L-90417</div></div>
              </div>
              <div>
                <div className="lbl">Reason, required</div>
                <div style={{ minHeight: 64, padding: 10, border: "1px solid var(--pitch-t)", borderRadius: 6, fontSize: 13, color: "var(--muted)" }}>Explain why, with the support ticket number. 20 characters minimum.</div>
                <div className="row num" style={{ justifyContent: "space-between", fontSize: 11, color: "var(--pitch-t)", marginTop: 4 }}><span>A reason is required to submit</span><span>0 of 20</span></div>
              </div>
              <span className="btn p" role="button" aria-disabled="true" style={{ opacity: 0.45, minHeight: 44 }}>Submit remedy</span>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>A remedy posts a new balanced ledger entry and an audit entry. Past entries are immutable and cannot be edited or deleted.</div>
            </div>
          </aside>
        </div>
      </main>
    </Bp>
  );
}

export const screens = [
  { id: "S43", name: "Buy credits", group: "Economy, promotions and staff", w: 390, h: 844, component: S43Buy },
  { id: "S44", name: "Earn Coins", group: "Economy, promotions and staff", w: 390, h: 844, component: S44Earn },
  { id: "S45", name: "Offers", group: "Economy, promotions and staff", w: 390, h: 844, component: S45Promotions },
  { id: "S46", name: "Claim voucher", group: "Economy, promotions and staff", w: 390, h: 844, component: S46Claim },
  { id: "S49", name: "Staff economy lab", group: "Economy, promotions and staff", w: 1280, h: 860, component: S49EconomyLab },
  { id: "S50", name: "Staff operations", group: "Economy, promotions and staff", w: 1280, h: 860, component: S50Operations },
];
