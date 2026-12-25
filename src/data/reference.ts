import type {
  BusinessActivityDefinition,
  CurrencyDefinition,
  InvoiceTemplateStyle,
  PhaseMilestone,
  PlatformTarget,
  RolePermissionRow,
} from '../types/erp';

export const CURRENCIES: CurrencyDefinition[] = [
  { code: 'SAR', name: 'ريال سعودي', symbol: 'ر.س', region: 'الخليج العربي', minorUnits: 2 },
  { code: 'AED', name: 'درهم إماراتي', symbol: 'د.إ', region: 'الخليج العربي', minorUnits: 2 },
  { code: 'KWD', name: 'دينار كويتي', symbol: 'د.ك', region: 'الخليج العربي', minorUnits: 3 },
  { code: 'QAR', name: 'ريال قطري', symbol: 'ر.ق', region: 'الخليج العربي', minorUnits: 2 },
  { code: 'BHD', name: 'دينار بحريني', symbol: 'د.ب', region: 'الخليج العربي', minorUnits: 3 },
  { code: 'OMR', name: 'ريال عماني', symbol: 'ر.ع', region: 'الخليج العربي', minorUnits: 3 },
  { code: 'EGP', name: 'جنيه مصري', symbol: 'ج.م', region: 'الشرق الأوسط', minorUnits: 2 },
  { code: 'JOD', name: 'دينار أردني', symbol: 'د.أ', region: 'الشرق الأوسط', minorUnits: 3 },
  { code: 'IQD', name: 'دينار عراقي', symbol: 'د.ع', region: 'الشرق الأوسط', minorUnits: 0 },
  { code: 'SYP', name: 'ليرة سورية', symbol: 'ل.س', region: 'الشرق الأوسط', minorUnits: 2 },
  { code: 'LBP', name: 'ليرة لبنانية', symbol: 'ل.ل', region: 'الشرق الأوسط', minorUnits: 2 },
  { code: 'MAD', name: 'درهم مغربي', symbol: 'د.م', region: 'شمال أفريقيا', minorUnits: 2 },
  { code: 'TND', name: 'دينار تونسي', symbol: 'د.ت', region: 'شمال أفريقيا', minorUnits: 3 },
  { code: 'DZD', name: 'دينار جزائري', symbol: 'د.ج', region: 'شمال أفريقيا', minorUnits: 2 },
  { code: 'TRY', name: 'ليرة تركية', symbol: 'ل.ت', region: 'عالمية وإقليمية', minorUnits: 2 },
  { code: 'USD', name: 'دولار أمريكي', symbol: '$', region: 'عالمية', minorUnits: 2 },
  { code: 'EUR', name: 'يورو أوروبي', symbol: '€', region: 'عالمية', minorUnits: 2 },
  { code: 'GBP', name: 'جنيه إسترليني', symbol: '£', region: 'عالمية', minorUnits: 2 },
];

