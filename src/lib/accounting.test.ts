import test from 'node:test';
import assert from 'node:assert/strict';
import { validateDoubleEntry } from './accounting';

test('يقبل القيد المزدوج المتوازن الصحيح', () => {
  const result = validateDoubleEntry([
    { id: '1', accountCode: '1101', accountName: 'الصندوق الرئيسي', debit: '1500', credit: '' },
    { id: '2', accountCode: '4101', accountName: 'إيرادات المبيعات', debit: '', credit: '1500' },
  ]);
  assert.equal(result.isBalanced, true);
  assert.equal(result.totalDebit, 1500);
  assert.equal(result.totalCredit, 1500);
  assert.equal(result.difference, 0);
  assert.equal(result.errors.length, 0);
});

test('يرفض القيد غير المتوازن ويعرض الفارق بدقة', () => {
  const result = validateDoubleEntry([
    { id: '1', accountCode: '1101', accountName: 'البنك', debit: '1250', credit: '' },
    { id: '2', accountCode: '4101', accountName: 'المبيعات', debit: '', credit: '1000' },
  ]);
  assert.equal(result.isBalanced, false);
  assert.equal(result.difference, 250);
  assert.ok(result.errors.some((msg) => msg.includes('غير متوازن')));
});

test('يرفض وضع مبلغ في المدين والدائن في نفس السطر', () => {
  const result = validateDoubleEntry([
    { id: '1', accountCode: '1101', accountName: 'الصندوق', debit: '500', credit: '500' },
    { id: '2', accountCode: '4101', accountName: 'المبيعات', debit: '', credit: '500' },
  ]);
  assert.equal(result.isBalanced, false);
  assert.ok(result.errors.some((msg) => msg.includes('نفس السطر')));
});

test('يدعم الأرقام العربية الشرقية في التحقق', () => {
  const result = validateDoubleEntry([
    { id: '1', accountCode: '5201', accountName: 'مصروف الإيجار', debit: '٢٥٠٠٫٥', credit: '' },
    { id: '2', accountCode: '1102', accountName: 'البنك', debit: '', credit: '2500.5' },
  ]);
  assert.equal(result.isBalanced, true);
  assert.equal(result.totalDebit, 2500.5);
});
