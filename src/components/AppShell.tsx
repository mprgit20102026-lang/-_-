import { useEffect, useState, type ReactNode } from 'react';
import { LogOut, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { APP_IDENTITY, NAV_ITEMS } from '../data/navigation';
import { BUSINESS_ACTIVITIES, CURRENCIES } from '../data/reference';
import type { CompanyRecord, PageId, ThemeMode, WorkspacePreferences } from '../types/erp';
import { BrandMark } from './BrandMark';
import { PageIcon } from './PageIcon';
import { CommandSearch } from './CommandSearch';

interface AppShellProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  preferences: WorkspacePreferences;
  company?: CompanyRecord | null;
  userEmail?: string | null;
  onToggleTheme: (next: ThemeMode) => void;
  onSignOut?: () => void;
  children: ReactNode;
}

export function AppShell({
  activePage,
  onNavigate,
  preferences,
  company,
  userEmail,
  onToggleTheme,
  onSignOut,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const activeNav = NAV_ITEMS.find((item) => item.id === activePage) ?? NAV_ITEMS[0];
  const displayCompanyName = company?.name || preferences.companyName;
  const displayBranchName = company?.branchName || preferences.branchName;
  const activeActivity =
    BUSINESS_ACTIVITIES.find((a) => a.id === (company?.activity || preferences.activity)) ?? BUSINESS_ACTIVITIES[0];
  const activeCurrency =
    CURRENCIES.find((c) => c.code === (company?.currencyCode || preferences.currencyCode)) ?? CURRENCIES[0];

  const mobilePrimaryItems = NAV_ITEMS.filter((item) => item.mobilePrimary);
  const isDark = preferences.theme === 'dark';

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  const handleNavigate = (page: PageId) => {
    setDrawerOpen(false);
    onNavigate(page);
  };

  const mainPadding =
    preferences.density === 'compact'
      ? 'px-4 py-4 md:px-6 md:py-5 lg:px-8'
      : 'px-4 py-5 md:px-8 md:py-7 lg:px-10 lg:py-8';

  return (
    <div className="relative min-h-[100svh] text-heading">
      <div className="ambient-stage" aria-hidden="true">
        <div className="ambient-orb ambient-orb-royal" />
        <div className="ambient-orb ambient-orb-gold" />
      </div>

      <div className="relative z-10 flex min-h-[100svh]">
        {/* Desktop Sidebar */}
        <aside
          aria-label="القائمة الجانبية الرئيسية"
          className="hidden lg:flex lg:w-[264px] lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-[100svh] border-l hairline-divider bg-shell backdrop-blur-xl"
        >
          <div className="px-5 pt-5 pb-4 border-b hairline-divider">
            <button
              type="button"
              onClick={() => handleNavigate('dashboard')}
              className="w-full text-right cursor-pointer"
              aria-label="العودة إلى لوحة التحكم"
            >
              <BrandMark showSlogan emblemSize="md" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
            {NAV_ITEMS.map((item) => {
              const isActive = item.id === activePage;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-right text-[13.5px] transition-all cursor-pointer ${
                    isActive
                      ? 'nav-active-item'
                      : 'text-body hover:bg-surface-subtle hover:text-heading border border-transparent'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                      isActive ? 'text-accent' : 'text-subtle group-hover:text-heading'
                    }`}
                  >
                    <PageIcon page={item.id} className="h-[18px] w-[18px]" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="border-t hairline-divider px-5 py-4 space-y-2">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-heading truncate">{displayCompanyName}</p>
              <p className="text-[11px] text-subtle truncate">
                {displayBranchName} · {activeCurrency.symbol}
              </p>
              {userEmail && (
                <p className="text-[10px] text-subtle truncate" dir="ltr">{userEmail}</p>
              )}
            </div>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border hairline-divider bg-surface-subtle py-1.5 text-[11px] font-semibold text-subtle hover:text-rose-500 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تسجيل الخروج</span>
              </button>
            )}
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 lg:h-16 items-center justify-between gap-4 border-b hairline-divider bg-shell px-4 md:px-6 lg:px-10 backdrop-blur-xl">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="فتح القائمة الكاملة"
                className="flex lg:hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border hairline-divider bg-surface-subtle text-heading cursor-pointer"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="lg:hidden min-w-0">
                <BrandMark emblemSize="sm" />
              </div>
              <div className="hidden lg:flex items-center gap-2.5 min-w-0">
                <span className="text-sm font-bold text-heading whitespace-nowrap shrink-0">
                  {activeNav.label}
                </span>
                <span className="text-subtle" aria-hidden="true">/</span>
                <span className="text-xs text-subtle truncate">{activeActivity.title}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onToggleTheme(isDark ? 'light' : 'dark')}
                aria-label={isDark ? 'التبديل إلى الوضع الأبيض الفاتح' : 'التبديل إلى الوضع الداكن الملكي'}
                className="inline-flex h-10 items-center gap-2 rounded-xl border hairline-divider bg-surface-subtle px-3 text-xs font-medium text-heading hover:border-gold-soft whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isDark ? <Sun className="h-4 w-4 text-accent" aria-hidden="true" /> : <Moon className="h-4 w-4 text-accent" aria-hidden="true" />}
                <span className="hidden sm:inline">{isDark ? 'وضع أبيض' : 'وضع داكن'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="البحث السريع"
                className="inline-flex h-10 items-center gap-2 rounded-xl border hairline-divider bg-surface-subtle px-3 md:px-3.5 text-xs font-medium text-heading hover:border-gold-soft whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="h-4 w-4 text-accent" aria-hidden="true" />
                <span className="hidden sm:inline">بحث سريع</span>
              </button>
            </div>
          </header>

          <main className={`flex-1 pb-24 lg:pb-10 ${mainPadding}`}>
            <div className="mx-auto w-full max-w-[1240px]">{children}</div>
          </main>

          <footer className="hidden lg:block border-t hairline-divider px-10 py-4 text-xs text-subtle">
            <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-4">
              <span>{APP_IDENTITY.name} — {APP_IDENTITY.slogan}</span>
              <span>{displayCompanyName} · {activeCurrency.name} ({activeCurrency.symbol})</span>
            </div>
          </footer>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="التنقل السريع للهاتف"
        className="fixed bottom-0 inset-x-0 z-30 lg:hidden border-t hairline-divider bg-shell backdrop-blur-xl pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center px-1">
          {mobilePrimaryItems.map((item) => {
            const isActive = item.id === activePage;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] cursor-pointer ${
                  isActive ? 'text-accent font-semibold' : 'text-subtle hover:text-heading'
                }`}
              >
                <PageIcon page={item.id} className="h-5 w-5" />
                <span className="truncate max-w-full px-1">{item.shortLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-expanded={drawerOpen}
            className="flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] text-subtle hover:text-heading cursor-pointer"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
            <span>المزيد</span>
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="anim-sheet-up surface-royal w-full sm:max-w-lg max-h-[86svh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border-gold-soft p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b hairline-divider">
              <BrandMark showSlogan emblemSize="sm" />
              <button type="button" onClick={() => setDrawerOpen(false)} aria-label="إغلاق القائمة" className="flex h-10 w-10 items-center justify-center rounded-xl text-subtle cursor-pointer">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const isActive = item.id === activePage;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3.5 text-right text-sm cursor-pointer ${
                      isActive ? 'nav-active-item' : 'border border-transparent text-body hover:bg-surface-subtle'
                    }`}
                  >
                    <PageIcon page={item.id} className="h-5 w-5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 text-xs font-semibold text-rose-500 cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>تسجيل الخروج</span>
              </button>
            )}
          </div>
        </div>
      )}

      <CommandSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={handleNavigate}
        numeralStyle={preferences.numeralStyle}
      />
    </div>
  );
}