export const BUSINESS_ACTIVITIES: BusinessActivityDefinition[] = [
  {
    id: 'trade',
    title: 'التجارة والتوزيع',
    subtitle: 'بيع بالجملة والتجزئة وتعدد المستودعات والباركود',
    dashboardHeadline: 'إدارة المبيعات اليومية وحركة المخزون وتحصيل الذمم من شاشة واحدة',
    focusMetrics: [
      { id: 'sales', label: 'صافي المبيعات', note: 'بانتظار فواتير البيع المرحلة' },
      { id: 'inventory', label: 'قيمة المخزون', note: 'بانتظار أرصدة المستودعات' },
      { id: 'receivables', label: 'ذمم العملاء', note: 'بانتظار العمليات الآجلة' },
      { id: 'cash', label: 'السيولة النقدية والبنكية', note: 'بانتظار ربط الصناديق والبنوك' },
    ],
    priorityModules: ['invoices-documents', 'inventory-warehouses', 'barcode-qr', 'debts-tracking'],
  },
  {
    id: 'services',
    title: 'الخدمات والاستشارات',
    subtitle: 'عروض الأسعار والعقود والفوترة الدورية والمصروفات',
    dashboardHeadline: 'تنظيم عروض الأسعار والعقود والتحصيل وتتبع ربحية المشاريع بدقة',
    focusMetrics: [
      { id: 'billed', label: 'إجمالي الفوترة', note: 'بانتظار إصدار الفواتير' },
      { id: 'quotes', label: 'عروض الأسعار المفتوحة', note: 'بانتظار إنشاء عروض جديدة' },
      { id: 'expenses', label: 'المصروفات التشغيلية', note: 'بانتظار تسجيل المصروفات' },
      { id: 'net', label: 'صافي التدفق النقدي', note: 'بانتظار سندات القبض والصرف' },
    ],
    priorityModules: ['sales-cycle', 'invoice-designer', 'customers-crm', 'revenues-expenses-budgets'],
  },
  {
    id: 'manufacturing',
    title: 'التصنيع والإنتاج',
    subtitle: 'المواد الأولية والمنتجات التامة وتكاليف الإنتاج',
    dashboardHeadline: 'ضبط تكلفة الوحدة وحركة الخامات والمستودعات والقيود المحاسبية المترابطة',
    focusMetrics: [
      { id: 'materials', label: 'مخزون المواد الأولية', note: 'بانتظار تسجيل الخامات' },
      { id: 'finished', label: 'المنتج التام', note: 'بانتظار أوامر الإدخال' },
      { id: 'cost', label: 'تكلفة المبيعات', note: 'بانتظار قيود التكلفة' },
      { id: 'suppliers', label: 'التزامات الموردين', note: 'بانتظار فواتير الشراء' },
    ],
    priorityModules: ['inventory-warehouses', 'products-variants', 'purchases-cycle', 'double-entry-erp'],
  },
  {
    id: 'contracting',
    title: 'المقاولات والمشاريع',
    subtitle: 'المستخلصات والميزانيات التقديرية ومتابعة الموردين',
    dashboardHeadline: 'مراقبة موازنات المشاريع والذمم والمستخلصات دون تكرار الإدخال المحاسبي',
    focusMetrics: [
      { id: 'budget', label: 'الميزانية المعتمدة', note: 'بانتظار تعريف الموازنات' },
      { id: 'actual', label: 'المنصرف الفعلي', note: 'بانتظار تسجيل الصرف' },
      { id: 'claims', label: 'مستخلصات قيد التحصيل', note: 'بانتظار فواتير المشاريع' },
      { id: 'commitments', label: 'مستحقات المقاولين والموردين', note: 'بانتظار أوامر التوريد' },
    ],
    priorityModules: ['revenues-expenses-budgets', 'suppliers-management', 'double-entry-erp', 'reports-bi'],
  },
  {
    id: 'pharmacy',
    title: 'الأنشطة الدقيقة والدفع السريع',
    subtitle: 'متغيرات الأصناف والباركود والجرد المستمر والفوترة الفورية',
    dashboardHeadline: 'سرعة عالية في إصدار الفواتير ومتابعة الدفعات والتنبيهات والمخزون الدقيق',
    focusMetrics: [
      { id: 'daily', label: 'فواتير اليوم', note: 'بانتظار بدء الفوترة' },
      { id: 'alerts', label: 'تنبيهات النواقص', note: 'بانتظار تعريف حد الطلب' },
      { id: 'items', label: 'الأصناف المعرّفة', note: 'بانتظار إضافة المنتجات' },
      { id: 'drawer', label: 'رصيد الصندوق', note: 'بانتظار ربط الوردية والصندوق' },
    ],
    priorityModules: ['barcode-qr', 'products-variants', 'inventory-warehouses', 'invoices-documents'],
  },
];

