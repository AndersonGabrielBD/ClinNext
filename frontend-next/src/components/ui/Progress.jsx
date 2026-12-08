import { cn } from '@/lib/cn'

/** Barra de progresso 8px (trilha #EEF2EF, preenchimento primário). */
export default function Progress({ value = 0, max = 100, className, barClassName, label }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (Number(value) / Number(max)) * 100)) : 0
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Number(value) || 0}
      aria-label={label}
      className={cn('h-2 overflow-hidden rounded-full bg-surface-3', className)}
    >
      <div
        className={cn('h-full rounded-full bg-primary transition-[width] duration-300', barClassName)}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}
