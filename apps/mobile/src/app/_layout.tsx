import { FONT_MAP } from '@/lib/fonts';
import { useFonts } from 'expo-font';
import { screenBackground } from '@/theme/background';
import { router, Stack } from 'expo-router';
import { Platform, Pressable, Text, View } from 'react-native';

import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/query/client';
import OfflineBanner from '@/components/ui/OfflineBanner';
import Toast from '@/components/ui/Toast';

import { setNavigator } from '@/lib/nav';
import { color } from '@/theme/tokens';

setNavigator({
  push: (href) => router.push(href as never),
  replace: (href) => router.replace(href as never),
  back: () => (router.canGoBack() ? router.back() : router.replace('/')),
});

// Shown when a screen crashes. No error details are shown or logged (they could contain private data).
export function ErrorBoundary({ retry }: { error: Error; retry: () => Promise<void> }) {
  return (
    <View style={{ flex: 1, backgroundColor: color.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }} accessibilityRole="alert">
      <Text style={{ color: color.text, fontSize: 22, fontWeight: '800' }}>Something went wrong</Text>
      <Text style={{ color: color.textMuted, fontSize: 15, textAlign: 'center' }}>Your club is safe. Try again, or go back to Home.</Text>
      <Pressable onPress={() => void retry()} accessibilityRole="button" accessibilityLabel="Try again" style={{ minHeight: 48, paddingHorizontal: 24, borderRadius: 12, backgroundColor: color.action, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: color.actionText, fontWeight: '800' }}>Try again</Text>
      </Pressable>
      <Pressable onPress={() => router.replace('/')} accessibilityRole="button" accessibilityLabel="Go to Home" style={{ minHeight: 48, justifyContent: 'center' }}>
        <Text style={{ color: color.text, fontWeight: '700' }}>Go to Home</Text>
      </Pressable>
    </View>
  );
}

export default function RootLayout() {
  // Headline fonts. If loading fails the system font is used, so the app never blocks on this.
  const [loaded, err] = useFonts(FONT_MAP);
  if (!loaded && !err) return <View style={{ flex: 1, backgroundColor: color.bg }} />;
  return (
    <QueryClientProvider client={queryClient}>
    <View style={{ flex: 1, backgroundColor: '#02080F', alignItems: 'center' }}>
    <View style={{ flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? 480 : undefined, ...screenBackground }}>
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', animationDuration: 220, contentStyle: { backgroundColor: color.bg } }} />
      <OfflineBanner />
      <Toast />
    </View>
    </View>
    </QueryClientProvider>
  );
}
