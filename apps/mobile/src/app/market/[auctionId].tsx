import { useLocalSearchParams } from 'expo-router';

import { AuctionDetail } from '@/features/screens/market';

export default function Route() {
  const { auctionId } = useLocalSearchParams<{ auctionId: string }>();
  return <AuctionDetail id={auctionId} />;
}
