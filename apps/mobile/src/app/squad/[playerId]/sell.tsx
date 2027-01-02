import { useLocalSearchParams } from 'expo-router';

import { apiConfigured } from '@/api/config';
import SellScreen from '@/features/market/SellScreen';
import { SellPlayer } from '@/features/screens/market';

// With an API configured this lists the real player; without one it stays the sample screen.
export default function Route() {
  const { playerId } = useLocalSearchParams<{ playerId: string }>();
  return apiConfigured && playerId ? <SellScreen playerId={playerId} /> : <SellPlayer />;
}
