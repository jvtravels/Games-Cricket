import { Text, View } from 'react-native';

import { Crest, CoinIcon, Glyph } from '@/components/ui/icons';
import { AppScreen, Cta, H, Note, P, Panel, Row2, Sep, Tag } from '@/components/ui/kit';
import { back } from '@/lib/nav';
import { session, useSession } from '@/lib/session';
import { toast } from '@/lib/toast';
import { haptic } from '@/lib/motion';
import { color } from '@/theme/tokens';

// Prototype shop. Cosmetics only (ADR 0005). Coins are earned in play; the server owns real ownership and the ledger.
const ITEMS: { name: string; set: string; price: number; hue: number }[] = [
  { name: 'Neon crest frame', set: 'Neon set 1/3', price: 120, hue: 210 },
  { name: 'Night kit', set: 'Neon set 2/3', price: 200, hue: 280 },
  { name: 'Gold bat trail', set: 'Gold set 1/3', price: 350, hue: 45 },
  { name: 'Harbour banner', set: 'Harbour', price: 90, hue: 190 },
];
const BUNDLE = { name: 'Starter bundle', price: 300, items: ['Neon crest frame', 'Night kit', 'Harbour banner'] };

function buy(name: string, price: number) {
  if (!session.spendCoins(price)) { toast('Not enough coins yet. Win matches to earn more.'); return; }
  session.setFlag(`own:${name}`);
  haptic('good');
  toast(`${name} is yours. Equip it any time.`);
}
function equip(name: string) {
  session.setFlag(`eq:${name}`, true);
  haptic('tap');
  toast(`${name} equipped.`);
}

function Item({ i }: { i: (typeof ITEMS)[number] }) {
  const { coins, flags, clubName } = useSession();
  const owned = !!flags[`own:${i.name}`];
  const equipped = !!flags[`eq:${i.name}`];
  const short = !owned && coins < i.price;
  const label = equipped ? 'Equipped' : owned ? 'Equip' : short ? 'Need more coins' : `Buy · ${i.price}`;
  return (
    <View style={{ flexBasis: '47%', flexGrow: 1, borderRadius: 16, borderWidth: 1, borderColor: equipped ? color.action : color.border, backgroundColor: 'rgba(15,23,48,0.92)', padding: 12, gap: 8 }}>
      <View style={{ height: 80, borderRadius: 12, alignItems: 'center', justifyContent: 'center', experimental_backgroundImage: `linear-gradient(150deg, hsl(${i.hue} 70% 40%), #0B1030)` }}>
        <Crest name={clubName} size={52} />
      </View>
      <Text style={{ color: color.text, fontWeight: '800', fontSize: 14 }}>{i.name}</Text>
      <Text style={{ color: color.textMuted, fontSize: 12 }}>{i.set}</Text>
      {equipped ? <Tag label="Equipped" tone={color.action} /> : owned ? <Tag label="Owned" tone={color.info} /> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><CoinIcon size={16} /><Text style={{ color: color.coins, fontWeight: '900' }}>{i.price}</Text></View>
      )}
      <Cta label={label} tone={!owned && !short ? 'primary' : 'secondary'} disabled={short || equipped} onPress={() => (owned ? equip(i.name) : buy(i.name, i.price))} />
    </View>
  );
}

