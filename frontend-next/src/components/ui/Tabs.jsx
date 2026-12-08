'use client'

import { useRef } from 'react'
import { cn } from '@/lib/cn'

function useRovingKeys(options, value, onChange) {
  const refs = useRef([])
  const onKeyDown = (e, idx) => {
    const enabled = options.map((o, i) => (o.disabled ? null : i)).filter((i) => i !== null)
    const pos = enabled.indexOf(idx)
    let next = null
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = enabled[(pos + 1) % enabled.length]
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = enabled[(pos - 1 + enabled.length) % enabled.length]
    if (e.key === 'Home') next = enabled[0]
    if (e.key === 'End') next = enabled[enabled.length - 1]
    if (next === null || next === undefined) return
    e.preventDefault()
    onChange?.(options[next].value)
    refs.current[next]?.focus()
  }
  return { refs, onKeyDown, isActive: (o) => o.value === value }
}

/**
 * Controle segmentado (trilho #E8ECE9, item ativo branco). Ex.: Dia/Semana/Mês, Ativos/Inativos/Todos.
 * options: [{ value, label, icon?, count?, disabled? }]
 */
export function SegmentedControl({ options, value, onChange, label, size = 'md', className }) {
  const { refs, onKeyDown, isActive } = useRovingKeys(options, value, onChange)
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('inline-flex max-w-full gap-0.5 overflow-x-auto rounded-xl bg-track p-[3px]', className)}
    >
      {options.map((o, i) => {
        const active = isActive(o)
        return (
          <button
            key={o.value}
            ref={(el) => (refs.current[i] = el)}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            disabled={o.disabled}
            onClick={() => onChange?.(o.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] text-13 transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              size === 'sm' ? 'h-[34px] px-3' : 'h-[38px] px-3.5',
              active
                ? 'bg-surface font-semibold text-foreground shadow-xs'
                : 'font-medium text-secondary hover:text-foreground'
            )}
          >
            {o.icon}
            {o.label}
            {o.count != null && <span className="tabular-nums text-muted-foreground">{o.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Abas sublinhadas (ficha do paciente). options: [{ value, label, icon?, count? }]
 * Não renderiza painéis: use `value` para mostrar o conteúdo.
 */
export function Tabs({ options, value, onChange, label, className, idPrefix = 'tab' }) {
  const { refs, onKeyDown, isActive } = useRovingKeys(options, value, onChange)
  return (
    <div role="tablist" aria-label={label} className={cn('flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border', className)}>
      {options.map((o, i) => {
        const active = isActive(o)
        return (
          <button
            key={o.value}
            ref={(el) => (refs.current[i] = el)}
            id={`${idPrefix}-${o.value}`}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange?.(o.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              '-mb-px inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3.5 text-sm transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary',
              active
                ? 'border-primary font-bold text-primary'
                : 'border-transparent font-medium text-secondary hover:text-foreground'
            )}
          >
            {o.icon}
            {o.label}
            {o.count != null && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-px text-xs font-semibold tabular-nums',
                  active ? 'bg-primary text-primary-foreground' : 'bg-surface-3 text-secondary'
                )}
              >
                {o.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Abas-filtro em pílula com contador (Mensalidades: Todas · Em aberto · Atrasadas · Pagas).
 * options: [{ value, label, count?, countTone?: 'danger' }]
 */
export function FilterTabs({ options, value, onChange, label, className }) {
  const { refs, onKeyDown, isActive } = useRovingKeys(options, value, onChange)
  return (
    <div role="tablist" aria-label={label} className={cn('flex flex-wrap gap-1', className)}>
      {options.map((o, i) => {
        const active = isActive(o)
        return (
          <button
            key={o.value}
            ref={(el) => (refs.current[i] = el)}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange?.(o.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              active ? 'bg-primary-soft font-bold text-primary' : 'font-medium text-secondary hover:bg-surface-2'
            )}
          >
            {o.label}
            {o.count != null && (
              <span
                className={cn(
                  'rounded-full px-[7px] py-px text-xs font-semibold tabular-nums',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : o.countTone === 'danger'
                      ? 'bg-danger-soft text-danger'
                      : 'bg-surface-3 text-secondary'
                )}
              >
                {o.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export default Tabs
