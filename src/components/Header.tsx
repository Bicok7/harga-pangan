import { Button, Tooltip, TooltipTrigger } from 'react-aria-components';
import type { Route } from '../hooks/useHashRoute';
import { useTheme } from '../hooks/useTheme';
import { Icon, type IconName } from './Icon';

const LINKS: { route: Route; href: string; label: string; short: string; icon: IconName }[] = [
  { route: 'ringkasan', href: '#/', label: 'Ringkasan', short: 'Ringkasan', icon: 'overview' },
  { route: 'provinsi', href: '#/provinsi', label: 'Antar Provinsi', short: 'Provinsi', icon: 'compare' },
  { route: 'data', href: '#/data', label: 'Data & Pengaturan', short: 'Data', icon: 'data' },
];

/** Tiga batang naik: harga dari waktu ke waktu. Sama dengan favicon. */
function BrandMark() {
  return (
    <svg className="brand-mark" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2" y="13" width="5" height="9" rx="1" fill="currentColor" opacity="0.45" />
      <rect x="9.5" y="8" width="5" height="14" rx="1" fill="currentColor" opacity="0.7" />
      <rect x="17" y="2" width="5" height="20" rx="1" fill="currentColor" />
    </svg>
  );
}

export function Header({ route }: { route: Route }) {
  const [theme, toggleTheme] = useTheme();
  const themeLabel = theme === 'dark' ? 'Pakai tema terang' : 'Pakai tema gelap';

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#/">
            <BrandMark />
            Harga Pangan
          </a>
          <nav className="topnav" aria-label="Menu utama">
            <ul>
              {LINKS.map((link) => (
                <li key={link.route}>
                  <a href={link.href} aria-current={route === link.route ? 'page' : undefined}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="topbar-end">
            <TooltipTrigger delay={400}>
              <Button className="icon-btn" onPress={toggleTheme} aria-label={themeLabel}>
                <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
              </Button>
              <Tooltip className="tooltip" offset={8}>
                {themeLabel}
              </Tooltip>
            </TooltipTrigger>
          </div>
        </div>
      </header>

      {/* Di HP, menu yang sama tampil sebagai tab bar di bawah layar, tidak disembunyikan di balik tombol. */}
      <nav className="tabbar" aria-label="Menu utama (layar kecil)">
        <ul>
          {LINKS.map((link) => (
            <li key={link.route}>
              <a href={link.href} aria-current={route === link.route ? 'page' : undefined} aria-label={link.label}>
                <Icon name={link.icon} size={22} />
                {link.short}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
