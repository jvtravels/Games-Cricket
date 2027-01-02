import { Pressable, Text, View } from 'react-native';

import { Diamonds, PlayerEmblem, hashOf, tierOf } from '@/components/ui/art';
import { RoleIcon, RupeeIcon } from '@/components/ui/icons';
import { formatInr, formatInrSpoken } from '@/lib/money';
import { color } from '@/theme/tokens';


export type Listing = { id: string; name: string; role: string; age: number; rating: number; price: number; ends: string; leading: boolean; pot?: number; bat?: number; bwl?: number; fld?: number; bidders?: number };

const num = { fontVariant: ['tabular-nums' as const] };

// Tall banner card: tier is shown by diamond count AND a text label, never colour alone.
export default function PlayerCard({ l, onPress }: { l: Listing; onPress?: () => void }) {
  const t = tierOf(l.rating);
  const hue = hashOf(l.name) % 360;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${l.name}, ${l.role}, age ${l.age}, rating ${l.rating}, ${t.name}. Top bid ${formatInrSpoken(l.price)}. Ends in ${l.ends}.${l.leading ? ' You lead.' : ''}`}
      style={{ flexBasis: '48%', flexGrow: 1, borderRadius: 16, overflow: 'hidden', borderWidth: 2, borderColor: t.c, backgroundColor: '#0C1240', boxShadow: `0 0 18px ${t.c}44` }}>
      <View style={{ height: 146, alignItems: 'center', justifyContent: 'flex-end', experimental_backgroundImage: `linear-gradient(160deg, hsl(${hue} 70% 38%) 0%, #14196B 60%, #0A0F3A 100%)` }}>
        <View style={{ position: 'absolute', top: 8, left: 10, right: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ alignItems: 'flex-start' }}>
            <Text style={[{ color: color.text, fontSize: 30, lineHeight: 32, fontWeight: '900' }, num]}>{l.rating}</Text>
            <Diamonds n={t.n} color={t.c} />
          </View>
          <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: 'rgba(7,11,26,0.7)', borderWidth: 1, borderColor: t.c }}>
            <Text style={{ color: t.c, fontSize: 10, fontWeight: '900', letterSpacing: 1 }}>{t.name.toUpperCase()}</Text>
          </View>
        </View>
        <View style={{ marginBottom: 6 }}><PlayerEmblem name={l.name} size={92} accent={t.c} /></View>
      </View>
      <View style={{ padding: 10, gap: 3, backgroundColor: 'rgba(7,11,26,0.85)' }}>
        <Text numberOfLines={1} style={{ color: color.text, fontSize: 15, fontWeight: '900' }}>{l.name}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <RoleIcon role={l.role} size={16} />
          <Text numberOfLines={1} style={{ color: color.textMuted, fontSize: 12, fontWeight: '600', flex: 1 }}>{l.role} · {l.age}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <RupeeIcon size={18} />
            <Text style={[{ color: color.credits, fontSize: 16, fontWeight: '900' }, num]}>{formatInr(l.price)}</Text>
          </View>
          <Text style={[{ color: l.leading ? color.action : color.textFaint, fontSize: 11, fontWeight: '800' }, num]}>{l.leading ? 'YOU LEAD' : l.ends}</Text>
        </View>
      </View>
    </Pressable>
  );
}