export const INVOICE_TEMPLATES: InvoiceTemplateStyle[] = [
  {
    id: 'royal-executive',
    name: 'الملكي التنفيذي',
    description: 'ترويسة كحلية فاخرة بخط ذهبي دقيق وتقسيم واضح للضريبة والإجمالي.',
    paper: 'قياسي للطباعة والملفات الرقمية',
    accentHex: '#cfa648',
    headerStyle: 'royal',
  },
  {
    id: 'gold-signature',
    name: 'التوقيع الذهبي',
    description: 'مظهر متوازن يبرز شعار الشركة والتفاصيل الضريبية في إطار معدني هادئ.',
    paper: 'مناسب للشركات والوكالات',
    accentHex: '#e5c676',
    headerStyle: 'gold',
  },
  {
    id: 'minimal-silver',
    name: 'الفضي المعاصر',
    description: 'خطوط بسيطة ومساحات مريحة للقراءة مع إبراز الأرقام في جدول متراص.',
    paper: 'مناسب للخدمات والاستشارات',
    accentHex: '#cbd5e1',
    headerStyle: 'minimal',
  },
  {
    id: 'classic-ledger',
    name: 'الكلاسيكي المحاسبي',
    description: 'تصميم عملي موفر للحبر مخصص للطباعة اليومية المكثفة والفواتير الطويلة.',
    paper: 'يدعم الطباعة الحرارية والمكتبية',
    accentHex: '#2f68f5',
    headerStyle: 'classic',
  },
];

export const CHART_OF_ACCOUNTS_BLUEPRINT = [
  {
    code: '1',
    name: 'الأصول',
    nature: 'مدين',
    children: [
      { code: '11', name: 'الأصول المتداولة (الصناديق، البنوك، العملاء، المخزون)' },
      { code: '12', name: 'الأصول غير المتداولة (المعدات، العقارات، البرمجيات)' },
    ],
  },
  {
    code: '2',
    name: 'الخصوم والالتزامات',
    nature: 'دائن',
    children: [
      { code: '21', name: 'الخصوم المتداولة (الموردون، الضرائب المستحقة، المصروفات المستحقة)' },
      { code: '22', name: 'الخصوم طويلة الأجل (التمويلات والقروض)' },
    ],
  },
  {
    code: '3',
    name: 'حقوق الملكية',
    nature: 'دائن',
    children: [
      { code: '31', name: 'رأس المال والاحتياطيات' },
      { code: '32', name: 'الأرباح المبقاة ونتائج الفترات' },
    ],
  },
  {
    code: '4',
    name: 'الإيرادات',
    nature: 'دائن',
    children: [
      { code: '41', name: 'إيرادات المبيعات والخدمات الرئيسية' },
      { code: '42', name: 'إيرادات أخرى ومكاسب فروق عملة' },
    ],
  },
  {
    code: '5',
    name: 'المصروفات والتكاليف',
    nature: 'مدين',
    children: [
      { code: '51', name: 'تكلفة البضاعة المباعة والخدمات' },
      { code: '52', name: 'المصروفات التشغيلية والإدارية والرواتب' },
    ],
  },
];

