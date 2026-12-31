import { Text, View } from 'react-native';

import { useToast } from '@/lib/toast';
import { color } from '@/theme/tokens';

export default function Toast() {
  const m = useToast();
  if (!m) return null;
  return (
    <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 16, right: 16, bottom: 96, alignItems: 'center' }}>
      <View style={{ paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, backgroundColor: 'rgba(24,34,74,0.97)', borderWidth: 1, borderColor: color.border }}>
        <Text style={{ color: color.text, fontSize: 14, fontWeight: '700' }}>{m}</Text>
      </View>
    </View>
  );
}
