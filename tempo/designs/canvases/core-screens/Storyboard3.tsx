import { QueryProvider } from '@/query/CanvasProvider';
import BidSheet from '@/features/market/BidSheet';

export default function Storyboard3() {
  return (
    <div style={{ width: 390, height: 780, display: 'flex', flexDirection: 'column' }}>
      <QueryProvider><BidSheet /></QueryProvider>
    </div>
  );
}