// 42 /shop
export function ShopV2() {
  const { coins, flags } = useSession();
  const bundleOwned = !!flags['own:bundle'];
  return (
    <AppScreen tab="Club" title="Cosmetic shop" subtitle="Looks only. No gameplay effect." right={<View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}><CoinIcon size={18} /><Text style={{ color: color.coins, fontWeight: '900' }}>{coins}</Text></View>}>
      <Panel tone={color.coins}>
        <Row2 title={BUNDLE.name} sub="Crest frame, night kit and a banner. One time only." right={String(BUNDLE.price)} rightTone={color.coins} />
        <Text style={{ color: color.action, fontWeight: '800', fontSize: 12 }}>Save 25% vs buying each</Text>
        <Cta
          label={bundleOwned ? 'Bundle owned' : coins < BUNDLE.price ? 'Need more coins' : `Buy bundle · ${BUNDLE.price}`}
          disabled={bundleOwned || coins < BUNDLE.price}
          onPress={() => {
            if (!session.spendCoins(BUNDLE.price)) return;
            session.setFlag('own:bundle');
            BUNDLE.items.forEach((n) => session.setFlag(`own:${n}`));
            haptic('good');
            toast('Starter bundle added to your locker.');
          }}
        />
      </Panel>
      <H>Sets and collections</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{ITEMS.map((i) => <Item key={i.name} i={i} />)}</View>
      <Panel>
        <Row2 icon="trophy" title="Earned only: Season 1 Champion frame" sub="Cannot be bought. Win it on the pitch." />
        <Sep />
        <Row2 icon="plus" title="Gift a cosmetic" sub="Send to a league mate with your coins" chevron to="/friends/gift" />
      </Panel>
      <Note kind="info" title="No mystery boxes">You always see exactly what you get before you pay.</Note>
    </AppScreen>
  );
}

// 43 /wallet/buy
export function CoinPacks() {
  const packs = [['Small', 200], ['Medium', 500], ['Large', 1200]] as const;
  return (
    <AppScreen tab="Club" title="Coin packs" subtitle="Not available yet" footer={<Cta onPress={back} label="Back to wallet" tone="secondary" />}>
      <Note kind="locked" title="Purchases are off">Boundary is free to play. Real-money features stay off until they pass independent review.</Note>
      <Panel>
        {packs.map(([n, c], k) => (
          <View key={n}>
            {k ? <Sep /> : null}
            <Row2 title={`${n} pack`} sub="Price shown here when purchases open" right={`${c} coins`} rightTone={color.coins} />
          </View>
        ))}
        <Cta label="Buy" disabled />
      </Panel>
      <Panel>
        <Glyph name="shield" size={28} color={color.textMuted} />
        <P>Coins buy looks only. They never buy players, training, league entry or purse money, and cannot be cashed out.</P>
      </Panel>
      <Note kind="info" title="Earn them free instead">Win matches and finish seasons to earn coins.</Note>
    </AppScreen>
  );
}

// 44 /wallet/earn
export function EarnV2() {
  const bar = (pct: string) => <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.1)' }}><View style={{ width: pct as `${number}%`, height: 8, borderRadius: 4, backgroundColor: color.coins }} /></View>;
  return (
    <AppScreen tab="Club" title="Earn coins" subtitle="Caps reset on a rolling window · server verified">
      <Panel>
        <Row2 title="Today" sub="Rewarded matches" right="1 of 2" />
        {bar('50%')}
        <Row2 title="This week" sub="Rewarded matches" right="4 of 10" />
        {bar('40%')}
      </Panel>
      <Panel>
        <Row2 icon="trophy" title="Win a match" right="+30" rightTone={color.coins} />
        <Sep />
        <Row2 icon="check" title="Play to a tie" right="+20" rightTone={color.coins} />
        <Sep />
        <Row2 icon="check" title="Lose a match" right="+15" rightTone={color.coins} />
        <Sep />
        <Row2 icon="check" title="Finish a league season" sub="Once a week at most" right="+200" rightTone={color.coins} />
      </Panel>
      <Panel>
        <Row2 icon="info" title="Bonus video (optional)" sub="+20 coins, 3 a day. Never during a match." />
        <Cta label="Watch (optional)" tone="secondary" disabled />
        <Text style={{ color: color.textMuted, fontSize: 12 }}>Off in this build.</Text>
      </Panel>
      <Note kind="info" title="Purse is different">Purse is play money earned from your grant and player sales. It is not earned here.</Note>
    </AppScreen>
  );
}
