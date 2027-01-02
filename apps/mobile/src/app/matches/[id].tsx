import { useLocalSearchParams } from 'expo-router';

import { apiConfigured } from '@/api/config';
import LivePlay from '@/features/match/LivePlay';
import LiveServerScreen from '@/features/match/LiveServerScreen';

// With an API configured this is the real server-driven match; without one it stays the offline prototype.
export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return apiConfigured && id ? <LiveServerScreen fixtureId={id} /> : <LivePlay />;
}
