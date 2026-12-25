import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CHART_OF_ACCOUNTS,
  SYSTEM_ACCOUNT_IDS,
  buildClosingJournalLines,
  buildDocumentJournalLines,
  buildReversalJournalLines,
  buildVoucherJournalLines,
  computeAccountBalanceDelta,
  computeBalanceSheet,
  computeContactStatement,
  computeDocumentTotals,
  computeIncomeStatement,
  computeTrialBalance,
  makeIdempotencyKey,
} from './erpEngine';
import type { AccountRecord, JournalEntryRecord } from '../types/erp';

function seedAccounts(): AccountRecord[] {
  return DEFAULT_CHART_OF_ACCOUNTS.map((a) => ({
    ...a,
    companyId: 'co_1',
    ownerUid: 'u_1',
    openingBalance: 0,
    balance: 0,
  }));
}

test('computeDocumentTotals calculates line discounts, extra discount, tax, and cost accurately', () => {
  const result = computeDocumentTotals(
    [
      { id: '1', description: 'صنف أ', unit: 'قطعة', qty: 2, unitPrice: 100, unitCost: 60, discount: 20, lineTotal: 0, trackInventory: true },
      { id: '2', description: 'خدمة ب', unit: 'ساعة', qty: 1, unitPrice: 50, unitCost: 0, discount: 0, lineTotal: 0, trackInventory: false },
    ],
    15,
    10,
  );
  assert.equal(result.subtotal, 230); // (200-20) + 50
  assert.equal(result.discountAmount, 10);
  assert.equal(result.taxAmount, 33); // 220 * 15%
  assert.equal(result.totalAmount, 253);
  assert.equal(result.totalCost, 120); // 2 * 60
});

test('sales invoice produces balanced double-entry with partial payment and COGS', () => {
  const accounts = seedAccounts();
  const journal = buildDocumentJournalLines({
    docType: 'sales_invoice',
    docNumber: 'INV-0001',
    subtotal: 200,
    discountAmount: 0,
    taxAmount: 30,
    totalAmount: 230,
    paidNow: 100,
    totalCost: 110,
    accounts,
    treasuryAccountId: SYSTEM_ACCOUNT_IDS.cash,
  });
  assert.ok(journal);
  assert.equal(journal.totalDebit, 340);
  assert.equal(journal.totalCredit, 340);
  assert.equal(journal.contactBalanceDelta, 130);
});

test('credit note and debit note stay perfectly balanced', () => {
  const accounts = seedAccounts();
  const cn = buildDocumentJournalLines({
    docType: 'credit_note',
    docNumber: 'CN-0001',
    subtotal: 100,
    discountAmount: 0,
    taxAmount: 15,
    totalAmount: 115,
    paidNow: 0,
    totalCost: 50,
    accounts,
  });
  assert.ok(cn);
  assert.equal(cn.totalDebit, cn.totalCredit);
  assert.equal(cn.contactBalanceDelta, -115);

  const dn = buildDocumentJournalLines({
    docType: 'debit_note',
    docNumber: 'DN-0001',
    subtotal: 80,
    discountAmount: 0,
    taxAmount: 12,
    totalAmount: 92,
    paidNow: 0,
    totalCost: 0,
    accounts,
  });
  assert.ok(dn);
  assert.equal(dn.totalDebit, dn.totalCredit);
  assert.equal(dn.contactBalanceDelta, -92);
});

