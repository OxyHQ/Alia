import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';
import { ECOSYSTEM_LINKS, MAKER_URL } from '../pages';

/**
 * The hydrated footer says what the Worker's HTML says (`worker/document.js`): Oxy, made by, and
 * Mention, as plain anchors with no `rel` (so no `nofollow`), each once.
 */

vi.mock('@/shared/i18n/use-translation', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'en' }),
}));
vi.mock('@oxy.so/bloom/typography', async () => {
  const React = await import('react');
  return {
    Text: ({ children }: { children?: React.ReactNode }) =>
      React.createElement('Text', null, children),
  };
});
vi.mock('expo-router', async () => {
  const React = await import('react');
  return {
    Link: ({ href, rel, children }: { href: string; rel?: string; children?: React.ReactNode }) =>
      React.createElement('Link', { href, rel }, children),
  };
});
vi.mock('react-native', async () => {
  const React = await import('react');
  return {
    View: ({ children }: { children?: React.ReactNode }) =>
      React.createElement('View', null, children),
  };
});

describe('the app footer', () => {
  it('links Mention and Oxy once each, without nofollow', async () => {
    const { PageFooter } = await import('../page-sections');
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = create(createElement(PageFooter));
    });
    const links = tree.root.findAll((node) => (node.type as unknown) === 'Link');
    const hrefs = links.map((node) => node.props.href);
    for (const href of [MAKER_URL, ...ECOSYSTEM_LINKS.map((link) => link.href)]) {
      expect(
        hrefs.filter((h) => h === href),
        href,
      ).toHaveLength(1);
    }
    expect(hrefs).toContain('https://mention.org/');
    expect(hrefs).toContain('https://oxy.so/');
    for (const node of links) expect(String(node.props.rel ?? '')).not.toMatch(/nofollow/i);
  });
});
