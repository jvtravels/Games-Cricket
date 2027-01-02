import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold_Italic, BarlowCondensed_900Black_Italic } from '@expo-google-fonts/barlow-condensed';
import { Roboto_400Regular, Roboto_600SemiBold, Roboto_700Bold } from '@expo-google-fonts/roboto';
import { loadAsync } from 'expo-font';

// Importing this module starts loading the headline fonts. The app layout loads them too, but the
// canvas host never renders the app layout, so shared UI imports this to get the same fonts there.
// If loading fails the system font is used and nothing blocks.
export const FONT_MAP = { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold_Italic, BarlowCondensed_900Black_Italic, Roboto_400Regular, Roboto_600SemiBold, Roboto_700Bold };

// Skipped during server-side rendering, where expo-font has no server context; the app layout loads them there.
if (typeof window !== 'undefined') loadAsync(FONT_MAP).catch(() => {});
