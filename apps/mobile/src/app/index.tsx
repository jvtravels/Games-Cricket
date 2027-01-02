import { Redirect } from 'expo-router';

import HomeScreen from '@/features/home/HomeScreen';
import { useSession } from '@/lib/session';

export default function Route() {
  const { onboarded, ready } = useSession();
  if (!ready) return null;
  if (!onboarded) return <Redirect href="/welcome" />;
  return <HomeScreen />;
}