test('voucher and reversal entries mirror debit/credit identically', () => {
  const accounts = seedAccounts();
  const cash = accounts.find((a) => a.id === SYSTEM_ACCOUNT_IDS.cash)!;
  const ar = accounts.find((a) => a.id === SYSTEM_ACCOUNT_IDS.receivables)!;
  const v = buildVoucherJournalLines({
    voucherType: 'receipt',
    voucherNumber: 'RV-0001',
    amount: 500,
    treasuryAccount: cash,
    counterAccount: ar,
  });
  assert.equal(v.totalDebit, 500);
  assert.equal(v.totalCredit, 500);

  const entry: JournalEntryRecord = {
    id: 'j1',
    companyId: 'co_1',
    ownerUid: 'u_1',
    entryNumber: 'JNL-0001',
    date: '2026-01-01',
    sourceType: 'voucher',
    idempotencyKey: makeIdempotencyKey('voucher', 'abc'),
    lines: v.lines,
    totalDebit: 500,
    totalCredit: 500,
    status: 'posted',
  };
  const rev = buildReversalJournalLines(entry);
  assert.equal(rev.lines[0].debit, 0);
  assert.equal(rev.lines[0].credit, 500);
  assert.equal(rev.lines[1].debit, 500);
  assert.equal(rev.lines[1].credit, 0);
});

test('trial balance, income statement, balance sheet, and closing entry reconcile', () => {
  const accounts = seedAccounts();
  const apply = (id: string, debit: number, credit: number) => {
    const acc = accounts.find((a) => a.id === id)!;
    acc.balance += computeAccountBalanceDelta(acc.nature, debit, credit);
  };
  // Capital 1000
  apply(SYSTEM_ACCOUNT_IDS.cash, 1000, 0);
  apply(SYSTEM_ACCOUNT_IDS.capital, 0, 1000);
  // Sales 500 cash
  apply(SYSTEM_ACCOUNT_IDS.cash, 500, 0);
  apply(SYSTEM_ACCOUNT_IDS.salesRevenue, 0, 500);
  // Expense 200 cash
  apply(SYSTEM_ACCOUNT_IDS.rent, 200, 0);
  apply(SYSTEM_ACCOUNT_IDS.cash, 0, 200);

  const tb = computeTrialBalance(accounts);
  assert.equal(tb.isBalanced, true);

  const pnl = computeIncomeStatement(accounts);
  assert.equal(pnl.totalRevenue, 500);
  assert.equal(pnl.totalExpenses, 200);
  assert.equal(pnl.netProfit, 300);

  const bs = computeBalanceSheet(accounts);
  assert.equal(bs.totalAssets, 1300);
  assert.equal(bs.totalEquityWithNetIncome, 1300);
  assert.equal(bs.isBalanced, true);

  const closing = buildClosingJournalLines(accounts);
  assert.ok(closing);
  assert.equal(closing.totalDebit, closing.totalCredit);
  assert.equal(closing.netProfit, 300);
});

test('computeContactStatement tracks running customer balance accurately', () => {
  const res = computeContactStatement({
    contactId: 'c1',
    contactType: 'customer',
    openingBalance: 100,
    documents: [
      {
        id: 'd1',
        companyId: 'co_1',
        ownerUid: 'u_1',
        docType: 'sales_invoice',
        docNumber: 'INV-001',
        date: '2026-01-02',
        status: 'issued',
        contactId: 'c1',
        currencyCode: 'SAR',
        taxRate: 0,
        discountAmount: 0,
        subtotal: 250,
        taxAmount: 0,
        totalAmount: 250,
        paidAmount: 0,
        remainingAmount: 250,
        lines: [],
        idempotencyKey: 'k1',
      },
    ],
    vouchers: [
      {
        id: 'v1',
        companyId: 'co_1',
        ownerUid: 'u_1',
        voucherType: 'receipt',
        voucherNumber: 'RV-001',
        date: '2026-01-05',
        amount: 150,
        currencyCode: 'SAR',
        treasuryAccountId: 'acc_1101',
        treasuryAccountName: 'الصندوق',
        counterAccountId: 'acc_1103',
        counterAccountName: 'العملاء',
        contactId: 'c1',
        status: 'posted',
        idempotencyKey: 'k2',
        linkedJournalId: 'j1',
      },
    ],
  });
  assert.equal(res.closingBalance, 200);
  assert.equal(res.rows.length, 2);
});
