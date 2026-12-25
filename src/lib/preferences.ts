import type { WorkspacePreferences } from '../types/erp';
import { BUSINESS_ACTIVITIES, CURRENCIES } from '../data/reference';

const STORAGE_KEY = 'fatortak_bi_eidak_workspace_prefs_v2';

export const DEFAULT_PREFERENCES: WorkspacePreferences = {
  companyName: 'فاتورتك بإيدك',
  branchName: 'الفرع الرئيسي',
  activity: 'trade',
  currencyCode: 'SAR',
  theme: 'dark',
  numeralStyle: 'western',
  motionLevel: 'rich',
  density: 'comfortable',
  requireAccountPreview: false,
};

const VALID_ACTIVITIES = new Set(BUSINESS_ACTIVITIES.map((a) => a.id));
const VALID_CURRENCIES = new Set(CURRENCIES.map((c) => c.code));

export function loadWorkspacePreferences(): WorkspacePreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_PREFERENCES;
    }
    const parsed = JSON.parse(raw) as Partial<WorkspacePreferences>;
    return {
      companyName:
        typeof parsed.companyName === 'string' && parsed.companyName.trim().length > 0
          ? parsed.companyName.trim().slice(0, 60)
          : DEFAULT_PREFERENCES.companyName,
      branchName:
        typeof parsed.branchName === 'string' && parsed.branchName.trim().length > 0
          ? parsed.branchName.trim().slice(0, 48)
          : DEFAULT_PREFERENCES.branchName,
      activity:
        parsed.activity && VALID_ACTIVITIES.has(parsed.activity)
          ? parsed.activity
          : DEFAULT_PREFERENCES.activity,
      currencyCode:
        parsed.currencyCode && VALID_CURRENCIES.has(parsed.currencyCode)
          ? parsed.currencyCode
          : DEFAULT_PREFERENCES.currencyCode,
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      numeralStyle: parsed.numeralStyle === 'eastern' ? 'eastern' : 'western',
      motionLevel:
        parsed.motionLevel === 'balanced' || parsed.motionLevel === 'calm'
          ? parsed.motionLevel
          : 'rich',
      density: parsed.density === 'compact' ? 'compact' : 'comfortable',
      requireAccountPreview: Boolean(parsed.requireAccountPreview),
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function saveWorkspacePreferences(prefs: WorkspacePreferences): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    return true;
  } catch {
    return false;
  }
}
