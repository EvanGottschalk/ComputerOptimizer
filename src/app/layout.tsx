import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/archivo/wdth.css';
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
import { AppShell } from '@/components/shell/AppShell';
import { SessionTokenMeta } from '@/components/shell/SessionTokenMeta';
import { themeInitScript } from '@/lib/themeScript';
import { themeCss } from '@/lib/themeVars';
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
  return (
    // suppressHydrationWarning: the init script may switch the theme attribute before React loads.
    <html lang={SITE_LANG} {...{ [THEME_ATTRIBUTE]: DEFAULT_THEME }} suppressHydrationWarning>
      <head>
        <style>{themeCss()}</style>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript() }} />
        <SessionTokenMeta />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
