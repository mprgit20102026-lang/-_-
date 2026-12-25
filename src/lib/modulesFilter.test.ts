import test from 'node:test';
import assert from 'node:assert/strict';
import { ERP_MODULES } from '../data/modules';
import { filterModules } from './modulesFilter';

test('يعيد جميع الوحدات الـ 25 دون تصفية', () => {
  const result = filterModules(ERP_MODULES, {});
  assert.equal(result.length, 25);
});

test('يصفّي الوحدات بكلمات عربية مع توحيد الهمزات والتاء المربوطة', () => {
  const result = filterModules(ERP_MODULES, { query: 'باركود' });
  assert.equal(result.length, 1);
  assert.equal(result[0]?.id, 'barcode-qr');

  const ledgerResult = filterModules(ERP_MODULES, { query: 'ميزانيه' });
  assert.ok(ledgerResult.some((m) => m.id === 'ledger-trial-balance'));
});

test('يصفّي حسب المجموعة والمرحلة معاً', () => {
  const result = filterModules(ERP_MODULES, { group: 'accounting', phase: 3 });
  assert.ok(result.length >= 3);
  assert.ok(result.every((m) => m.group === 'accounting' && m.plannedPhase === 3));
});
