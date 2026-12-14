import { useTranslation } from '@/shared/i18n/use-translation';
import { useColorScheme } from '@/shared/platform/useColorScheme';
import { PageFooter, PageSections } from '@/shared/seo/page-sections';
import { HOME_SECTIONS } from '@/shared/seo/pages';
import { staticPage } from '@/shared/seo/static-page';
import { GemieAvatar, AmbientField, PARALLAX_DURATION, PARALLAX_EASE } from '@gemies/sdk';
import { Button } from '@oxy.so/bloom/button';
import { useColorTokens } from '@oxy.so/bloom/theme';
import { fontFamilyStyle, Text } from '@oxy.so/bloom/typography';
import { useAuth } from '@oxy.so/services/ui/client';
import { Link } from 'expo-router';
import { useScreenOnShow } from '@/shared/platform/use-screen-on-show';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Platform,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type PointerEvent,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

/** What the web shell and the container's header take of the window above the hero's fold. */
const WEB_CHROME = 96;

/** Milliseconds between revealed characters of the headline. */
const TYPE_INTERVAL = 55;

/** The `ease-out` every entrance transition uses. */
const EASE_OUT = Easing.bezier(0, 0, 0.58, 1);
/** The body reveal curve. */
const EASE_REVEAL = Easing.bezier(0.22, 1, 0.36, 1);
/** The exit curve: everything falls upward and out, accelerating. */
const EASE_FALL = Easing.bezier(0.5, 0, 0.75, 0);

/**
 * The exit is staggered bottom-up — the call to action leaves first and the
 * mark last, so the eye is drawn up and off the screen.
 */
const FALL_CTA = { duration: 420, delay: 0 };
const FALL_SUB = { duration: 420, delay: 60 };
const FALL_HEADLINE = { duration: 460, delay: 120 };
const FALL_MARK = { duration: 460, delay: 180 };
/** How far each element travels as it goes. */
const FALL_DISTANCE = -22;

/** The blinking caret that trails the headline while it types itself out. */
function Caret({ done }: { done: boolean }) {
  const blink = useSharedValue(1);

  useEffect(() => {
    blink.value = withRepeat(withTiming(0, { duration: 520 }), -1, true);
  }, [blink]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: done ? withTiming(0, { duration: 200 }) : blink.value,
  }));

  return (
    <Animated.View
      className="ml-[1px] h-8 w-[2px] self-center bg-foreground md:h-10"
      style={animatedStyle}
    />
  );
}

/**
 * The first-run intro: the ambient field, the mark, a headline that types
 * itself, and the two ways out. It fills its parent and dismisses itself —
 * `onExitStart` fires the moment it begins leaving, so whatever sits behind it
 * can rise into view, and `onDismissed` once the exit has finished playing, so
 * the parent can unmount it.
 */
/**
 * The two halves the chat container places: its `background` slot takes the
 * ambient field, its content area the words and the buttons. The intro draws
 * no surface of its own; the container is the surface.
 */
export interface WelcomeIntroSlots {
  background: ReactNode;
  content: ReactNode;
}

