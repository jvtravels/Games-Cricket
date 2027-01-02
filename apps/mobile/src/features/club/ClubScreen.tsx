import { ScrollView, Text, View } from 'react-native';

import { AppHeader } from '@/components/ui/AppHeader';
import { Crest } from '@/components/ui/icons';
import { Panel, Row2, Sep, Tag } from '@/components/ui/kit';
import { SectionTitle } from '@/components/ui/SectionTitle';
import { TabBar } from '@/components/ui/primitives';
import { R } from '@/lib/routes';
import { useSession } from '@/lib/session';
import { screenBackground } from '@/theme/background';
import { color, font, ui } from '@/theme/tokens';

// Club tab: the hub for everything that is not a match-day task. One tap from any tab to Wallet, Shop, Friends, History, Settings, Support.
export default function ClubScreen() {
  const ss = useSession();
  const name = ss.clubName.trim();
  const played = ss.won + ss.lost;
  return (
    <View style={{ flex: 1, ...screenBackground }}>
      <AppHeader />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14, gap: 10, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        <Panel tone={ui.cyan}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Crest name={name} size={64} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text numberOfLines={1} accessibilityRole="header" style={{ color: color.text, fontSize: 26, lineHeight: 28, fontFamily: font.display, textTransform: 'uppercase' }}>{name}</Text>
              <Text style={{ color: color.textMuted, fontSize: 13, fontFamily: font.semibold }}>{played ? `${ss.won}W · ${ss.lost}L this season` : 'Season 1 · no matches yet'}</Text>
              <View style={{ flexDirection: 'row' }}><Tag label={ss.league ? 'Monsoon Cup' : 'No league yet'} tone={ss.league ? color.action : color.textMuted} /></View>
            </View>
          </View>
        </Panel>

        <SectionTitle title="My club" />
        <Panel>
          <Row2 icon="trophy" title="History" sub="Seasons, trophies and player careers" chevron to={R.clubHistory} />
          <Sep />
          <Row2 icon="swap" title="Transfers" sub="Players you bought and sold" chevron to={R.transfers} />
          <Sep />
          <Row2 icon="user" title="Sell a player" sub="List a player in the auction" chevron to={R.sell} />
        </Panel>

        <SectionTitle title="Money" tone={ui.cyan} />
        <Panel>
          <Row2 icon="plus" title="Wallet" sub="Purse and coins, kept separate" chevron to={R.wallet} />
          <Sep />
          <Row2 icon="plus" title="Cosmetic shop" sub="Crests, kits and banners. Looks only." chevron to={R.shop} />
          <Sep />
          <Row2 icon="check" title="Promotions" sub="Free rewards and events" chevron to={R.promotions} />
        </Panel>

        <SectionTitle title="Social" tone={ui.cyan} />
        <Panel>
          <Row2 icon="user" title="Friends" sub="Add friends, gift, invite to a league" chevron to={R.friends} />
        </Panel>

        <SectionTitle title="Account" tone={ui.cyan} />
        <Panel>
          <Row2 icon="settings" title="Settings" sub="Sound, language, privacy, delete account" chevron to={R.settings} />
          <Sep />
          <Row2 icon="bell" title="Notifications" sub="Outbid, match start, results" chevron to={R.notifications} />
          <Sep />
          <Row2 icon="info" title="Help and support" sub="Rules, report a problem, appeals" chevron to={R.support} />
        </Panel>
      </ScrollView>
      <TabBar active="Club" />
    </View>
  );
}
