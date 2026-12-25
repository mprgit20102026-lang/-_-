import type { ErpModuleDefinition, ModuleGroupId, PhaseNumber } from '../types/erp';

export interface ModuleFilterCriteria {
  query?: string;
  group?: ModuleGroupId | 'all';
  phase?: PhaseNumber | 'all';
}

function normalizeArabicText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u0652]/g, '');
}

export function filterModules(
  modules: ErpModuleDefinition[],
  criteria: ModuleFilterCriteria,
): ErpModuleDefinition[] {
  const { query = '', group = 'all', phase = 'all' } = criteria;
  const normalizedQuery = normalizeArabicText(query);

  return modules.filter((mod) => {
    if (group !== 'all' && mod.group !== group) {
      return false;
    }

    if (phase !== 'all' && mod.plannedPhase !== phase) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    const haystack = normalizeArabicText(
      [mod.title, mod.summary, mod.phaseNote, ...mod.keywords].join(' '),
    );
    return haystack.includes(normalizedQuery);
  });
}
