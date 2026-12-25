import type { JournalLineInput, JournalValidationResult } from '../types/erp';

function parseAmount(raw: string): number {
  const normalized = raw
    .trim()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[٫,]/g, (sep) => (sep === '٫' ? '.' : ''))
    .replace(/\s+/g, '');

  if (!normalized) {
    return 0;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return Number.NaN;
  }
  return Math.round(parsed * 1000) / 1000;
}

export function validateDoubleEntry(lines: JournalLineInput[]): JournalValidationResult {
  const errors: string[] = [];
  let totalDebit = 0;
  let totalCredit = 0;
  let validLinesCount = 0;

  if (lines.length < 2) {
    errors.push('يجب أن يتضمن القيد المحاسبي طرفين على الأقل (مدين ودائن).');
  }

  lines.forEach((line, index) => {
    const rowNum = index + 1;
    const debit = parseAmount(line.debit);
    const credit = parseAmount(line.credit);

    if (Number.isNaN(debit) || Number.isNaN(credit)) {
      errors.push(`السطر رقم ${rowNum}: يرجى إدخال مبلغ صحيح غير سالب.`);
      return;
    }

    if (debit > 0 && credit > 0) {
      errors.push(`السطر رقم ${rowNum}: لا يمكن وضع قيمة في المدين والدائن لنفس السطر.`);
      return;
    }

    if (debit === 0 && credit === 0) {
      return;
    }

    if (!line.accountCode.trim() || !line.accountName.trim()) {
      errors.push(`السطر رقم ${rowNum}: يرجى تحديد الحساب قبل الترحيل.`);
      return;
    }

    validLinesCount += 1;
    totalDebit += debit;
    totalCredit += credit;
  });

  totalDebit = Math.round(totalDebit * 1000) / 1000;
  totalCredit = Math.round(totalCredit * 1000) / 1000;
  const difference = Math.round(Math.abs(totalDebit - totalCredit) * 1000) / 1000;

  if (validLinesCount < 2) {
    errors.push('أدخل مبلغين على الأقل في طرفي المدين والدائن للتحقق من التوازن.');
  }

  if (totalDebit === 0 && totalCredit === 0) {
    errors.push('مجموع القيد يساوي صفراً، ولا يمكن ترحيل قيد فارغ.');
  } else if (difference > 0.0001) {
    errors.push('القيد غير متوازن: يجب أن يتساوى إجمالي المدين مع إجمالي الدائن تماماً.');
  }

  return {
    isBalanced: errors.length === 0 && difference <= 0.0001 && totalDebit > 0,
    totalDebit,
    totalCredit,
    difference,
    validLinesCount,
    errors,
  };
}
