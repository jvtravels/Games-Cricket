import { QueryProvider } from '@/query/CanvasProvider';
import LeaguesScreen from '@/features/leagues/LeaguesScreen';

export default function Storyboard6() {
  return (
    <div style={{ width: 390, height: 780, display: 'flex', flexDirection: 'column' }}>
      <QueryProvider><LeaguesScreen /></QueryProvider>
    </div>
  );
}
