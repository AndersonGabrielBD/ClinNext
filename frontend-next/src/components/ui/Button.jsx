'use client'

import { forwardRef } from 'react'
import Link from 'next/link'
import { cn } from '@/lib/cn'

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold select-none ' +
  'transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ' +
  'disabled:opacity-50 disabled:cursor-not-allowed'

export const buttonVariants = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary-hover',
  secondary: 'border border-border bg-surface text-foreground hover:bg-surface-2 hover:border-border-strong',
  outline: 'border border-border bg-surface text-foreground hover:bg-surface-2 hover:border-border-strong',
  ghost: 'text-secondary hover:bg-surface-3 hover:text-foreground',
  soft: 'border border-primary-muted bg-primary-tint text-primary hover:bg-primary-soft',
  danger: 'bg-danger-strong text-white hover:bg-danger',
  'danger-soft': 'border border-danger-200 bg-danger-soft text-danger hover:bg-danger-100',
}

export const buttonSizes = {
  sm: 'h-10 px-3.5 text-sm',
  md: 'h-11 px-[18px] text-sm',
  lg: 'h-12 px-5 text-15',
  icon: 'h-11 w-11 p-0',
  'icon-sm': 'h-10 w-10 p-0',
}

function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent opacity-70"
    />
  )
}

/**
 * Botão base (44px). Variantes: primary · secondary · ghost · danger (+ outline, soft, danger-soft).
 * Com `href` renderiza um Link do Next com o mesmo visual.
 * Atenção: sem `type`, segue o padrão do HTML (submit dentro de <form>), como o Button antigo.
 */
const Button = forwardRef(function Button(
  {
    children,
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    icon,
    iconRight,
    href,
    className,
    type,
    ...props
  },
  ref
) {
  const classes = cn(base, buttonVariants[variant] || buttonVariants.primary, buttonSizes[size] || buttonSizes.md, className)
  const content = (
    <>
      {loading ? <Spinner /> : icon}
      {children}
      {!loading && iconRight}
    </>
  )

  if (href) {
    return (
      <Link ref={ref} href={href} className={classes} {...props}>
        {content}
      </Link>
    )
  }

  return (
    <button
      ref={ref}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {content}
    </button>
  )
})

export default Button
