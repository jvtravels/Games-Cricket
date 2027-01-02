import StaffGate from '@/components/StaffGate';
import { Operations } from '@/features/screens/club';

export default function Route() {
  return (
    <StaffGate>
      <Operations />
    </StaffGate>
  );
}
