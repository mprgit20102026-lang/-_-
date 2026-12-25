import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHashForPage, parsePageFromHash } from './routing';

test('يقرأ المسارات الصالحة ويعود للوحة التحكم عند المسار غير المعروف', () => {
  assert.equal(parsePageFromHash('#/invoices'), 'invoices');
  assert.equal(parsePageFromHash('#/accounting?tab=balance'), 'accounting');
  assert.equal(parsePageFromHash('#/unknown'), 'dashboard');
  assert.equal(parsePageFromHash(''), 'dashboard');
});

test('يبني رابط التجزئة لكل صفحة بصورة صحيحة', () => {
  assert.equal(buildHashForPage('settings'), '#/settings');
  assert.equal(buildHashForPage('reports'), '#/reports');
  assert.equal(buildHashForPage('account'), '#/account');
  assert.equal(parsePageFromHash('#/account'), 'account');
});
