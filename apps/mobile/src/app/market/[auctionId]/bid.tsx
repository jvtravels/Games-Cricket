import { useLocalSearchParams } from 'expo-router';

import BidSheet from '@/features/market/BidSheet';

export default function Route() {
  const { auctionId } = useLocalSearchParams<{ auctionId: string }>();
  return <BidSheet id={auctionId} />;
}
