import '../global.css';
import { useNavigationTheme } from '@oxy.so/bloom/theme';
import { ConnectionStatusToasts } from '@oxy.so/bloom/connection-status';
import { ImageResolverProvider } from '@oxy.so/bloom/image-resolver';
import { AgentAvatarProvider } from '@oxy.so/bloom/agent-avatar';
import { BloomProvider } from '@oxy.so/bloom/provider';
import { BloomNativeWindTheme } from '@oxy.so/app-preset/nativewind-theme';
import { preventNativeSplashAutoHide, useHideNativeSplashWhenReady } from '@oxy.so/expo-splash';
import { configureLottieWeb } from '@/shared/stickers/lottie-web';
import { createStickersClient } from '@oxy.so/stickers';
import { StickersProvider } from '@oxy.so/stickers/react';
// biome-ignore lint/style/noRestrictedImports: `ui/client` does not export the notice yet; `/ui` is the slimmest entry that does.
import { TermsNoticeBanner } from '@oxy.so/services/ui';
import { OxyProvider, useAccountColor, useOxy } from '@oxy.so/services/ui/client';
import * as Linking from 'expo-linking';
import { Slot, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppErrorBoundary } from '@/shell/error-boundary';
import { bindApiClient, releaseApiClient } from '@/shared/api/client';
import { AliaQueryProvider, useAccountQueries } from '@/shared/api/query-provider';
import '@/shared/i18n';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '@/shared/i18n';
import { useI18nStore } from '@/shared/i18n/i18n-store';
import oxy from '@/shared/platform/oxy.json';
import { BLOOM_THEME_PERSIST_KEY, BLOOM_THEME_STORAGE } from '@/shared/platform/themePersistence';
import { useColorScheme } from '@/shared/platform/useColorScheme';
import 'react-native-reanimated';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(app)',
};

preventNativeSplashAutoHide();

// Oxy's API and Alia's public client id are not configuration: one production API, one id.
const OXY_API_URL = oxy.apiUrl;
const OXY_CLIENT_ID = oxy.clientId;
const AUTH_REDIRECT_URI = Linking.createURL('/');

// Before any sticker renders: on web, where the animation renderer is served from.
configureLottieWeb();

function AuthSetup({ children }: { children: React.ReactNode }) {
  const { oxyServices } = useOxy();
  // The account colour is the one every Oxy app wears; mounted once, below both providers.
  useAccountColor();
  // The account's persisted queries follow the account (`account-query-cache.ts`).
  useAccountQueries();

  // Registered during render (not an effect) because children's mount effects
  // fire API calls before a parent effect would run; guarded so it only re-runs
  // if the SDK instance ever changes instead of on every render.
  const registeredServicesRef = useRef<typeof oxyServices | null>(null);
  if (registeredServicesRef.current !== oxyServices) {
    registeredServicesRef.current = oxyServices;
    bindApiClient(oxyServices);
  }

  useEffect(() => {
    bindApiClient(oxyServices);
    return () => releaseApiClient(oxyServices);
  }, [oxyServices]);

  // Resolve bare Oxy file IDs to loadable URLs for Bloom components (avatars in
  // ProfileButton, etc.). Single chokepoint: getFileDownloadUrl builds the
  // canonical cloud.oxy.so URL. Defaults to the 'thumb' rendition when a caller
  // omits the variant so list/sidebar avatars stay light.
  const resolveImageSource = useMemo(
    () => (id: string, variant?: string) => oxyServices.assets.publicUrl(id, variant ?? 'thumb'),
    [oxyServices],
  );

  // One catalogue client per OxyServices: the stickers above the empty states.
  const stickersClient = useMemo(() => createStickersClient(oxyServices), [oxyServices]);

  return (
    <ImageResolverProvider value={resolveImageSource}>
      <StickersProvider client={stickersClient}>{children}</StickersProvider>
    </ImageResolverProvider>
  );
}

