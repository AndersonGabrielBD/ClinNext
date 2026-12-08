import Link from 'next/link'
import { cn } from '@/lib/cn'

const HINT_TONES = {
  muted: 'text-muted-foreground',
  success: 'font-semibold text-success',
  warning: 'font-semibold text-warning',
  danger: 'font-semibold text-danger',
}

/** Card de indicador (KPI) dos mockups: rótulo 13px, valor 28–32px, dica 13px. */
export default function StatCard({
  label,
  value,
  hint,
  hintTone = 'muted',
  valueTone,
  icon,
  size = 'lg',
  className,
  children,
  onClick,
  href,
  as,
}) {
  const Tag = as || (href ? Link : onClick ? 'button' : 'div')
  const interactive = Boolean(onClick || href)
  return (
    <Tag
      type={Tag === 'button' ? 'button' : undefined}
      onClick={onClick}
      href={href}
      className={cn(
        'flex min-w-0 flex-col gap-2.5 rounded-2xl border border-border bg-surface p-5 text-left',
        interactive &&
          'transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        className
      )}
    >
      <span className="flex items-center justify-between gap-2 text-13 font-medium text-muted-foreground">
        {label}
        {icon && <span className="text-muted-foreground">{icon}</span>}
      </span>
      <span
        className={cn(
          'truncate font-bold tabular-nums tracking-tight',
          size === 'lg' ? 'text-28 sm:text-32' : 'text-2xl sm:text-28',
          valueTone === 'danger' ? 'text-danger' : valueTone === 'success' ? 'text-success' : 'text-foreground'
        )}
      >
        {value}
      </span>
      {hint != null && hint !== '' && (
        <span className={cn('text-13', HINT_TONES[hintTone] || HINT_TONES.muted)}>{hint}</span>
      )}
      {children}
    </Tag>
  )
}
