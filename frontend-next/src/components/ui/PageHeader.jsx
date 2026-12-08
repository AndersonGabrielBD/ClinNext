import { cn } from '@/lib/cn'

/**
 * Cabeçalho de página: linha de contexto (14px, cinza) + h1 28px + ações.
 * `eyebrow` aparece ACIMA do título (ex.: "Terça-feira, 8 de dezembro").
 */
export default function PageHeader({ eyebrow, title, description, actions, className, children }) {
  return (
    <header className={cn('mb-6 flex flex-wrap items-center justify-between gap-4', className)}>
      <div className="flex min-w-0 flex-col gap-1">
        {eyebrow && <span className="text-sm text-muted-foreground">{eyebrow}</span>}
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-28">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  )
}