function AppContent() {
  const navigationTheme = useNavigationTheme();
  const { colors, isDarkColorScheme } = useColorScheme();

  // Mounted only after BloomProvider's FontLoader resolves the default
  // Bloom fonts, so hiding the OS splash here leaves no unstyled-text flash.
  useHideNativeSplashWhenReady(true);

  return (
    <ThemeProvider value={navigationTheme}>
      <AuthSetup>
        {/* No <KeyboardProvider> here: OxyProvider mounts the app's one (its
          KeyboardBoundary), and there must be exactly one. Each provider
          suspends its keyboard callback while a <Modal> is up and resumes it
          from the dialog's dismiss listener, of which a dialog keeps only the
          last — so with a second provider, the first sheet or popover left
          one suspended and the composer stopped rising with the keyboard
          until a restart (#608, Android). Gate: one-keyboard-provider.test.ts */}
        {/* Web scrolls the document: native-stack's web scene is absolutely
          positioned, which would pin every page to one screen. */}
        {Platform.OS === 'web' ? (
          <Slot />
        ) : (
          <Stack
            screenOptions={{
              contentStyle: {
                backgroundColor: colors.background,
              },
            }}
          >
            <Stack.Screen name="(app)" options={{ headerShown: false }} />
            <Stack.Screen name="(biglayout)" options={{ headerShown: false }} />
          </Stack>
        )}
        {/* Neither a <ToastOutlet /> nor a <SurfaceHost /> here, for the same
          reason: OxyProvider mounts both (its <SurfaceProvider> renders the
          host next to its children). A second outlet renders every toast
          twice, and a second host renders every surface twice — two stacked
          panels over two backdrops, whose enter/exit animations then run
          independently and visibly desync. */}
        <ConnectionStatusToasts />
        {/* The bar's icons follow Alia's resolved theme, not the OS's: with a
          theme picked in the app they can differ, and Android draws the app
          edge to edge, so light icons would vanish on a light surface. */}
        <StatusBar style={isDarkColorScheme ? 'light' : 'dark'} />
      </AuthSetup>
    </ThemeProvider>
  );
}

/**
 * Oxy's advance notice of a Terms and Privacy Policy change: it draws nothing unless the signed-in
 * account has one to see. Laid over the top of the app, below the status bar: the shell fills the
 * window, so in the layout's flow it would push the composer off screen. Touches outside the notice
 * go through.
 */
function TermsNotice() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.termsNotice, { top: insets.top }]}>
      <View style={styles.termsNoticeColumn}>
        <TermsNoticeBanner style={{ margin: 8 }} />
      </View>
    </View>
  );
}

function RootLayout() {
  return (
    // The single Bloom root (theme, haptics, scroll restoration, tab-bar
    // minimize progress). It must sit ABOVE the error boundary: the boundary's
    // fallback screen reads useTheme(), so with the provider inside it any
    // caught error would crash the boundary itself.
    <BloomProvider
      defaultMode="system"
      defaultColorPreset="purple"
      persistKey={BLOOM_THEME_PERSIST_KEY}
      storage={BLOOM_THEME_STORAGE}
    >
      <BloomNativeWindTheme>
        <AgentAvatarProvider>
          <AppErrorBoundary>
            <AliaQueryProvider>
              <OxyProvider
                baseURL={OXY_API_URL}
                clientId={OXY_CLIENT_ID}
                authRedirectUri={Platform.OS !== 'web' ? AUTH_REDIRECT_URI : undefined}
                // Wires Alia's own i18n-js instance to Oxy's resolved language (the
                // signed-in account's primary locale, or the device/guest locale
                // when signed out) — Oxy decides WHICH language; `useI18nStore`
                // keeps owning the translation catalogs and library. See ADR 0022
                // in OxyHQServices (`docs/adr/0022-app-i18n-follows-oxy-language.md`).
                language={{
                  supportedLocales: SUPPORTED_LOCALES,
                  fallbackLocale: DEFAULT_LOCALE,
                  onChange: useI18nStore.getState().setLocale,
                  onError: (error, locale) => {
                    console.error('Failed to follow the Oxy-resolved language', error, { locale });
                  },
                }}
              >
                <AppContent />
                <TermsNotice />
              </OxyProvider>
            </AliaQueryProvider>
          </AppErrorBoundary>
        </AgentAvatarProvider>
      </BloomNativeWindTheme>
    </BloomProvider>
  );
}

const styles = StyleSheet.create({
  termsNotice: { position: 'absolute', left: 0, right: 0, zIndex: 10, pointerEvents: 'box-none' },
  termsNoticeColumn: {
    width: '100%',
    maxWidth: 576,
    alignSelf: 'center',
    pointerEvents: 'box-none',
  },
});

export default RootLayout;
