import type { NumeralStyle } from '../types/erp';

const EASTERN_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

export function applyNumeralStyle(input: string, style: NumeralStyle): string {
  if (style === 'western') {
    return input;
  }
  return input.replace(/\d/g, (digit) => EASTERN_DIGITS[Number(digit)] ?? digit);
}

export function formatMoneyParts(
  amount: number,
  symbol: string,
  options: { minorUnits?: number; numeralStyle?: NumeralStyle } = {},
): { numberPart: string; symbolPart: string } {
  const { minorUnits = 2, numeralStyle = 'western' } = options;
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const formatted = safeAmount.toLocaleString('en-US', {
    minimumFractionDigits: minorUnits,
    maximumFractionDigits: minorUnits,
  });
  const localized = applyNumeralStyle(formatted, numeralStyle);
  const numberPart =
    numeralStyle === 'eastern'
      ? localized.replace(/\./g, '٫').replace(/,/g, '٬')
      : localized;
  return { numberPart, symbolPart: symbol };
}

export function formatMoney(
  amount: number,
  symbol: string,
  options: { minorUnits?: number; numeralStyle?: NumeralStyle } = {},
): string {
  const { numberPart, symbolPart } = formatMoneyParts(amount, symbol, options);
  return `${numberPart} ${symbolPart}`;
}

export function formatInteger(value: number, numeralStyle: NumeralStyle = 'western'): string {
  const safeValue = Number.isFinite(value) ? Math.trunc(value) : 0;
  return applyNumeralStyle(String(safeValue), numeralStyle);
}
