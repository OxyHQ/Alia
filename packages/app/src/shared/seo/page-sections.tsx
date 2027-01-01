import { useTranslation } from '@/shared/i18n/use-translation';
import { Text } from '@oxy.so/bloom/typography';
import { Link } from 'expo-router';
import { View } from 'react-native';
import { ECOSYSTEM_LINKS, FOOTER_LINKS, MAKER_URL, type PageSection } from './pages';

/**
 * A public page's sections, as the app draws them: the same words, from the same list, that the
 * Worker writes into the HTML (`worker/document.js`).
 */
export function PageSections({ sections }: { sections: PageSection[] }) {
  const { t } = useTranslation();
  return (
    <View className="w-full gap-8">
      {sections.map(({ titleKey, title, bodyKeys }) => (
        <View key={bodyKeys[0]} className="gap-2">
          {titleKey || title ? (
            <Text role="heading" aria-level={2} className="text-center text-xl">
              {titleKey ? t(titleKey) : title}
            </Text>
          ) : null}
          {bodyKeys.map((key) => (
            <Text key={key} className="text-center text-muted-foreground">
              {t(key)}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Who makes Alia, and where its terms and code are. */
export function PageFooter() {
  const { t } = useTranslation();
  return (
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
        {ECOSYSTEM_LINKS.map(({ name, href }) => (
          <Link key={href} href={href} className="text-sm text-foreground underline">
            {name}
          </Link>
        ))}
      </View>
    </View>
  );
}
