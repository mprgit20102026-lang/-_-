export type PageId =
  | 'dashboard'
  | 'invoices'
  | 'accounting'
  | 'inventory'
  | 'contacts'
  | 'reports'
  | 'organization'
  | 'account'
  | 'settings';

export type ModuleGroupId =
  | 'core'
  | 'accounting'
  | 'commerce'
  | 'inventory'
  | 'finance'
  | 'analytics'
  | 'security';

export type PhaseNumber = 1 | 2 | 3 | 4 | 5;

export type BusinessActivityId =
  | 'trade'
  | 'services'
  | 'manufacturing'
  | 'contracting'
  | 'pharmacy';

export type ThemeMode = 'dark' | 'light';
export type NumeralStyle = 'western' | 'eastern';
export type MotionLevel = 'rich' | 'balanced' | 'calm';
export type LayoutDensity = 'comfortable' | 'compact';

export interface WorkspacePreferences {
  companyName: string;
  branchName: string;
  activity: BusinessActivityId;
  currencyCode: string;
  theme: ThemeMode;
  numeralStyle: NumeralStyle;
  motionLevel: MotionLevel;
  density: LayoutDensity;
  requireAccountPreview: boolean;
}

export interface ErpModuleDefinition {
  id: string;
  number: number;
  title: string;
  summary: string;
  group: ModuleGroupId;
  targetPage: PageId;
  plannedPhase: PhaseNumber;
  phaseNote: string;
  keywords: string[];
}

export interface NavItem {
  id: PageId;
  label: string;
  shortLabel: string;
  description: string;
  mobilePrimary?: boolean;
}

export interface CurrencyDefinition {
  code: string;
  name: string;
  symbol: string;
  region: string;
  minorUnits: number;
}

export interface BusinessActivityDefinition {
  id: BusinessActivityId;
  title: string;
  subtitle: string;
  dashboardHeadline: string;
  focusMetrics: Array<{
    id: string;
    label: string;
    note: string;
  }>;
  priorityModules: string[];
}

export interface JournalLineInput {
  id: string;
  accountCode: string;
  accountName: string;
  debit: string;
  credit: string;
}

export interface JournalValidationResult {
  isBalanced: boolean;
  totalDebit: number;
  totalCredit: number;
  difference: number;
  validLinesCount: number;
  errors: string[];
}

export interface InvoiceTemplateStyle {
  id: string;
  name: string;
  description: string;
  paper: string;
  accentHex: string;
  headerStyle: 'royal' | 'gold' | 'minimal' | 'classic';
}

export interface RolePermissionRow {
  role: string;
  scope: string;
  invoices: string;
  accounting: string;
  inventory: string;
  approvals: string;
  settings: string;
}

export interface PlatformTarget {
  id: string;
  name: string;
  technology: string;
  output: string;
  status: string;
}

export interface PhaseMilestone {
  phase: PhaseNumber;
  title: string;
  summary: string;
  isCurrent: boolean;
}

/* ============================================================
   UNIFIED FIRESTORE ERP ENTITY TYPES
   ============================================================ */

export type AccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
export type AccountNature = 'debit' | 'credit';
export type ContactType = 'customer' | 'supplier' | 'both';

export type DocumentType =
  | 'sales_invoice'
  | 'purchase_invoice'
  | 'quote'
  | 'sales_order'
  | 'purchase_order'
  | 'credit_note'
  | 'debit_note'
  | 'admin_doc';

export type DocumentStatus =
  | 'draft'
  | 'issued'
  | 'partial'
  | 'paid'
  | 'converted'
  | 'cancelled';

export type VoucherType = 'receipt' | 'payment';
export type JournalSourceType =
  | 'manual'
  | 'document'
  | 'voucher'
  | 'closing'
  | 'reversal'
  | 'opening';

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  activeCompanyId: string;
}