export const RBAC_MATRIX: RolePermissionRow[] = [
  {
    role: 'المدير الرئيسي',
    scope: 'جميع الشركات والفروع',
    invoices: 'إدارة كاملة',
    accounting: 'اعتماد وعكس',
    inventory: 'إدارة كاملة',
    approvals: 'اعتماد نهائي',
    settings: 'إدارة كاملة',
  },
  {
    role: 'مدير مالي / محاسب رئيسي',
    scope: 'شركة محددة',
    invoices: 'مراجعة وإصدار',
    accounting: 'إعداد وترحيل',
    inventory: 'اطلاع وتقييم',
    approvals: 'اعتماد مالي',
    settings: 'العملات والحسابات',
  },
  {
    role: 'مسؤول مبيعات',
    scope: 'فرع محدد',
    invoices: 'إنشاء مسودات',
    accounting: 'غير متاح',
    inventory: 'اطلاع على المتاح',
    approvals: 'رفع طلب فقط',
    settings: 'غير متاح',
  },
  {
    role: 'أمين مستودع',
    scope: 'مستودع محدد',
    invoices: 'أذون صرف واستلام',
    accounting: 'غير متاح',
    inventory: 'جرد وتحويل',
    approvals: 'تأكيد استلام',
    settings: 'غير متاح',
  },
  {
    role: 'مدقق داخلي',
    scope: 'قراءة شاملة',
    invoices: 'اطلاع فقط',
    accounting: 'اطلاع وسجل تدقيق',
    inventory: 'اطلاع فقط',
    approvals: 'مراجعة دون تعديل',
    settings: 'اطلاع فقط',
  },
];

export const PLATFORM_TARGETS: PlatformTarget[] = [
  {
    id: 'web',
    name: 'تطبيق الويب المتجاوب',
    technology: 'React وTypeScript وTailwind CSS',
    output: 'واجهة موحدة قابلة للتثبيت',
    status: 'منفذ في المرحلة الأولى',
  },
  {
    id: 'android',
    name: 'نظام أندرويد',
    technology: 'حزمة Capacitor المشتركة',
    output: 'حزمة تثبيت مستقلة للهاتف والجهاز اللوحي',
    status: 'مخطط في المرحلة الخامسة',
  },
  {
    id: 'ios',
    name: 'نظام آيفون وآيباد',
    technology: 'حزمة Capacitor المشتركة',
    output: 'تطبيق مستقل متكيف مع الشاشات الصغيرة والكبيرة',
    status: 'مخطط في المرحلة الخامسة',
  },
  {
    id: 'windows',
    name: 'نظام ويندوز',
    technology: 'حزمة Tauri المكتبية الخفيفة',
    output: 'برنامج مكتبي سريع بقاعدة محلية',
    status: 'مخطط في المرحلة الخامسة',
  },
  {
    id: 'macos-linux',
    name: 'أنظمة ماك ولينكس',
    technology: 'حزمة Tauri المكتبية الخفيفة',
    output: 'بناء موحد للأجهزة المكتبية',
    status: 'مخطط في المرحلة الخامسة',
  },
];

export const PHASE_MILESTONES: PhaseMilestone[] = [
  {
    phase: 1,
    title: 'التأسيس والهوية والواجهات',
    summary: 'هيكل المشروع، نظام التصميم الملكي، التوجيه العربي الكامل، التجاوب، والاختبارات الأساسية وتجهيز GitHub.',
    isCurrent: true,
  },
  {
    phase: 2,
    title: 'البيانات والمصادقة والصلاحيات',
    summary: 'قاعدة البيانات المحلية والسحابية، تسجيل الدخول عبر Google، تعدد الشركات والفروع، وإدارة الأدوار والجلسات.',
    isCurrent: false,
  },
  {
    phase: 3,
    title: 'النواة المحاسبية المزدوجة',
    summary: 'دليل الحسابات الفعلي، القيود التلقائية والدورية، العكس المحاسبي، الصناديق والبنوك، ودفتر الأستاذ.',
    isCurrent: false,
  },
  {
    phase: 4,
    title: 'المبيعات والمشتريات والمخزون',
    summary: 'الفواتير وعروض الأسعار، مصمم الفواتير، العملاء والموردون، الديون، المستودعات، والباركود ورمز الاستجابة السريعة.',
    isCurrent: false,
  },
  {
    phase: 5,
    title: 'التقارير والعملات والحزم النهائية',
    summary: 'ذكاء الأعمال، أسعار الصرف الحية، النسخ الاحتياطي عبر Google Drive، وحزم الهاتف والحاسوب المكتبي.',
    isCurrent: false,
  },
];
