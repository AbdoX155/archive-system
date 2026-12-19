import {
  CheckCircle2,
  Clock,
  Wrench,
  XCircle,
  CalendarCheck,
} from 'lucide-react';
import { STATUS_META, type RequestStatus } from '../types';

interface StatusLabelProps {
  status: RequestStatus;
  className?: string;
}

export function StatusLabel({ status, className = '' }: StatusLabelProps) {
  const meta = STATUS_META[status] ?? STATUS_META.pending;

  const Icon =
    status === 'pending'
      ? Clock
      : status === 'confirmed'
        ? CalendarCheck
        : status === 'in_progress'
          ? Wrench
          : status === 'completed'
            ? CheckCircle2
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
