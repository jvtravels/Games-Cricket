import StaffGate from '@/components/StaffGate';
import { EconomyLab } from '@/features/screens/club';

export default function Route() {
  return (
    <StaffGate>
      <EconomyLab />
    </StaffGate>
  );
}
