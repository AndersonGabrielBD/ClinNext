'use client'

import { forwardRef, useId } from 'react'
import { cn } from '@/lib/cn'

export const controlBase =
  'w-full rounded-xl border bg-surface text-sm text-foreground outline-none transition-colors duration-150 ' +
  'placeholder:text-subtle focus:border-primary focus:ring-2 focus:ring-primary/20 ' +
  'disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted-foreground'

function controlBorder(error) {
  return error ? 'border-danger-strong focus:border-danger-strong focus:ring-danger-strong/20' : 'border-input'
}

/** Rótulo + controle + dica/erro. Usado por Input, Select e Textarea. */
export function Field({ label, htmlFor, hint, error, required, className, labelAside, children }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <div className="flex items-center justify-between gap-3">
          <label htmlFor={htmlFor} className="text-13 font-semibold text-secondary">
            {label}
            {required && (
              <span className="text-danger" aria-hidden="true">
                {' *'}
              </span>
            )}
          </label>
          {labelAside}
        </div>
      )}
      {children}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-error` : undefined} className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={htmlFor ? `${htmlFor}-hint` : undefined} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

function useFieldId(id) {
  const auto = useId()
  return id || `f${auto.replace(/:/g, '')}`
}

function describedBy(id, error, hint) {
  if (error) return `${id}-error`
  if (hint) return `${id}-hint`
  return undefined
}

export const Input = forwardRef(function Input(
  { label, hint, error, required, id, className, inputClassName, labelAside, leading, ...props },
  ref
) {
  const fid = useFieldId(id)
  const input = (
    <input
      ref={ref}
      id={fid}
      required={required}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy(fid, error, hint)}
      className={cn(controlBase, controlBorder(error), 'h-11 px-3.5', leading && 'pl-10', inputClassName)}
      {...props}
    />
  )
  return (
    <Field
      label={label}
      htmlFor={fid}
      hint={hint}
      error={error}
      required={required}
      className={className}
      labelAside={labelAside}
    >
      {leading ? (
        <div className="relative">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">
            {leading}
          </span>
          {input}
        </div>
      ) : (
        input
      )}
    </Field>
  )
})

export const Select = forwardRef(function Select(
  { label, hint, error, required, id, className, selectClassName, children, ...props },
  ref
) {
  const fid = useFieldId(id)
  return (
    <Field label={label} htmlFor={fid} hint={hint} error={error} required={required} className={className}>
      <select
        ref={ref}
        id={fid}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fid, error, hint)}
        className={cn(controlBase, controlBorder(error), 'h-11 px-3', selectClassName)}
        {...props}
      >
        {children}
      </select>
    </Field>
  )
})

export const Textarea = forwardRef(function Textarea(
  { label, hint, error, required, id, className, textareaClassName, rows = 4, ...props },
  ref
) {
  const fid = useFieldId(id)
  return (
    <Field label={label} htmlFor={fid} hint={hint} error={error} required={required} className={className}>
      <textarea
        ref={ref}
        id={fid}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fid, error, hint)}
        className={cn(controlBase, controlBorder(error), 'resize-y px-3 py-3 text-15 leading-relaxed', textareaClassName)}
        {...props}
      />
    </Field>
  )
})

/** Campo de busca com ícone (44px), como nos mockups. */
export const SearchInput = forwardRef(function SearchInput({ className, icon, label = 'Buscar', ...props }, ref) {
  return (
    <label
      className={cn(
        'flex h-11 items-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-muted-foreground',
        'focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20',
        className
      )}
    >
      {icon}
      <input
        ref={ref}
        type="search"
        aria-label={label}
        className="min-w-0 flex-1 border-0 bg-transparent text-sm text-foreground outline-none placeholder:text-subtle"
        {...props}
      />
    </label>
  )
})

export default Input
