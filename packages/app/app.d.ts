// Metro resolves a font file to an asset reference; a TypeScript import of one
// needs this declaration.
declare module '*.ttf' {
  const content: number;
  export default content;
}

// `@oxy.so/app-preset` ships this module as JavaScript only.
declare module '@oxy.so/app-preset/nativewind-theme' {
  /** Bloom's colour tokens for the app's own NativeWind classes on native. */
  export function BloomNativeWindTheme(props: {
    children: import('react').ReactNode;
  }): import('react').ReactNode;
}
