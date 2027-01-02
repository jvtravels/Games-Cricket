import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { color } from '@/theme/tokens';

// Read-only fallback notice. Shown whenever the phone has no connection; bids, lineups and matches need the server.
export default function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const unsub = NetInfo.addEventListener((s) => setOffline(s.isConnected === false || s.isInternetReachable === false));
    return unsub;
  }, []);
  if (!offline) return null;
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: color.danger, paddingTop: 30, paddingBottom: 8, paddingHorizontal: 16 }}>
      <Text style={{ color: color.liveText, fontWeight: '800', fontSize: 13, textAlign: 'center' }}>⚠ You are offline. You can read, but bids and lineups wait until you reconnect.</Text>
    </View>
  );
}
