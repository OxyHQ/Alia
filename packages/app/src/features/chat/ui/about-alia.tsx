import { useTranslation } from '@/shared/i18n/use-translation';
import { ABOUT_SECTIONS, FOOTER_LINKS, MAKER_URL } from '@/shared/seo/pages';
import { Text } from '@oxy.so/bloom/typography';
import { Link } from 'expo-router';
import { View } from 'react-native';

/**
 * What the home page says about Alia under its first screen, and its footer: the same words the
 * Worker writes into the HTML (`worker/document.js`), for the person who scrolls.
 */
export function AboutAlia() {
  const { t } = useTranslation();
  return (
    <View className="w-full max-w-[520px] gap-8 pb-12 pt-6">
      {ABOUT_SECTIONS.map((id) => (
        <View key={id} className="gap-2">
          <Text role="heading" aria-level={2} className="text-center text-xl">
            {t(`about.sections.${id}.title`)}
          </Text>
          <Text className="text-center text-muted-foreground">
            {t(`about.sections.${id}.body`)}
          </Text>
        </View>
      ))}
      <View role="contentinfo" className="items-center gap-2">
        <Text className="text-center text-sm">
          {t('about.footer.madeBy')}{' '}
          <Link href={MAKER_URL} className="text-sm underline">
            Oxy
          </Link>
          .
        </Text>
        <View className="flex-row flex-wrap justify-center gap-4">
          {FOOTER_LINKS.map(({ labelKey, href }) => (
            <Link key={href} href={href} className="text-sm text-foreground underline">
              {t(labelKey)}
            </Link>
          ))}
        </View>
      </View>
    </View>
  );
}
