import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';

interface EmptyLedgerStateProps {
  title: string;
  description: string;
  phaseNote: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: ReactNode;
}

export function EmptyLedgerState({
  title,
  description,
  phaseNote,
  actionLabel,
  onAction,
  icon,
}: EmptyLedgerStateProps) {
  return (
    <div className="surface-royal rounded-2xl px-6 py-10 md:py-12 text-center flex flex-col items-center justify-center">
      {icon && (
        <div className="mb-4 h-12 w-12 rounded-xl bg-surface-subtle border hairline-divider flex items-center justify-center text-accent">
          {icon}
        </div>
      )}
      <h3 className="text-lg font-semibold text-heading">{title}</h3>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-body">{description}</p>
      <p className="mt-3 text-xs text-subtle">{phaseNote}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-gold-soft bg-surface-subtle px-5 py-2.5 text-sm font-semibold text-heading transition-colors hover:border-gold-400 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{actionLabel}</span>
          <ArrowLeft className="h-4 w-4 text-accent" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
