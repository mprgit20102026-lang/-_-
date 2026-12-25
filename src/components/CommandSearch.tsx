import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Search, X } from 'lucide-react';
import { ERP_MODULES } from '../data/modules';
import { NAV_ITEMS } from '../data/navigation';
import { filterModules } from '../lib/modulesFilter';
import { formatInteger } from '../lib/formatters';
import type { NumeralStyle, PageId } from '../types/erp';
import { PageIcon } from './PageIcon';

interface CommandSearchProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (page: PageId) => void;
  numeralStyle: NumeralStyle;
}

export function CommandSearch({
  open,
  onClose,
  onNavigate,
  numeralStyle,
}: CommandSearchProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const matchingPages = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      return NAV_ITEMS;
    }
    return NAV_ITEMS.filter(
      (item) => item.label.includes(trimmed) || item.description.includes(trimmed),
    );
  }, [query]);

  const matchingModules = useMemo(
    () => filterModules(ERP_MODULES, { query }).slice(0, query.trim() ? 12 : 6),
    [query],
  );

  if (!open) {
    return null;
  }

  const handleSelectPage = (page: PageId) => {
    setQuery('');
    onNavigate(page);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 px-4 pt-[10vh] backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="البحث السريع في الصفحات والوحدات"
      onClick={onClose}
    >
      <div
        className="anim-modal-in surface-royal w-full max-w-2xl overflow-hidden rounded-2xl border-gold-soft"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b hairline-divider px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
          <label htmlFor="command-search-input" className="sr-only">
            ابحث في صفحات ووحدات النظام
          </label>
          <input
            id="command-search-input"
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث عن صفحة أو وحدة مثل: فواتير، باركود، حساب، داكن..."
            className="w-full bg-transparent text-sm text-heading placeholder:text-subtle focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق البحث السريع"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-subtle hover:bg-surface-subtle hover:text-heading cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3 space-y-5">
          {matchingPages.length > 0 && (
            <section>
              <p className="px-3 pb-2 text-xs font-semibold text-subtle">الصفحات الرئيسية</p>
              <div className="space-y-1">
                {matchingPages.map((page) => (
                  <button
                    key={page.id}
                    type="button"
                    onClick={() => handleSelectPage(page.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-right transition-colors hover:bg-surface-subtle cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-accent border hairline-divider">
                        <PageIcon page={page.id} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-heading truncate">{page.label}</p>
                        <p className="text-xs text-subtle truncate">{page.description}</p>
                      </div>
                    </div>
                    <ArrowLeft className="h-4 w-4 shrink-0 text-subtle" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {matchingModules.length > 0 && (
            <section>
              <p className="px-3 pb-2 text-xs font-semibold text-subtle">
                وحدات النظام ({formatInteger(matchingModules.length, numeralStyle)})
              </p>
              <div className="space-y-1">
                {matchingModules.map((mod) => (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => handleSelectPage(mod.targetPage)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-right transition-colors hover:bg-surface-subtle cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-heading truncate">
                        {formatInteger(mod.number, numeralStyle)}. {mod.title}
                      </p>
                      <p className="text-xs text-subtle truncate">{mod.phaseNote}</p>
                    </div>
                    <span className="text-xs font-medium text-accent whitespace-nowrap shrink-0">
                      المرحلة {formatInteger(mod.plannedPhase, numeralStyle)}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {matchingPages.length === 0 && matchingModules.length === 0 && (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-heading">لا توجد نتائج مطابقة لعبارة البحث.</p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-3 text-xs font-semibold text-accent hover:underline cursor-pointer"
              >
                مسح البحث وعرض جميع الصفحات
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
