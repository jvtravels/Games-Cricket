import { Text, View } from 'react-native';

import { RupeeIcon } from '@/components/ui/icons';
import { AppScreen, Cta, H, Note, Panel, Row2, Sep } from '@/components/ui/kit';
import { go } from '@/lib/nav';
import { R } from '@/lib/routes';
import { toast } from '@/lib/toast';
import { color } from '@/theme/tokens';

// UI-only mock. Ways to earn purse (ADR 0006, proposed). Amounts are placeholders until the economy simulation passes.
export function EarnPurse() {
  return (
    <AppScreen title="Earn purse" subtitle="Play money. Never bought." right={<View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}><RupeeIcon size={18} /><Text style={{ color: color.credits, fontWeight: '900' }}>₹40 Cr</Text></View>}>
      <Panel tone={color.credits}>
        <H>Every match</H>
        <Row2 icon="trophy" title="Win" sub="Matchday stipend" right="+₹30 L" rightTone={color.credits} />
        <Sep />
        <Row2 icon="check" title="Tie" right="+₹20 L" rightTone={color.credits} />
        <Sep />
        <Row2 icon="check" title="Loss" sub="You are never left empty" right="+₹10 L" rightTone={color.credits} />
        <Text style={{ color: color.textMuted, fontSize: 12 }}>First 2 matches a day. Server paid.</Text>
      </Panel>
      <Panel>
        <H>Every season</H>
        <Row2 icon="trophy" title="Champion" right="+₹5 Cr" rightTone={color.credits} />
        <Sep />
        <Row2 icon="check" title="Finish the season (any rank)" right="+₹1 Cr" rightTone={color.credits} />
      </Panel>
      <Panel>
        <H>Your squad</H>
        <Row2 icon="plus" title="Sell a player" sub="Set your own price. 5% fee burns." chevron to="/sell" />
        <Sep />
        <Row2 icon="plus" title="Release to the pool" sub="Guaranteed floor of ₹10 L. Instant." chevron onPress={() => toast('Pick a player in your Squad, then choose Release. You get at least ₹10 L back.', 3500)} />
        <Sep />
        <Row2 icon="swap" title="Transfers" sub="Players you bought and sold" chevron to={R.transfers} />
      </Panel>
      <Panel>
        <H>Milestones (one time)</H>
        <Row2 icon="check" title="First win" right="+₹50 L" rightTone={color.credits} />
        <Sep />
        <Row2 icon="check" title="First player sold" right="+₹50 L" rightTone={color.credits} />
        <Sep />
        <Row2 icon="check" title="Season with 10 trained players" right="+₹1 Cr" rightTone={color.credits} />
      </Panel>
      <Panel>
        <H>Regular</H>
        <Row2 title="Season grant" sub="Every 28 days, with a strategic action" right="+₹7.5 Cr" rightTone={color.credits} />
      </Panel>
      <Note kind="success" title="Safety net">If your purse is too low to field a legal squad, a one-time recovery grant tops you up. You are never stuck.</Note>
      <Note kind="locked" title="No purchase">Purse cannot be bought or traded for coins. Coins cannot buy purse.</Note>
      <Cta label="See coin rewards" tone="secondary" onPress={() => go(R.earn)} />
    </AppScreen>
  );
}
