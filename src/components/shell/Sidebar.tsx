'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HOME_SECTION, SECTIONS, type SectionId } from '@config/ui_config';
import { APP_TEXT, NAV_TEXT } from '@config/ui_text';
import { cn } from '@/lib/cn';
import { sectionForPath } from '@/lib/sections';
import { Icon } from '@/components/ui/icons';
import { DriveGauge } from './DriveGauge';
import { useSidebarCollapsed } from './useSidebarCollapsed';
import { useSystemDrive } from './useSystemDrive';
import { WaferMark } from './WaferMark';

// Text that is visible only when the full sidebar is showing (lg+, not collapsed).
// It stays in the accessibility tree via sr-only so links keep their names.
const LABEL_HIDDEN = 'max-lg:sr-only lg:group-data-[collapsed=true]:sr-only';

/**
 * Responsive navigation:
 *   < sm      top bar (logo left, section icons right)
 *   sm .. lg  icon rail
 *   >= lg     full sidebar, collapsible to the rail
 */
export function Sidebar() {
  const drive = useSystemDrive();
  const pathname = usePathname();
  const active = sectionForPath(pathname);
  const [collapsed, toggleCollapsed] = useSidebarCollapsed();

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        'group sticky top-0 z-30 flex shrink-0 bg-raised',
        'max-sm:h-[var(--co-topbar-height)] max-sm:w-full max-sm:items-center max-sm:gap-2 max-sm:border-b max-sm:border-line max-sm:px-4',
        'sm:h-dvh sm:w-[var(--co-sidebar-rail)] sm:flex-col sm:border-r sm:border-line sm:py-5',
        'lg:w-[var(--co-sidebar-width)] lg:data-[collapsed=true]:w-[var(--co-sidebar-rail)]',
        'transition-[width] duration-[var(--co-duration-base)] ease-[var(--co-ease-out)]',
      )}
    >
      <Link
        href={SECTIONS[HOME_SECTION].href}
        className={cn(
          'flex items-center gap-2.5 rounded-control',
          'sm:mx-auto lg:mx-0 lg:px-5 lg:group-data-[collapsed=true]:mx-auto lg:group-data-[collapsed=true]:px-0',
        )}
      >
        <WaferMark />
        <span className={cn('type-heading text-base text-ink', LABEL_HIDDEN)}>{APP_TEXT.name}</span>
      </Link>

      <nav aria-label={NAV_TEXT.ariaLabel} className="max-sm:ml-auto sm:mt-8 sm:px-3">
        <ul className="flex gap-1 sm:flex-col">
          {(Object.keys(SECTIONS) as SectionId[]).map((id) => {
            const isActive = id === active;
            const label = NAV_TEXT.sections[id];
            return (
              <li key={id}>
                <Link
                  href={SECTIONS[id].href}
                  aria-current={isActive ? 'page' : undefined}
                  title={label}
                  className={cn(
                    'relative flex h-10 items-center gap-3 rounded-control px-3 text-sm',
                    'text-muted transition-colors duration-[var(--co-duration-fast)] hover:bg-panel-hover hover:text-ink',
                    'max-lg:justify-center lg:group-data-[collapsed=true]:justify-center',
                    isActive && 'bg-panel text-ink',
                  )}
                >
                  {isActive && (
                    <span
                      aria-hidden
                      className={cn(
                        'absolute rounded-chip bg-accent',
                        // Top bar: underline sitting on the bar's bottom edge ((60px - 40px) / 2).
                        'max-sm:inset-x-2 max-sm:-bottom-2.5 max-sm:h-0.5',
                        'sm:inset-y-2 sm:left-0 sm:w-0.5',
                      )}
                    />
                  )}
                  <Icon name={SECTIONS[id].icon} className={isActive ? 'text-accent' : undefined} />
                  <span className={LABEL_HIDDEN}>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-auto hidden flex-col gap-5 sm:flex">
        <div className="flex justify-center px-5 lg:justify-start lg:group-data-[collapsed=true]:justify-center">
          <DriveGauge
            usage={drive.status === 'ready' ? drive.usage : null}
            unavailable={drive.status === 'unavailable'}
            // Rail mode hides the text visually only, so the link keeps its name.
            textClassName={LABEL_HIDDEN}
          />
        </div>
        <div className="hidden border-t border-line px-3 pt-3 lg:block">
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? NAV_TEXT.expand : NAV_TEXT.collapse}
            title={collapsed ? NAV_TEXT.expand : NAV_TEXT.collapse}
            className="flex h-9 w-full items-center gap-3 rounded-control px-3 text-sm text-faint hover:bg-panel-hover hover:text-ink group-data-[collapsed=true]:justify-center"
          >
            <Icon name={collapsed ? 'expand' : 'collapse'} />
            <span className={LABEL_HIDDEN}>{NAV_TEXT.collapse}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
