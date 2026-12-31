import { View } from 'react-native';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { color, font, ui } from '@/theme/tokens';

// Screen section title: two slanted accent bars, metallic heading, hairline rule. `right` is optional trailing text.
export function SectionTitle({ title, tone = color.danger, right }: { title: string; tone?: string; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
      <View style={{ transform: [{ skewX: '-20deg' }], flexDirection: 'row', gap: 3 }}><View style={{ width: 4, height: 16, backgroundColor: tone }} /><View style={{ width: 4, height: 16, backgroundColor: tone }} /></View>
      <SectionHeading style={{ fontSize: 22, fontFamily: font.heading }}>{title}</SectionHeading>
      <View style={{ flex: 1, height: 1, backgroundColor: ui.rule }} />
      {right}
    </View>
  );
}
