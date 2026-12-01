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
import { connection } from 'next/server';
import { THEME_ATTRIBUTE } from '@config/ui_config';
import { AppShell } from '@/components/shell/AppShell';
import { SessionTokenMeta } from '@/components/shell/SessionTokenMeta';
import { defaultSettings } from '@/lib/settingsSchema';
import { serverTheme, themeInitScript } from '@/lib/themeScript';
import { services } from '@/server/services';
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

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Saved settings (theme, size units) are read here so the first paint is already right.
  await connection();
  const settings = await services()
    .settings.load()
    .catch(() => defaultSettings());
  const pref = settings.general.theme;
  const initScript = themeInitScript(pref);

  return (
    // suppressHydrationWarning: the init script may switch the theme attribute before React loads.
    <html lang={SITE_LANG} {...{ [THEME_ATTRIBUTE]: serverTheme(pref) }} suppressHydrationWarning>
      <head>
        <style>{themeCss()}</style>
        {initScript && <script dangerouslySetInnerHTML={{ __html: initScript }} />}
        <SessionTokenMeta />
      </head>
      <body>
        <AppShell initialSettings={settings}>{children}</AppShell>
      </body>
    </html>
  );
}
