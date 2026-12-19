import { Archive, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { STATUS_META, type DocStatus } from '../types';

export function StatusLabel({ status, className = '' }: { status: DocStatus; className?: string }) {
  const meta = STATUS_META[status];
  const Icon =
    status === 'active'
      ? CheckCircle2
      : status === 'review'
        ? Clock
        : status === 'archived'
          ? Archive
          : XCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${meta.textClass} ${className}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
