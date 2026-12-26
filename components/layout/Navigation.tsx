'use client';

import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect, useRef, useMemo } from 'react';
import { Menu, Drawer } from 'antd';
import { seasonalMenu } from '@/lib/constants/menuData';
import { useChristmasSeason } from '@/components/seasonal/useChristmasSeason';

export default function Navigation() {
  const t = useTranslations();
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  const [scrolled, setScrolled] = useState(false);
  const [hideNav, setHideNav] = useState(false);
  const lastScrollYRef = useRef(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  // Seasonal items appear after hydration (the server always renders the base menu).
  const inChristmasSeason = useChristmasSeason();
  const menuData = useMemo(() => seasonalMenu(inChristmasSeason), [inChristmasSeason]);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY >= 80) {
        setScrolled(true);
        setHideNav(currentScrollY > lastScrollYRef.current);
      } else {
        setScrolled(false);
        setHideNav(false);
      }
      lastScrollYRef.current = currentScrollY;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => { setMounted(true); }, []);

  const localePrefix = useMemo(() => new RegExp(`^/${locale}`), [locale]);

  const changeLanguage = (newLocale: string) => {
    const currentPath = pathname.replace(localePrefix, '');
    const qs = window.location.search;
    router.push(`/${newLocale}${currentPath}${qs}`);
  };

  const isActive = (path: string) => {
    const cleanPath = pathname.replace(localePrefix, '');
    if (path === '/') return cleanPath === '' || cleanPath === '/';
    const matches = (p: string) => p !== '/' && cleanPath.startsWith(p);
    // Nested items (/projects/roblox) must not also light up their parent (/projects)
    return matches(path) && !menuData.some((item) => item.routerLink.length > path.length && matches(item.routerLink));
  };

  return (
    <>
      <a href="#main-content" className="skip-to-content">{t('SKIP_TO_CONTENT')}</a>
      <nav
        aria-label="Main navigation"
        className={`fixed top-0 left-0 right-0 z-50 transition-transform duration-300 ${
          scrolled && hideNav
            ? '-translate-y-full phone:translate-y-0 pad-v:translate-y-0'
            : 'translate-y-0'
        }`}
        style={{
          background: 'var(--glass-bg)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          borderBottom: '1px solid var(--border-soft)',
        }}
      >
        <div className="h-[80px] phone:h-[56px] pad-v:h-[56px] max-w-[1200px] mx-auto flex items-center justify-between px-6 phone:px-4 pad-v:px-4">

          {/* Logo */}
          <Link href={`/${locale}/`}>
            <Image
              src="/image/logo.png"
              alt="Xin's Website"
              width={180}
              height={60}
              priority
              className="h-[60px] phone:h-[44px] pad-v:h-[44px] w-auto object-contain"
              style={{ filter: 'brightness(0) invert(1)', opacity: 0.9 }}
            />
          </Link>

          {/* Desktop menu */}
          <div className="flex items-center gap-1 phone:hidden pad-v:hidden">
            {menuData.map((item) => (
              <Link
                key={item.id}
                href={`/${locale}${item.routerLink}`}
                className={`relative px-4 py-2 text-base font-semibold transition-colors duration-200 ${
                  isActive(item.routerLink)
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {t(item.name)}
                {item.seasonal && (
                  <span
                    aria-hidden
                    className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full motion-safe:animate-pulse"
                    style={{ background: 'var(--accent)', boxShadow: '0 0 6px var(--accent-glow)' }}
                  />
                )}
                {isActive(item.routerLink) && (
                  <span
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 h-[2px] rounded-full"
                    style={{
                      width: '60%',
                      background: 'linear-gradient(90deg, transparent, var(--accent), transparent)',
                      boxShadow: '0 0 6px var(--accent-glow)',
                    }}
                  />
                )}
              </Link>
            ))}

            {/* Language switcher */}
            <div
              className="ml-4 flex items-center gap-2 px-3 py-1 rounded-full text-sm"
              style={{ border: '1px solid var(--border-input)' }}
            >
              <button
                aria-label="Switch to Chinese"
                className={`bg-transparent border-0 p-0 cursor-pointer transition-colors ${locale === 'zh' ? 'text-[var(--accent)] font-bold' : 'text-[var(--text-muted)] hover:text-[var(--text)]'}`}
                onClick={() => changeLanguage('zh')}
              >
                中文
              </button>
              <span className="text-[var(--text-dim)]">|</span>
              <button
                aria-label="Switch to English"
                className={`bg-transparent border-0 p-0 cursor-pointer transition-colors ${locale === 'en' ? 'text-[var(--accent)] font-bold' : 'text-[var(--text-muted)] hover:text-[var(--text)]'}`}
                onClick={() => changeLanguage('en')}
              >
                EN
              </button>
            </div>
          </div>

          {/* Mobile hamburger */}
          <div className="hidden phone:flex pad-v:flex">
            <button
              type="button"
              aria-label={t('NAV_OPEN_MENU')}
              onClick={() => setMobileMenuOpen(true)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '6px', lineHeight: 1 }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="var(--text-muted)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
          </div>

        </div>
      </nav>

      {/* Mobile Drawer — client-only to avoid AntD CSS-in-JS hydration mismatch */}
      {mounted && <Drawer
        title={<span style={{ color: 'var(--text)', letterSpacing: '2px', fontWeight: 700 }}>XIN NING</span>}
        placement="right"
        onClose={() => setMobileMenuOpen(false)}
        open={mobileMenuOpen}
        width={240}
      >
        <Menu
          mode="vertical"
          selectedKeys={menuData
            .filter(item => isActive(item.routerLink))
            .map(item => `/${locale}${item.routerLink === '/' ? '' : item.routerLink}`)
          }
          items={menuData.map((item) => ({
            key: `/${locale}${item.routerLink === '/' ? '' : item.routerLink}`,
            label: (
              <Link href={`/${locale}${item.routerLink}`} onClick={() => setMobileMenuOpen(false)}>
                {t(item.name)}
              </Link>
            ),
          }))}
        />

        <div className="mt-6 pt-4" style={{ borderTop: '1px solid var(--border-soft)' }}>
          <div className="text-xs text-[var(--text-muted)] mb-3 tracking-widest uppercase">{t('NAV_LANGUAGE')}</div>
          <div className="flex gap-4">
            <button
              aria-label="Switch to Chinese"
              className={`bg-transparent border-0 p-0 cursor-pointer text-sm transition-colors ${locale === 'zh' ? 'text-[var(--accent)] font-bold' : 'text-[var(--text-muted)]'}`}
              onClick={() => { changeLanguage('zh'); setMobileMenuOpen(false); }}
            >
              中文
            </button>
            <button
              aria-label="Switch to English"
              className={`bg-transparent border-0 p-0 cursor-pointer text-sm transition-colors ${locale === 'en' ? 'text-[var(--accent)] font-bold' : 'text-[var(--text-muted)]'}`}
              onClick={() => { changeLanguage('en'); setMobileMenuOpen(false); }}
            >
              English
            </button>
          </div>
        </div>
      </Drawer>}
    </>
  );
}
