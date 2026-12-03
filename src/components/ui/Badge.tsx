import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface BadgeProps {
  children: ReactNode;
  variant?: 'default' | 'blue' | 'amber' | 'demo' | 'success' | 'danger';
  className?: string;
}

const styles: Record<NonNullable<BadgeProps['variant']>, string> = {
  default: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-volt-surface dark:text-slate-300 dark:border-volt-border',
  blue: 'bg-cyan-500/15 text-cyan-700 dark:text-volt-blue border-cyan-500/30',
  amber: 'bg-amber-500/15 text-amber-700 dark:text-volt-amber border-amber-500/35',
  demo: 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/50 font-mono tracking-wide uppercase',
  success: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  danger: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
};

export function Badge({ children, variant = 'default', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
        styles[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function DemoPriceBadge({ className }: { className?: string }) {
  return (
    <Badge
      variant="demo"
      className={className}
    >
      DEMO PRICE
    </Badge>
  );
}
