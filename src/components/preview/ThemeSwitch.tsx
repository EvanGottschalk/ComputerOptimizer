'use client';

import { useSyncExternalStore } from 'react';
import {
  DEFAULT_THEME,
  THEME_ATTRIBUTE,
  THEME_STORAGE_KEY,
  THEMES,
  type ThemeName,
} from '@config/ui_config';
import { PREVIEW_TEXT } from '@config/ui_text';
import { cn } from '@/lib/cn';

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [THEME_ATTRIBUTE],
  });
  return () => observer.disconnect();
}
const read = () =>
  (document.documentElement.getAttribute(THEME_ATTRIBUTE) ?? DEFAULT_THEME) as ThemeName;

/** Dark/Light segmented control. Settings › General takes this over in Phase 5. */
export function ThemeSwitch() {
  const theme = useSyncExternalStore(subscribe, read, () => DEFAULT_THEME);

  const choose = (name: ThemeName) => {
    document.documentElement.setAttribute(THEME_ATTRIBUTE, name);
    window.localStorage.setItem(THEME_STORAGE_KEY, name);
  };

  return (
    <div
      role="radiogroup"
      aria-label={PREVIEW_TEXT.themeLabel}
      className="inline-flex rounded-control border border-line bg-panel p-1"
    >
      {(Object.keys(THEMES) as ThemeName[]).map((name) => (
        <button
          key={name}
          type="button"
          role="radio"
          aria-checked={theme === name}
          onClick={() => choose(name)}
          className={cn(
            'rounded-[calc(var(--co-radius-control)-3px)] px-3 py-1.5 text-sm',
            theme === name ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink',
          )}
        >
          {PREVIEW_TEXT.themes[name]}
        </button>
      ))}
    </div>
  );
}
