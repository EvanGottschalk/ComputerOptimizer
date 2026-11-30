import type { Metadata, Viewport } from 'next';
import type { CSSProperties, ReactNode } from 'react';
import {
  SITE_COLOR_SCHEME,
  SITE_DESCRIPTION,
  SITE_LANG,
  SITE_ROBOTS,
  SITE_THEME_COLOR,
  SITE_TITLE,
  SITE_TITLE_TEMPLATE,
  SITE_VIEWPORT_INITIAL_SCALE,
  SITE_VIEWPORT_WIDTH,
} from '@config/site_metadata';
import { DEFAULT_THEME, THEME_ATTRIBUTE } from '@config/ui_config';
import { themeVars } from '@/lib/themeVars';
import './globals.css';

export const metadata: Metadata = {
  title: { default: SITE_TITLE, template: SITE_TITLE_TEMPLATE },
  description: SITE_DESCRIPTION,
  robots: SITE_ROBOTS,
};

export const viewport: Viewport = {
  width: SITE_VIEWPORT_WIDTH,
  initialScale: SITE_VIEWPORT_INITIAL_SCALE,
  themeColor: SITE_THEME_COLOR,
  colorScheme: SITE_COLOR_SCHEME,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  // Phase 5 will read the user's saved theme; until then the config default applies.
  const theme = DEFAULT_THEME;
  return (
    <html
      lang={SITE_LANG}
      {...{ [THEME_ATTRIBUTE]: theme }}
      style={themeVars(theme) as CSSProperties}
    >
      <body>{children}</body>
    </html>
  );
}
