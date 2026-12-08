import {
  CircleAlert,
  CircleCheck,
  Database,
  Info,
  LayoutDashboard,
  MapPinned,
  Moon,
  Sun,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';

const ICONS = {
  warning: TriangleAlert,
  check: CircleCheck,
  info: Info,
  error: CircleAlert,
  overview: LayoutDashboard,
  compare: MapPinned,
  data: Database,
  sun: Sun,
  moon: Moon,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

/** Ikon selalu dekoratif (aria-hidden); maknanya harus ada di teks di sebelahnya. */
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const Component = ICONS[name];
  return <Component className="icon" size={size} strokeWidth={1.9} aria-hidden="true" />;
}
