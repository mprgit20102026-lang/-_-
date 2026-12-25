import { formatMoneyParts } from '../lib/formatters';
import type { NumeralStyle } from '../types/erp';

interface MoneyTextProps {
  amount: number;
  symbol: string;
  minorUnits?: number;
  numeralStyle?: NumeralStyle;
  className?: string;
  symbolClassName?: string;
}

export function MoneyText({
  amount,
  symbol,
  minorUnits = 2,
  numeralStyle = 'western',
  className = '',
  symbolClassName = 'text-[0.62em] font-medium opacity-80',
}: MoneyTextProps) {
  const { numberPart, symbolPart } = formatMoneyParts(amount, symbol, {
    minorUnits,
    numeralStyle,
  });

  return (
    <span className={`inline-flex items-baseline gap-1.5 whitespace-nowrap ${className}`}>
      <span dir="ltr" className="font-mono tabular-nums tracking-tight">
        {numberPart}
      </span>
      <span className={`font-body ${symbolClassName}`}>{symbolPart}</span>
    </span>
  );
}
