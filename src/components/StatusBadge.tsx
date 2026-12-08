import {
  CheckCircle2,
  Clock,
  Loader2,
  XCircle,
  AlertTriangle,
  Check,
} from 'lucide-react';

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const normalized = status.toLowerCase();

  let classes = 'border-slate-200 bg-slate-50 text-slate-700';
  let Icon = Clock;

  if (normalized === 'completed' || normalized === 'confirmed' || normalized === 'reviewed') {
    classes = 'border-emerald-200 bg-emerald-50 text-emerald-800';
    Icon = CheckCircle2;
  } else if (normalized === 'in progress') {
    classes = 'border-amber-200 bg-amber-50 text-amber-800';
    Icon = Loader2;
  } else if (normalized === 'accepted') {
    classes = 'border-sky-200 bg-sky-50 text-sky-800';
    Icon = Check;
  } else if (normalized === 'pending' || normalized === 'open') {
    classes = 'border-slate-300 bg-slate-100 text-slate-800';
    Icon = Clock;
  } else if (normalized === 'cancelled') {
    classes = 'border-rose-200 bg-rose-50 text-rose-800';
    Icon = XCircle;
  } else if (normalized === 'urgent' || normalized === 'high') {
    classes = 'border-amber-300 bg-amber-50 text-amber-900';
    Icon = AlertTriangle;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${classes}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
