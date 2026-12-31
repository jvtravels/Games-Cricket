import { QueryProvider } from '@/query/CanvasProvider';
import MarketScreen from '@/features/market/MarketScreen';

export default function Storyboard2() {
  return (
    <div style={{ width: 390, height: 780, display: 'flex', flexDirection: 'column' }}>
      <QueryProvider><MarketScreen /></QueryProvider>
    </div>
  );
}
