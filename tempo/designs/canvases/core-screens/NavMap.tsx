// Information architecture map: how a player reaches every screen. Plain HTML so it renders anywhere on the canvas.
const BG = '#0B1426', CARD = '#12213D', LINE = '#2A4A74', CY = '#4CC2FF', TXT = '#EAF3FF', MUT = '#9FB3C4', GO = '#FFD23F';

const tabs: { tab: string; tone: string; items: string[] }[] = [
  { tab: 'HOME', tone: CY, items: ['Join Starter league (one tap)', 'Confirm playing XI', 'Enter match lobby', 'Return to live match', 'View result', 'Bell → Activity → Missed recap', 'Purse / coins → Wallet'] },
  { tab: 'AUCTION', tone: CY, items: ['Lot → Bid → Bid confirmation', 'My bids', 'Watchlist', 'My listings → Sell player', 'Transfers'] },
  { tab: 'SQUAD', tone: CY, items: ['Player profile → Train, Sell', 'Lineup → Captain, Batting order, Match plan', 'Training'] },
  { tab: 'LEAGUES', tone: CY, items: ['League → Season home → Table, Bracket, Invite', 'Discover, Create, Join with code', 'Calendar', 'History → Club history', 'Season complete → Season result → Recap'] },
  { tab: 'CLUB', tone: GO, items: ['History', 'Transfers (bought and sold)', 'Sell a player', 'Wallet → Earn purse, Earn coins, Shop', 'Promotions → Claim', 'Friends → Gift, Card, Block', 'Settings → Delete account', 'Notifications, Help and support'] },
];
const match = ['Home hero button', 'Lineup saved', 'Lobby', 'Toss', 'Live match', 'Impact / Scorecard', 'Result', 'Recap', 'Next fixture'];
const first = ['Welcome (Google or email)', 'Create club', 'Pick squad (optional)', 'Home', 'Join Starter league'];

function Box({ t, tone = LINE, small }: { t: string; tone?: string; small?: boolean }) {
  return <div style={{ border: `1.5px solid ${tone}`, background: CARD, color: TXT, borderRadius: 6, padding: small ? '6px 10px' : '8px 12px', fontSize: small ? 13 : 14, lineHeight: 1.3 }}>{t}</div>;
}
function Row({ title, steps }: { title: string; steps: string[] }) {
  return (
    <div>
      <div style={{ color: GO, fontWeight: 800, letterSpacing: 2, fontSize: 13, marginBottom: 8 }}>{title}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {steps.map((s, i) => <span key={s} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Box t={s} tone={CY} small />{i < steps.length - 1 ? <span style={{ color: CY, fontWeight: 800 }}>→</span> : null}</span>)}
      </div>
    </div>
  );
}

export default function NavMap() {
  return (
    <div style={{ width: 1500, height: 740, background: BG, padding: 36, fontFamily: 'Roboto, system-ui, sans-serif', display: 'flex', flexDirection: 'column', gap: 28, boxSizing: 'border-box' }}>
      <div>
        <div style={{ color: TXT, fontSize: 38, fontWeight: 900, textTransform: 'uppercase', letterSpacing: 1 }}>Boundary · how players reach every screen</div>
        <div style={{ color: MUT, fontSize: 15, marginTop: 4 }}>Five persistent tabs. Every pushed screen is at most three taps from a tab. Staff screens are not linked.</div>
      </div>
      <Row title="FIRST VISIT" steps={first} />
      <div>
        <div style={{ color: GO, fontWeight: 800, letterSpacing: 2, fontSize: 13, marginBottom: 8 }}>TAB BAR (always visible)</div>
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
          {tabs.map((c) => (
            <div key={c.tab} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ background: c.tone, color: '#06101F', fontWeight: 900, letterSpacing: 2, padding: '8px 12px', borderRadius: 6, textAlign: 'center' }}>{c.tab}</div>
              {c.items.map((i) => <Box key={i} t={i} small />)}
            </div>
          ))}
        </div>
      </div>
      <Row title="MATCH DAY" steps={match} />
      <div style={{ color: MUT, fontSize: 13 }}>Not linked yet: Offline state (needs a real connection check), Economy lab and Operations (staff only, needs accounts).</div>
    </div>
  );
}
