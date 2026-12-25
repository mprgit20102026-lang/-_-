import type { ModuleGroupId, NavItem } from '../types/erp';

export const APP_IDENTITY = {
  name: 'فاتورتك بإيدك',
  slogan: 'كل أعمالك وحساباتك بين يديك',
  currentPhaseLabel: 'نظام متكامل — متصل بقاعدة البيانات',
} as const;

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'لوحة التحكم',
    shortLabel: 'الرئيسية',
    description: 'ملخص تنفيذي منظم ومتكيف مع نشاط الشركة',
    mobilePrimary: true,
  },
  {
    id: 'invoices',
    label: 'الفواتير والمحاسبة المتكاملة',
    shortLabel: 'الفواتير',
    description: 'مركز موحد للفواتير والمستندات ودليل الحسابات والقيود والسندات',
    mobilePrimary: true,
  },
  {
    id: 'accounting',
    label: 'المحاسبة والمالية',
    shortLabel: 'المحاسبة',
    description: 'دليل الحسابات وفاحص القيد المزدوج والخزينة',
    mobilePrimary: true,
  },
  {
    id: 'inventory',
    label: 'المخزون والمنتجات',
    shortLabel: 'المخزون',
    description: 'المستودعات والمتغيرات ووحدات القياس والباركود',
    mobilePrimary: true,
  },
  {
    id: 'contacts',
    label: 'العملاء والموردون',
    shortLabel: 'العلاقات',
    description: 'إدارة العملاء والموردين ومتابعة الديون البسيطة',
  },
  {
    id: 'reports',
    label: 'التقارير والتحليلات',
    shortLabel: 'التقارير',
    description: 'القوائم المالية ومؤشرات الأداء وذكاء الأعمال',
  },
  {
    id: 'organization',
    label: 'الشركات والموظفون',
    shortLabel: 'الشركات',
    description: 'الشركات والفروع والصلاحيات والحماية والتدقيق',
  },
  {
    id: 'account',
    label: 'الحساب الإلزامي والدخول',
    shortLabel: 'الحساب',
    description: 'آلية ربط الحساب الإلزامي وحماية الدخول عبر Google',
  },
  {
    id: 'settings',
    label: 'الإعدادات ودليل التطبيق',
    shortLabel: 'الإعدادات',
    description: 'الوضع الداكن والفاتح والتخصيص والشرح الكامل',
  },
];

export const MODULE_GROUPS: Array<{ id: ModuleGroupId | 'all'; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'core', label: 'التأسيس' },
  { id: 'accounting', label: 'المحاسبة' },
  { id: 'commerce', label: 'المبيعات والفواتير' },
  { id: 'inventory', label: 'المخزون' },
  { id: 'finance', label: 'الخزينة والعملات' },
  { id: 'analytics', label: 'التقارير' },
  { id: 'security', label: 'الإدارة والحماية' },
];
