import type {
  AccountNature,
  AccountRecord,
  AccountType,
  CommercialDocumentRecord,
  DocumentLine,
  DocumentType,
  JournalEntryRecord,
  JournalLineRecord,
  VoucherRecord,
  VoucherType,
} from '../types/erp';

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function makeSafeId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 9)}`;
  return `${prefix}_${random}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function makeIdempotencyKey(scope: string, uniqueToken: string): string {
  const cleanScope = scope.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  const cleanToken = uniqueToken.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return `idem_${cleanScope}_${cleanToken}`;
}

export interface DefaultAccountBlueprint {
  id: string;
  code: string;
  name: string;
  type: AccountType;
  nature: AccountNature;
  parentCode: string;
  isSystem: boolean;
  isCashOrBank: boolean;
}

export const SYSTEM_ACCOUNT_IDS = {
  cash: 'acc_1101',
  bank: 'acc_1102',
  receivables: 'acc_1103',
  inventory: 'acc_1104',
  vatInput: 'acc_1105',
  payables: 'acc_2101',
  vatOutput: 'acc_2102',
  capital: 'acc_3101',
  retainedEarnings: 'acc_3201',
  salesRevenue: 'acc_4101',
  otherRevenue: 'acc_4201',
  salesReturns: 'acc_4102',
  cogs: 'acc_5101',
  operatingExpense: 'acc_5201',
  salaries: 'acc_5202',
  rent: 'acc_5203',
  utilities: 'acc_5204',
  purchaseDiscounts: 'acc_5102',
} as const;

export const DEFAULT_CHART_OF_ACCOUNTS: DefaultAccountBlueprint[] = [
  { id: SYSTEM_ACCOUNT_IDS.cash, code: '1101', name: 'الصندوق الرئيسي', type: 'asset', nature: 'debit', parentCode: '11', isSystem: true, isCashOrBank: true },
  { id: SYSTEM_ACCOUNT_IDS.bank, code: '1102', name: 'الحساب البنكي الرئيسي', type: 'asset', nature: 'debit', parentCode: '11', isSystem: true, isCashOrBank: true },
  { id: SYSTEM_ACCOUNT_IDS.receivables, code: '1103', name: 'ذمم العملاء (المدينون)', type: 'asset', nature: 'debit', parentCode: '11', isSystem: true, isCashOrBank: false },
  { id: SYSTEM_ACCOUNT_IDS.inventory, code: '1104', name: 'المخزون السلعي', type: 'asset', nature: 'debit', parentCode: '11', isSystem: true, isCashOrBank: false },
  { id: SYSTEM_ACCOUNT_IDS.vatInput, code: '1105', name: 'ضريبة المدخلات (المشتريات)', type: 'asset', nature: 'debit', parentCode: '11', isSystem: true, isCashOrBank: false },
  { id: SYSTEM_ACCOUNT_IDS.payables, code: '2101', name: 'ذمم الموردين (الدائنون)', type: 'liability', nature: 'credit', parentCode: '21', isSystem: true, isCashOrBank: false },
  { id: SYSTEM_ACCOUNT_IDS.vatOutput, code: '2102', name: 'ضريبة المخرجات المستحقة', type: 'liability', nature: 'credit', parentCode: '21', isSystem: true, isCashOrBank: false },
  { id: SYSTEM_ACCOUNT_IDS.capital, code: '3101', name: 'رأس المال', type: 'equity', nature: 'credit', parentCode: '31', isSystem: true, isCashOrBank: false },
  { id: SYSTEM_ACCOUNT_IDS.retainedEarnings, code: '3201', name: 'الأرباح المبقاة ونتائج الفترات', type: 'equity', nature: 'credit', parentCode: '32', isSystem: true, isCashOrBank: false },
  { id: SYSTEM_ACCOUNT_IDS.salesRevenue, code: '4101', name: 'إيرادات المبيعات والخدمات', type: 'revenue', nature: 'credit', parentCode: '41', isSystem: true, isCashOrBank: false },
  { id: SYSTEM_ACCOUNT_IDS.salesReturns, code: '4102', name: 'مردودات وإشعارات المبيعات الدائنة', type: 'revenue', nature: 'debit', parentCode: '41', isSystem: true, isCashOrBank: false },
  { id: SYSTEM_ACCOUNT_IDS.otherRevenue, code: '4201', name: 'إيرادات أخرى', type: 'revenue', nature: 'credit', parentCode: '42', isSystem: true, isCashOrBank: false },
  { id: SYSTEM_ACCOUNT_IDS.cogs, code: '5101', name: 'تكلفة البضاعة المباعة', type: 'expense', nature: 'debit', parentCode: '51', isSystem: true, isCashOrBank: false },
  { id: SYSTEM_ACCOUNT_IDS.purchaseDiscounts, code: '5102', name: 'مردودات وإشعارات المشتريات المدينة', type: 'expense', nature: 'credit', parentCode: '51', isSystem: true, isCashOrBank: false },
  { id: SYSTEM_ACCOUNT_IDS.operatingExpense, code: '5201', name: 'مصروفات تشغيلية وإدارية عامة', type: 'expense', nature: 'debit', parentCode: '52', isSystem: true, isCashOrBank: false },
  { id: SYSTEM_ACCOUNT_IDS.salaries, code: '5202', name: 'الرواتب والأجور', type: 'expense', nature: 'debit', parentCode: '52', isSystem: true, isCashOrBank: false },
  { id: SYSTEM_ACCOUNT_IDS.rent, code: '5203', name: 'الإيجارات', type: 'expense', nature: 'debit', parentCode: '52', isSystem: true, isCashOrBank: false },
  { id: SYSTEM_ACCOUNT_IDS.utilities, code: '5204', name: 'الكهرباء والماء والاتصالات', type: 'expense', nature: 'debit', parentCode: '52', isSystem: true, isCashOrBank: false },
];

