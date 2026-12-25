import test from 'node:test';
import assert from 'node:assert/strict';
import { applyNumeralStyle, formatInteger, formatMoney } from './formatters';

test('ينسق المبالغ المالية بالأرقام القياسية والعربية الشرقية', () => {
  assert.equal(formatMoney(1250.5, 'ر.س', { minorUnits: 2, numeralStyle: 'western' }), '1,250.50 ر.س');
  assert.equal(formatMoney(1250.5, 'ر.س', { minorUnits: 2, numeralStyle: 'eastern' }), '١٬٢٥٠٫٥٠ ر.س');
});

test('يعالج القيم غير الصالحة بأمان ويعود إلى الصفر', () => {
  assert.equal(formatMoney(Number.NaN, 'د.إ', { minorUnits: 2, numeralStyle: 'western' }), '0.00 د.إ');
  assert.equal(applyNumeralStyle('2026', 'eastern'), '٢٠٢٦');
  assert.equal(formatInteger(25, 'eastern'), '٢٥');
});