export interface CompanyRecord {
  id: string;
  ownerUid: string;
  name: string;
  branchName: string;
  activity: BusinessActivityId;
  currencyCode: string;
  taxRate: number;
  invoicePrefix: string;
  nextDocNumber: number;
  nextVoucherNumber: number;
  nextJournalNumber: number;
  fiscalYear: string;
  taxId?: string;
  address?: string;
  phone?: string;
  defaultTemplateId?: string;
  lastBackupAt?: string;
}

export interface AccountRecord {
  id: string;
  companyId: string;
  ownerUid: string;
  code: string;
  name: string;
  type: AccountType;
  nature: AccountNature;
  parentCode?: string;
  isSystem: boolean;
  isCashOrBank: boolean;
  openingBalance: number;
  balance: number;
}

export interface ContactRecord {
  id: string;
  companyId: string;
  ownerUid: string;
  type: ContactType;
  name: string;
  phone?: string;
  email?: string;
  taxId?: string;
  address?: string;
  creditLimit: number;
  openingBalance: number;
  balance: number;
  notes?: string;
}

export interface ProductRecord {
  id: string;
  companyId: string;
  ownerUid: string;
  sku?: string;
  barcode?: string;
  name: string;
  unit: string;
  category?: string;
  salePrice: number;
  costPrice: number;
  stockQty: number;
  reorderLevel: number;
  trackInventory: boolean;
}

export interface DocumentLine {
  id: string;
  productId?: string;
  description: string;
  unit: string;
  qty: number;
  unitPrice: number;
  unitCost: number;
  discount: number;
  lineTotal: number;
  trackInventory?: boolean;
}

export interface CommercialDocumentRecord {
  id: string;
  companyId: string;
  ownerUid: string;
  docType: DocumentType;
  docNumber: string;
  date: string;
  dueDate?: string;
  status: DocumentStatus;
  contactId?: string;
  contactName?: string;
  contactTaxId?: string;
  currencyCode: string;
  taxRate: number;
  discountAmount: number;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  templateId?: string;
  paymentMethod?: string;
  treasuryAccountId?: string;
  notes?: string;
  terms?: string;
  lines: DocumentLine[];
  idempotencyKey: string;
  linkedJournalId?: string;
  convertedFromDocId?: string;
}

export interface VoucherRecord {
  id: string;
  companyId: string;
  ownerUid: string;
  voucherType: VoucherType;
  voucherNumber: string;
  date: string;
  amount: number;
  currencyCode: string;
  paymentMethod?: string;
  treasuryAccountId: string;
  treasuryAccountName: string;
  counterAccountId: string;
  counterAccountName: string;
  contactId?: string;
  contactName?: string;
  linkedDocId?: string;
  linkedDocNumber?: string;
  memo?: string;
  status: 'posted' | 'reversed';
  idempotencyKey: string;
  linkedJournalId: string;
  reversalOfId?: string;
}

export interface JournalLineRecord {
  accountId: string;
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
  memo?: string;
}

export interface JournalEntryRecord {
  id: string;
  companyId: string;
  ownerUid: string;
  entryNumber: string;
  date: string;
  memo?: string;
  sourceType: JournalSourceType;
  sourceId?: string;
  idempotencyKey: string;
  lines: JournalLineRecord[];
  totalDebit: number;
  totalCredit: number;
  status: 'posted' | 'reversed';
  reversalOfId?: string;
  reversedByEntryId?: string;
}

export interface AuditLogRecord {
  id: string;
  companyId: string;
  ownerUid: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  actorEmail?: string;
  createdAtIso?: string;
}

export interface ErpWorkspaceData {
  company: CompanyRecord | null;
  accounts: AccountRecord[];
  contacts: ContactRecord[];
  products: ProductRecord[];
  documents: CommercialDocumentRecord[];
  vouchers: VoucherRecord[];
  journalEntries: JournalEntryRecord[];
  auditLogs: AuditLogRecord[];
}
