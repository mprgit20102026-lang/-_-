import type { PageId } from '../types/erp';

const VALID_PAGES: ReadonlySet<string> = new Set<PageId>([
  'dashboard',
  'invoices',
  'accounting',
  'inventory',
  'contacts',
  'reports',
  'organization',
  'account',
  'settings',
]);

export function parsePageFromHash(hash: string): PageId {
  const cleaned = hash.replace(/^#\/?/, '').split('?')[0].trim();
  if (VALID_PAGES.has(cleaned)) {
    return cleaned as PageId;
  }
  return 'dashboard';
}

export function buildHashForPage(page: PageId): string {
  return `#/${page}`;
}
