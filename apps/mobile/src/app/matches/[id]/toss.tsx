import { useLocalSearchParams } from 'expo-router';

import { apiConfigured } from '@/api/config';
import TossScreen from '@/features/match/TossScreen';
import { Toss } from '@/features/screens/match';

// With an API configured this is the real server toss; without one it stays the sample screen.
export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return apiConfigured && id ? <TossScreen fixtureId={id} /> : <Toss />;
}
