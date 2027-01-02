import { QueryProvider } from '@/query/CanvasProvider';
import ClubScreen from '@/features/club/ClubScreen';

export default function Storyboard7() {
  return (
    <div style={{ width: 390, height: 959, display: 'flex', flexDirection: 'column' }}>
      <QueryProvider><ClubScreen /></QueryProvider>
    </div>
  );
}
