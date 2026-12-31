import { Share } from 'react-native';

import { toast } from '@/lib/toast';

// Opens the system share sheet. On web or when sharing is unavailable, tell the user instead of failing silently.
export async function shareText(message: string, done?: string) {
  try {
    const r = await Share.share({ message });
    if (r.action === Share.sharedAction && done) toast(done);
  } catch {
    toast(`Copy this: ${message}`, 4000);
  }
}
