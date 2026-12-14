import { SESSION_STORAGE_KEY } from '@/shared/seo/pages';
import { Platform } from 'react-native';

/**
 * Whether this device may hold a session, known before Oxy has resolved who is signed in. A
 * browser's store answers at once; a device's is asynchronous, so there it is always "maybe".
 */
export function mayHoldSession(): boolean {
  if (Platform.OS !== 'web') return true;
  try {
    return localStorage.getItem(SESSION_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}
