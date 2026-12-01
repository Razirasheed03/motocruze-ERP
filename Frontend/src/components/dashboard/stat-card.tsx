import { cn } from '@/lib/utils';

interface StatCardProps {
  label: string;
  value: string | number;
  note?: string;
  className?: string;
}

export function StatCard({ label, value, note, className }: StatCardProps) {
  return (
    <div
      className={cn(
        'bg-white border border-neutral-100 rounded-xl p-5',
        className,
      )}
    >
      <p className="text-xs font-medium text-neutral-400 uppercase tracking-wide mb-2">
        {label}
      </p>
      <p className="text-2xl font-semibold text-neutral-900">{value}</p>
      {note && <p className="text-xs text-neutral-400 mt-1">{note}</p>}
    </div>
  );
}
