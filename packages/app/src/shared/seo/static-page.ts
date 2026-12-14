import { useLayoutEffect } from 'react';
import { STATIC_PAGE_ID } from './pages';

/** The Worker's page (`worker/document.js`), while it is still the one on screen. Web only. */
export function staticPage(): HTMLElement | null {
  return typeof document === 'undefined' ? null : document.getElementById(STATIC_PAGE_ID);
}

/**
 * Takes the Worker's page down as the screen under it paints: a layout effect, so both happen in
 * one frame and nothing is ever blank. Every screen that can stand at a public address calls it,
 * or the page would stay over it.
 */
export function useReplaceStaticPage(): void {
  useLayoutEffect(() => {
    staticPage()?.remove();
  }, []);
}