export interface DocumentTypeMeta {
  id: DocumentType;
  label: string;
  shortLabel: string;
  prefix: string;
  postsAccounting: boolean;
  inventoryDirection: -1 | 0 | 1;
  contactSide: 'customer' | 'supplier' | 'any';
  description: string;
}

export const DOCUMENT_TYPE_META: Record<DocumentType, DocumentTypeMeta> = {
  sales_invoice: {
    id: 'sales_invoice',
    label: 'فاتورة مبيعات',
    shortLabel: 'مبيعات',
    prefix: 'INV',
    postsAccounting: true,
    inventoryDirection: -1,
    contactSide: 'customer',
    description: 'تؤثر تلقائياً في العميل والإيرادات والضريبة والمخزون وتكلفة المبيعات.',
  },
  purchase_invoice: {
    id: 'purchase_invoice',
    label: 'فاتورة مشتريات',
    shortLabel: 'مشتريات',
    prefix: 'PUR',
    postsAccounting: true,
    inventoryDirection: 1,
    contactSide: 'supplier',
    description: 'تؤثر تلقائياً في المورد والمخزون والضريبة وتحدّث التكلفة.',
  },
  quote: {
    id: 'quote',
    label: 'عرض سعر',
    shortLabel: 'عرض سعر',
    prefix: 'QUT',
    postsAccounting: false,
    inventoryDirection: 0,
    contactSide: 'customer',
    description: 'عرض تجاري قابل للتحويل الفوري إلى فاتورة مبيعات دون إعادة إدخال.',
  },
  sales_order: {
    id: 'sales_order',
    label: 'أمر بيع',
    shortLabel: 'أمر بيع',
    prefix: 'SO',
    postsAccounting: false,
    inventoryDirection: 0,
    contactSide: 'customer',
    description: 'تثبيت طلب العميل تمهيداً لإصدار فاتورة المبيعات.',
  },
  purchase_order: {
    id: 'purchase_order',
    label: 'أمر شراء',
    shortLabel: 'أمر شراء',
    prefix: 'PO',
    postsAccounting: false,
    inventoryDirection: 0,
    contactSide: 'supplier',
    description: 'طلب توريد للمورد قابل للتحويل إلى فاتورة مشتريات.',
  },
  credit_note: {
    id: 'credit_note',
    label: 'إشعار دائن (مرتجع بيع)',
    shortLabel: 'إشعار دائن',
    prefix: 'CN',
    postsAccounting: true,
    inventoryDirection: 1,
    contactSide: 'customer',
    description: 'يخفض ذمة العميل ويعكس الإيراد والضريبة ويعيد الكمية للمخزون.',
  },
  debit_note: {
    id: 'debit_note',
    label: 'إشعار مدين (مرتجع شراء)',
    shortLabel: 'إشعار مدين',
    prefix: 'DN',
    postsAccounting: true,
    inventoryDirection: -1,
    contactSide: 'supplier',
    description: 'يخفض التزام المورد ويعكس المخزون والضريبة.',
  },
  admin_doc: {
    id: 'admin_doc',
    label: 'مستند إداري وتجاري',
    shortLabel: 'إداري',
    prefix: 'DOC',
    postsAccounting: false,
    inventoryDirection: 0,
    contactSide: 'any',
    description: 'خطابات، محاضر تسليم، عقود مبسطة، أو إشعارات رسمية قابلة للطباعة.',
  },
};