export function WelcomeIntro({
  onExitStart,
  onDismissed,
  children,
}: {
  onExitStart?: () => void;
  onDismissed: () => void;
  children: (slots: WelcomeIntroSlots) => ReactNode;
}) {
  const { t } = useTranslation();
  const { isDarkColorScheme } = useColorScheme();
  const tokens = useColorTokens();
  const window = useWindowDimensions();
  // The headline steps up on a tablet or wider window.
  const wide = window.width >= 768;
  const { signIn } = useAuth();
  // On the web the intro is alia.onl's home page: its first screen is the hero, and what Alia is
  // follows below it, in the container's own scroll. A device's intro is the hero alone.
  const onWeb = Platform.OS === 'web';
  // A route pushed over the intro keeps it mounted; its field stops meanwhile.
  const onShow = useScreenOnShow();

  const headline = t('welcome.intro.headline');
  // Over the Worker's page, the words are already on screen: they are painted whole and at rest,
  // and nothing enters. `0` is before the entrance, `1` at rest.
  const [takingOver] = useState(() => staticPage() !== null);
  const rest = takingOver ? 1 : 0;
  const [typed, setTyped] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [bodyHeight, setBodyHeight] = useState(0);
  const [stage, setStage] = useState({ width: 0, height: 0 });

  const pointerX = useSharedValue(0);
  const pointerY = useSharedValue(0);

  // Entrance drivers — each element has its own duration and delay.
  const headlineIn = useSharedValue(rest);
  const reveal = useSharedValue(rest);
  const subtitleIn = useSharedValue(rest);
  const ctaIn = useSharedValue(rest);
  // Exit drivers, 0 at rest and 1 once the element has fallen.
  const markFall = useSharedValue(0);
  const headlineFall = useSharedValue(0);
  const subtitleFall = useSharedValue(0);
  const ctaFall = useSharedValue(0);

  useEffect(() => {
    headlineIn.value = withTiming(1, { duration: 500, easing: EASE_OUT });
    reveal.value = withTiming(1, { duration: 800, easing: EASE_REVEAL });
    subtitleIn.value = withDelay(400, withTiming(1, { duration: 500, easing: EASE_OUT }));
    ctaIn.value = withDelay(700, withTiming(1, { duration: 400, easing: EASE_OUT }));
  }, [headlineIn, reveal, subtitleIn, ctaIn]);

  // Reveal the headline one character at a time; the interval clears itself
  // once the whole string is out.
  useEffect(() => {
    if (takingOver) return undefined;
    setTyped(0);
    const id = setInterval(() => {
      setTyped((n) => {
        if (n >= headline.length) {
          clearInterval(id);
          return n;
        }
        return n + 1;
      });
    }, TYPE_INTERVAL);
    return () => clearInterval(id);
  }, [headline, takingOver]);
  const shownCharacters = takingOver ? headline.length : typed;

  const startExit = () => {
    if (exiting) return;
    // Recorded the moment the exit begins, so a reload mid-animation does not
    // replay the intro.
    setExiting(true);
    onExitStart?.();

    ctaFall.value = withDelay(
      FALL_CTA.delay,
      withTiming(1, { duration: FALL_CTA.duration, easing: EASE_FALL }),
    );
    subtitleFall.value = withDelay(
      FALL_SUB.delay,
      withTiming(1, { duration: FALL_SUB.duration, easing: EASE_FALL }),
    );
    headlineFall.value = withDelay(
      FALL_HEADLINE.delay,
      withTiming(1, { duration: FALL_HEADLINE.duration, easing: EASE_FALL }),
    );
    // The mark is last out, so its completion is the end of the whole exit.
    markFall.value = withDelay(
      FALL_MARK.delay,
      withTiming(1, { duration: FALL_MARK.duration, easing: EASE_FALL }, (finished) => {
        if (finished) runOnJS(onDismissed)();
      }),
    );
  };

  const handleGetStarted = () => {
    signIn()
      .then(startExit)
      .catch(() => {
        // Dialog dismissed without signing in — the intro stays put.
      });
  };

  const markStyle = useAnimatedStyle(() => ({
    opacity: headlineIn.value * (1 - markFall.value),
    transform: [
      {
        translateY: (1 - headlineIn.value) * 10 + markFall.value * FALL_DISTANCE,
      },
      { scale: (0.97 + headlineIn.value * 0.03) * (1 - markFall.value * 0.03) },
    ],
  }));

  const headlineStyle = useAnimatedStyle(() => ({
    opacity: headlineIn.value * (1 - headlineFall.value),
    transform: [
      {
        translateY: (1 - headlineIn.value) * 10 + headlineFall.value * FALL_DISTANCE,
      },
      {
        scale: (0.97 + headlineIn.value * 0.03) * (1 - headlineFall.value * 0.03),
      },
    ],
  }));

  // The body reveal: the measured height scaled by the driver, clipped by the
  // wrapper — the same shape as animating a row from zero to its content.
  const revealStyle = useAnimatedStyle(() => ({
    height: bodyHeight ? bodyHeight * reveal.value : undefined,
  }));

  const subtitleStyle = useAnimatedStyle(() => ({
    opacity: subtitleIn.value * (1 - subtitleFall.value),
    transform: [
      {
        translateY: (1 - subtitleIn.value) * 10 + subtitleFall.value * FALL_DISTANCE,
      },
      { scale: 1 - subtitleFall.value * 0.03 },
    ],
  }));

  const ctaStyle = useAnimatedStyle(() => ({
    opacity: ctaIn.value * (1 - ctaFall.value),
    transform: [
      { translateY: (1 - ctaIn.value) * 10 + ctaFall.value * FALL_DISTANCE },
      { scale: 1 - ctaFall.value * 0.03 },
    ],
  }));

  const handleStageLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setStage({ width, height });
  };

  const handleBodyLayout = (event: LayoutChangeEvent) => {
    setBodyHeight(event.nativeEvent.layout.height);
  };

  // Web only: a mouse has a position, a finger tapping does not — wiring this
  // on native would jerk the field on every touch.
  const handlePointerMove =
    Platform.OS === 'web'
      ? (event: PointerEvent) => {
          if (!stage.width || !stage.height) return;
          const { offsetX, offsetY } = event.nativeEvent;
          pointerX.value = withTiming((offsetX / stage.width) * 2 - 1, {
            duration: PARALLAX_DURATION,
            easing: PARALLAX_EASE,
          });
          pointerY.value = withTiming((offsetY / stage.height) * 2 - 1, {
            duration: PARALLAX_DURATION,
            easing: PARALLAX_EASE,
          });
        }
      : undefined;

  const background = (
    <AmbientField
      entrance
      exiting={exiting}
      isDarkMode={isDarkColorScheme}
      pointerX={pointerX}
      pointerY={pointerY}
      paused={!onShow}
    />
  );

  const hero = (
    <View
      className="items-center justify-center px-7 py-6"
      // Sized from the window, never from the content around it, which includes the hero.
      style={onWeb ? { minHeight: window.height - WEB_CHROME } : { flex: 1 }}
      onLayout={handleStageLayout}
      onPointerMove={handlePointerMove}
    >
      <View className="w-full max-w-[640px] items-center gap-3">
        <Animated.View className="max-w-[560px] items-center gap-4">
          <Animated.View style={markStyle}>
            <GemieAvatar size={40} interactive />
          </Animated.View>
          <Animated.View
            className="flex-row items-center justify-center"
            accessibilityLabel={headline}
            style={headlineStyle}
          >
            {/* Typeface matches the chat greeting in
                the SDK's GemieWelcomeMessage — Text's own font-sans, no
                display face. Editorial size stays. */}
            <Text
              role="heading"
              aria-level={1}
              style={[
                fontFamilyStyle('display'),
                {
                  fontSize: wide ? 48 : 36,
                  lineHeight: wide ? 48 : 40,
                  fontWeight: '300',
                  textAlign: 'center',
                  color: tokens.foreground,
                },
              ]}
            >
              {headline.slice(0, shownCharacters)}
            </Text>
            <Caret done={shownCharacters >= headline.length} />
          </Animated.View>
        </Animated.View>

        <Animated.View className="w-full overflow-hidden" style={revealStyle}>
          <View className="w-full items-center gap-6" onLayout={handleBodyLayout}>
            <Animated.View style={subtitleStyle}>
              <Text style={{ maxWidth: 520, textAlign: 'center', color: tokens.mutedForeground }}>
                {t('welcome.intro.subtitle')}
              </Text>
            </Animated.View>

            <Animated.View className="items-center gap-2" style={ctaStyle}>
              <Button tone="action" onPress={handleGetStarted}>
                {t('welcome.intro.cta')}
              </Button>
              <Button tone="neutral" appearance="plain" size="sm" onPress={startExit}>
                {t('welcome.intro.skip')}
              </Button>
              {onWeb ? (
                <Link href="/download" className="text-sm text-muted-foreground underline">
                  {t('subscribe.download.title')}
                </Link>
              ) : null}
            </Animated.View>
          </View>
        </Animated.View>
      </View>
    </View>
  );

  const content = onWeb ? (
    <View className="w-full">
      {hero}
      <Animated.View className="items-center px-7" style={ctaStyle}>
        <View className="w-full max-w-[520px] gap-8 pb-12 pt-6">
          <PageSections sections={HOME_SECTIONS} />
          <PageFooter />
        </View>
      </Animated.View>
    </View>
  ) : (
    hero
  );

  return <>{children({ background, content })}</>;
}
