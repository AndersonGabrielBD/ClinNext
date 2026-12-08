import { cn } from '@/lib/cn'

/** Card plano: superfície branca, borda #E3E7E3, raio 16px. */
export function Card({ as: Tag = 'div', className, children, padded = false, ...props }) {
  return (
    <Tag className={cn('rounded-2xl border border-border bg-surface', padded && 'p-5', className)} {...props}>
      {children}
    </Tag>
  )
}

/** Cabeçalho de card com título (h2 16px) e ação opcional à direita. */
export function CardHeader({ title, action, className, children, as: Heading = 'h2', divider = true }) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 px-5 py-[18px]',
        divider && 'border-b border-border-subtle',
        className
      )}
    >
      {title ? <Heading className="text-base font-bold text-foreground">{title}</Heading> : null}
      {children}
      {action ? <div className="flex items-center gap-2">{action}</div> : null}
    </div>
  )
}

export function CardBody({ className, children }) {
  return <div className={cn('p-5', className)}>{children}</div>
}

export function CardFooter({ className, children }) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-end gap-2.5 rounded-b-2xl border-t border-border-subtle bg-surface-2 px-6 py-4',
        className
      )}
    >
      {children}
    </div>
  )
}

export default Card