export function computeDocumentTotals(
  rawLines: DocumentLine[],
  taxRatePercent: number,
  extraDiscount: number,
): {
  lines: DocumentLine[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  totalCost: number;
} {
  const safeTaxRate = Math.max(0, Math.min(100, Number.isFinite(taxRatePercent) ? taxRatePercent : 0));
  const lines = rawLines.map((line) => {
    const qty = Math.max(0, Number.isFinite(line.qty) ? line.qty : 0);
    const unitPrice = Math.max(0, Number.isFinite(line.unitPrice) ? line.unitPrice : 0);
    const unitCost = Math.max(0, Number.isFinite(line.unitCost) ? line.unitCost : 0);
    const lineGross = qty * unitPrice;
    const discount = Math.max(0, Math.min(lineGross, Number.isFinite(line.discount) ? line.discount : 0));
    return {
      ...line,
      qty,
      unitPrice,
      unitCost,
      discount,
      lineTotal: roundMoney(lineGross - discount),
    };
  });

  const subtotal = roundMoney(lines.reduce((acc, l) => acc + l.lineTotal, 0));
  const safeExtraDiscount = Math.max(0, Math.min(subtotal, Number.isFinite(extraDiscount) ? extraDiscount : 0));
  const taxableBase = roundMoney(subtotal - safeExtraDiscount);
  const taxAmount = roundMoney(taxableBase * (safeTaxRate / 100));
  const totalAmount = roundMoney(taxableBase + taxAmount);
  const totalCost = roundMoney(
    lines.reduce((acc, l) => acc + (l.trackInventory ? l.qty * l.unitCost : 0), 0),
  );

  return {
    lines,
    subtotal,
    discountAmount: roundMoney(safeExtraDiscount),
    taxAmount,
    totalAmount,
    totalCost,
  };
}

export function computeAccountBalanceDelta(nature: AccountNature, debit: number, credit: number): number {
  const delta = nature === 'debit' ? debit - credit : credit - debit;
  return roundMoney(delta);
}

function getAccountRef(accounts: AccountRecord[], id: string, fallbackCode: string, fallbackName: string) {
  const found = accounts.find((a) => a.id === id);
  return {
    accountId: found?.id ?? id,
    accountCode: found?.code ?? fallbackCode,
    accountName: found?.name ?? fallbackName,
  };
}

export function buildDocumentJournalLines(params: {
  docType: DocumentType;
  docNumber: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paidNow: number;
  totalCost: number;
  accounts: AccountRecord[];
  treasuryAccountId?: string;
}): {
  lines: JournalLineRecord[];
  totalDebit: number;
  totalCredit: number;
  contactBalanceDelta: number; // +ve increases customer receivable / supplier payable
} | null {
  const { docType, docNumber, subtotal, discountAmount, taxAmount, totalAmount, paidNow, totalCost, accounts, treasuryAccountId } = params;
  const meta = DOCUMENT_TYPE_META[docType];
  if (!meta.postsAccounting || totalAmount <= 0) {
    return null;
  }

  const netBeforeTax = roundMoney(subtotal - discountAmount);
  const clampedPaid = roundMoney(Math.max(0, Math.min(totalAmount, paidNow)));
  const remaining = roundMoney(totalAmount - clampedPaid);
  const lines: JournalLineRecord[] = [];

  const cashOrBank = getAccountRef(
    accounts,
    treasuryAccountId || SYSTEM_ACCOUNT_IDS.cash,
    '1101',
    'الصندوق الرئيسي',
  );
  const ar = getAccountRef(accounts, SYSTEM_ACCOUNT_IDS.receivables, '1103', 'ذمم العملاء (المدينون)');
  const ap = getAccountRef(accounts, SYSTEM_ACCOUNT_IDS.payables, '2101', 'ذمم الموردين (الدائنون)');
  const inv = getAccountRef(accounts, SYSTEM_ACCOUNT_IDS.inventory, '1104', 'المخزون السلعي');
  const vatOut = getAccountRef(accounts, SYSTEM_ACCOUNT_IDS.vatOutput, '2102', 'ضريبة المخرجات المستحقة');
  const vatIn = getAccountRef(accounts, SYSTEM_ACCOUNT_IDS.vatInput, '1105', 'ضريبة المدخلات (المشتريات)');
  const rev = getAccountRef(accounts, SYSTEM_ACCOUNT_IDS.salesRevenue, '4101', 'إيرادات المبيعات والخدمات');
  const salesRet = getAccountRef(accounts, SYSTEM_ACCOUNT_IDS.salesReturns, '4102', 'مردودات وإشعارات المبيعات الدائنة');
  const purRet = getAccountRef(accounts, SYSTEM_ACCOUNT_IDS.purchaseDiscounts, '5102', 'مردودات وإشعارات المشتريات المدينة');
  const cogs = getAccountRef(accounts, SYSTEM_ACCOUNT_IDS.cogs, '5101', 'تكلفة البضاعة المباعة');

  let contactBalanceDelta = 0;

  if (docType === 'sales_invoice') {
    if (clampedPaid > 0) {
      lines.push({ ...cashOrBank, debit: clampedPaid, credit: 0, memo: `تحصيل فاتورة ${docNumber}` });
    }
    if (remaining > 0) {
      lines.push({ ...ar, debit: remaining, credit: 0, memo: `ذمة عميل فاتورة ${docNumber}` });
      contactBalanceDelta = remaining;
    }
    lines.push({ ...rev, debit: 0, credit: netBeforeTax, memo: `إيراد فاتورة ${docNumber}` });
    if (taxAmount > 0) {
      lines.push({ ...vatOut, debit: 0, credit: taxAmount, memo: `ضريبة مبيعات ${docNumber}` });
    }
    if (totalCost > 0) {
      lines.push({ ...cogs, debit: totalCost, credit: 0, memo: `تكلفة مبيعات ${docNumber}` });
      lines.push({ ...inv, debit: 0, credit: totalCost, memo: `صرف مخزني ${docNumber}` });
    }
  } else if (docType === 'purchase_invoice') {
    lines.push({ ...inv, debit: netBeforeTax, credit: 0, memo: `مشتريات مخزنية ${docNumber}` });
    if (taxAmount > 0) {
      lines.push({ ...vatIn, debit: taxAmount, credit: 0, memo: `ضريبة مشتريات ${docNumber}` });
    }
    if (clampedPaid > 0) {
      lines.push({ ...cashOrBank, debit: 0, credit: clampedPaid, memo: `سداد فاتورة شراء ${docNumber}` });
    }
    if (remaining > 0) {
      lines.push({ ...ap, debit: 0, credit: remaining, memo: `ذمة مورد ${docNumber}` });
      contactBalanceDelta = remaining;
    }
  } else if (docType === 'credit_note') {
    lines.push({ ...salesRet, debit: netBeforeTax, credit: 0, memo: `إشعار دائن ${docNumber}` });
    if (taxAmount > 0) {
      lines.push({ ...vatOut, debit: taxAmount, credit: 0, memo: `عكس ضريبة ${docNumber}` });
    }
    lines.push({ ...ar, debit: 0, credit: totalAmount, memo: `تخفيض ذمة عميل ${docNumber}` });
    contactBalanceDelta = -totalAmount;
    if (totalCost > 0) {
      lines.push({ ...inv, debit: totalCost, credit: 0, memo: `استرجاع للمخزون ${docNumber}` });
      lines.push({ ...cogs, debit: 0, credit: totalCost, memo: `عكس تكلفة مبيعات ${docNumber}` });
    }
  } else if (docType === 'debit_note') {
    lines.push({ ...ap, debit: totalAmount, credit: 0, memo: `تخفيض ذمة مورد ${docNumber}` });
    contactBalanceDelta = -totalAmount;
    lines.push({ ...purRet, debit: 0, credit: netBeforeTax, memo: `إشعار مدين ${docNumber}` });
    if (taxAmount > 0) {
      lines.push({ ...vatIn, debit: 0, credit: taxAmount, memo: `عكس ضريبة مشتريات ${docNumber}` });
    }
  }

  const totalDebit = roundMoney(lines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = roundMoney(lines.reduce((s, l) => s + l.credit, 0));

  if (Math.abs(totalDebit - totalCredit) > 0.001) {
    throw new Error('فشل توليد قيد متوازن للمستند — يرجى مراجعة المبالغ والضريبة.');
  }

  return { lines, totalDebit, totalCredit, contactBalanceDelta: roundMoney(contactBalanceDelta) };
}

export function buildVoucherJournalLines(params: {
  voucherType: VoucherType;
  voucherNumber: string;
  amount: number;
  treasuryAccount: AccountRecord;
  counterAccount: AccountRecord;
  memo?: string;
}): {
  lines: JournalLineRecord[];
  totalDebit: number;
  totalCredit: number;
} {
  const amount = roundMoney(params.amount);
  if (amount <= 0) {
    throw new Error('يجب أن يكون مبلغ السند أكبر من صفر.');
  }
  const label = params.memo?.trim() || `${params.voucherType === 'receipt' ? 'سند قبض' : 'سند صرف'} ${params.voucherNumber}`;
  const lines: JournalLineRecord[] =
    params.voucherType === 'receipt'
      ? [
          { accountId: params.treasuryAccount.id, accountCode: params.treasuryAccount.code, accountName: params.treasuryAccount.name, debit: amount, credit: 0, memo: label },
          { accountId: params.counterAccount.id, accountCode: params.counterAccount.code, accountName: params.counterAccount.name, debit: 0, credit: amount, memo: label },
        ]
      : [
          { accountId: params.counterAccount.id, accountCode: params.counterAccount.code, accountName: params.counterAccount.name, debit: amount, credit: 0, memo: label },
          { accountId: params.treasuryAccount.id, accountCode: params.treasuryAccount.code, accountName: params.treasuryAccount.name, debit: 0, credit: amount, memo: label },
        ];

  return { lines, totalDebit: amount, totalCredit: amount };
}

export function buildReversalJournalLines(entry: JournalEntryRecord): {
  lines: JournalLineRecord[];
  totalDebit: number;
  totalCredit: number;
} {
  const lines = entry.lines.map((line) => ({
    accountId: line.accountId,
    accountCode: line.accountCode,
    accountName: line.accountName,
    debit: roundMoney(line.credit),
    credit: roundMoney(line.debit),
    memo: `عكس قيد ${entry.entryNumber}`,
  }));
  const totalDebit = roundMoney(lines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = roundMoney(lines.reduce((s, l) => s + l.credit, 0));
  return { lines, totalDebit, totalCredit };
}

export interface TrialBalanceRow {
  accountId: string;
  code: string;
  name: string;
  type: AccountType;
  nature: AccountNature;
  debitBalance: number;
  creditBalance: number;
}

export function computeTrialBalance(accounts: AccountRecord[]): {
  rows: TrialBalanceRow[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
} {
  const sorted = [...accounts].sort((a, b) => a.code.localeCompare(b.code));
  const rows: TrialBalanceRow[] = sorted.map((acc) => {
    const signed = acc.nature === 'debit' ? acc.balance : -acc.balance;
    return {
      accountId: acc.id,
      code: acc.code,
      name: acc.name,
      type: acc.type,
      nature: acc.nature,
      debitBalance: signed > 0 ? roundMoney(signed) : 0,
      creditBalance: signed < 0 ? roundMoney(Math.abs(signed)) : 0,
    };
  });
  const totalDebit = roundMoney(rows.reduce((s, r) => s + r.debitBalance, 0));
  const totalCredit = roundMoney(rows.reduce((s, r) => s + r.creditBalance, 0));
  return {
    rows,
    totalDebit,
    totalCredit,
    isBalanced: Math.abs(totalDebit - totalCredit) <= 0.02,
  };
}

export function computeIncomeStatement(accounts: AccountRecord[]) {
  const revenues = accounts
    .filter((a) => a.type === 'revenue')
    .map((a) => ({
      ...a,
      // Credit-nature revenues are positive; debit-nature returns reduce revenue
      effectiveAmount: a.nature === 'credit' ? roundMoney(a.balance) : roundMoney(-a.balance),
    }));
  const expenses = accounts
    .filter((a) => a.type === 'expense')
    .map((a) => ({
      ...a,
      effectiveAmount: a.nature === 'debit' ? roundMoney(a.balance) : roundMoney(-a.balance),
    }));

  const totalRevenue = roundMoney(revenues.reduce((s, a) => s + a.effectiveAmount, 0));
  const totalCogs = roundMoney(
    expenses.filter((a) => a.code.startsWith('51')).reduce((s, a) => s + a.effectiveAmount, 0),
  );
  const grossProfit = roundMoney(totalRevenue - totalCogs);
  const totalOperatingExpenses = roundMoney(
    expenses.filter((a) => !a.code.startsWith('51')).reduce((s, a) => s + a.effectiveAmount, 0),
  );
  const totalExpenses = roundMoney(totalCogs + totalOperatingExpenses);
  const netProfit = roundMoney(totalRevenue - totalExpenses);

  return {
    revenues,
    expenses,
    totalRevenue,
    totalCogs,
    grossProfit,
    totalOperatingExpenses,
    totalExpenses,
    netProfit,
  };
}

export function computeBalanceSheet(accounts: AccountRecord[]) {
  const income = computeIncomeStatement(accounts);
  const assets = accounts.filter((a) => a.type === 'asset');
  const liabilities = accounts.filter((a) => a.type === 'liability');
  const equity = accounts.filter((a) => a.type === 'equity');

  const totalAssets = roundMoney(assets.reduce((s, a) => s + (a.nature === 'debit' ? a.balance : -a.balance), 0));
  const totalLiabilities = roundMoney(liabilities.reduce((s, a) => s + (a.nature === 'credit' ? a.balance : -a.balance), 0));
  const totalEquityBase = roundMoney(equity.reduce((s, a) => s + (a.nature === 'credit' ? a.balance : -a.balance), 0));
  const totalEquityWithNetIncome = roundMoney(totalEquityBase + income.netProfit);
  const totalLiabilitiesAndEquity = roundMoney(totalLiabilities + totalEquityWithNetIncome);

  return {
    assets,
    liabilities,
    equity,
    netIncome: income.netProfit,
    totalAssets,
    totalLiabilities,
    totalEquityBase,
    totalEquityWithNetIncome,
    totalLiabilitiesAndEquity,
    isBalanced: Math.abs(totalAssets - totalLiabilitiesAndEquity) <= 0.02,
  };
}

export function buildClosingJournalLines(accounts: AccountRecord[]): {
  lines: JournalLineRecord[];
  totalDebit: number;
  totalCredit: number;
  netProfit: number;
} | null {
  const retained = accounts.find((a) => a.id === SYSTEM_ACCOUNT_IDS.retainedEarnings);
  if (!retained) return null;

  const lines: JournalLineRecord[] = [];
  let netProfit = 0;

  for (const acc of accounts) {
    if (acc.type !== 'revenue' && acc.type !== 'expense') continue;
    const bal = roundMoney(acc.balance);
    if (Math.abs(bal) < 0.01) continue;

    if (acc.nature === 'credit') {
      if (bal > 0) {
        lines.push({ accountId: acc.id, accountCode: acc.code, accountName: acc.name, debit: bal, credit: 0, memo: 'قيد إقفال نهاية الفترة' });
        netProfit += acc.type === 'revenue' ? bal : -bal;
      } else {
        const abs = Math.abs(bal);
        lines.push({ accountId: acc.id, accountCode: acc.code, accountName: acc.name, debit: 0, credit: abs, memo: 'قيد إقفال نهاية الفترة' });
        netProfit += acc.type === 'revenue' ? -abs : abs;
      }
    } else {
      if (bal > 0) {
        lines.push({ accountId: acc.id, accountCode: acc.code, accountName: acc.name, debit: 0, credit: bal, memo: 'قيد إقفال نهاية الفترة' });
        netProfit += acc.type === 'revenue' ? -bal : -bal;
      } else {
        const abs = Math.abs(bal);
        lines.push({ accountId: acc.id, accountCode: acc.code, accountName: acc.name, debit: abs, credit: 0, memo: 'قيد إقفال نهاية الفترة' });
        netProfit += acc.type === 'revenue' ? abs : abs;
      }
    }
  }

  if (lines.length === 0) return null;

  const sumDebit = roundMoney(lines.reduce((s, l) => s + l.debit, 0));
  const sumCredit = roundMoney(lines.reduce((s, l) => s + l.credit, 0));
  const diff = roundMoney(sumDebit - sumCredit);

  if (diff > 0) {
    lines.push({ accountId: retained.id, accountCode: retained.code, accountName: retained.name, debit: 0, credit: diff, memo: 'ترحيل صافي الربح إلى الأرباح المبقاة' });
  } else if (diff < 0) {
    lines.push({ accountId: retained.id, accountCode: retained.code, accountName: retained.name, debit: Math.abs(diff), credit: 0, memo: 'ترحيل صافي الخسارة إلى الأرباح المبقاة' });
  }

  const totalDebit = roundMoney(lines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = roundMoney(lines.reduce((s, l) => s + l.credit, 0));

  return { lines, totalDebit, totalCredit, netProfit: roundMoney(diff) };
}

export interface StatementRow {
  id: string;
  date: string;
  refNumber: string;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
}

export function computeContactStatement(params: {
  contactId: string;
  contactType: 'customer' | 'supplier' | 'both';
  openingBalance: number;
  documents: CommercialDocumentRecord[];
  vouchers: VoucherRecord[];
}): {
  rows: StatementRow[];
  closingBalance: number;
  totalDebit: number;
  totalCredit: number;
} {
  const { contactId, contactType, openingBalance, documents, vouchers } = params;
  const events: Array<{ id: string; date: string; refNumber: string; description: string; debit: number; credit: number }> = [];

  for (const doc of documents) {
    if (doc.contactId !== contactId || doc.status === 'draft' || doc.status === 'cancelled') continue;
    if (!DOCUMENT_TYPE_META[doc.docType].postsAccounting) continue;
    if (doc.docType === 'sales_invoice') {
      events.push({ id: doc.id, date: doc.date, refNumber: doc.docNumber, description: 'فاتورة مبيعات', debit: doc.totalAmount, credit: 0 });
    } else if (doc.docType === 'credit_note') {
      events.push({ id: doc.id, date: doc.date, refNumber: doc.docNumber, description: 'إشعار دائن (مرتجع بيع)', debit: 0, credit: doc.totalAmount });
    } else if (doc.docType === 'purchase_invoice') {
      events.push({ id: doc.id, date: doc.date, refNumber: doc.docNumber, description: 'فاتورة مشتريات', debit: 0, credit: doc.totalAmount });
    } else if (doc.docType === 'debit_note') {
      events.push({ id: doc.id, date: doc.date, refNumber: doc.docNumber, description: 'إشعار مدين (مرتجع شراء)', debit: doc.totalAmount, credit: 0 });
    }
  }

  for (const v of vouchers) {
    if (v.contactId !== contactId || v.status === 'reversed') continue;
    if (v.voucherType === 'receipt') {
      events.push({ id: v.id, date: v.date, refNumber: v.voucherNumber, description: v.memo || 'سند قبض', debit: 0, credit: v.amount });
    } else {
      events.push({ id: v.id, date: v.date, refNumber: v.voucherNumber, description: v.memo || 'سند صرف', debit: v.amount, credit: 0 });
    }
  }

  events.sort((a, b) => a.date.localeCompare(b.date) || a.refNumber.localeCompare(b.refNumber));

  let running = roundMoney(openingBalance);
  const rows: StatementRow[] = [];
  for (const ev of events) {
    running = roundMoney(
      contactType === 'supplier' ? running + ev.credit - ev.debit : running + ev.debit - ev.credit,
    );
    rows.push({ ...ev, runningBalance: running });
  }

  return {
    rows,
    closingBalance: running,
    totalDebit: roundMoney(rows.reduce((s, r) => s + r.debit, 0)),
    totalCredit: roundMoney(rows.reduce((s, r) => s + r.credit, 0)),
  };
}
