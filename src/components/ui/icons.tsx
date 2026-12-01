import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BrushCleaning,
  Check,
  Eye,
  FolderOpen,
  Gauge,
  HardDrive,
  Info,
  Lock,
  Minus,
  PanelLeftClose,
  PanelLeftOpen,
  ScanSearch,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Undo2,
  X,
} from 'lucide-react';
import { ICON } from '@config/ui_config';

/** Every icon the app uses, by role. Config refers to icons by these keys. */
export const ICONS = {
  cleanUp: BrushCleaning,
  speedUp: Gauge,
  settings: SlidersHorizontal,
  collapse: PanelLeftClose,
  expand: PanelLeftOpen,
  safe: ShieldCheck,
  review: Eye,
  protected: Lock,
  close: X,
  check: Check,
  minus: Minus,
  sortAsc: ArrowUp,
  sortDesc: ArrowDown,
  sortNone: ArrowUpDown,
  search: Search,
  undo: Undo2,
  info: Info,
  folder: FolderOpen,
  drive: HardDrive,
  scan: ScanSearch,
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = 'md',
  className,
}: {
  name: IconName;
  size?: keyof typeof ICON.sizes;
  className?: string;
}) {
  const Component = ICONS[name];
  return (
    <Component
      aria-hidden
      size={ICON.sizes[size]}
      strokeWidth={ICON.strokeWidth}
      className={className}
    />
  );
}
