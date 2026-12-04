import { useTranslation } from '@/shared/i18n/use-translation';
import Head from 'expo-router/head';
import { canonicalUrl, pageText } from './pages';

/**
 * The head of a public page as the app navigates to it. The first load already carries the same
 * tags from the Worker (`worker/document.js`), marked so these replace them instead of adding a
 * second description and canonical.
 */
export function PageHead({ path }: { path: '/' | '/download' }) {
  const { t } = useTranslation();
  const { title, description } = pageText(path, t);
  return (
    <Head>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={canonicalUrl(path)} />
    </Head>
  );
}
