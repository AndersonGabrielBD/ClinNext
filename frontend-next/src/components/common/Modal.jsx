'use client'

import { X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/cn'

const FOCUSABLE =
  'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]'

// Pilha de modais abertos: Esc e o focus trap só valem para o do topo.
const stack = []

function getFocusable(root) {
  if (!root) return []
  return Array.from(root.querySelectorAll(FOCUSABLE)).filter(
    (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true' && el.offsetParent !== null
  )
}

const sizeClasses = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  large: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
  full: 'sm:max-w-7xl',
}

/**
 * Diálogo modal acessível.
 * API compatível com a versão anterior: { isOpen, onClose, title, children, size }.
 * Extras opcionais: description, footer, initialFocusRef, closeOnOverlay (padrão true).
 *
 * - role="dialog" + aria-modal + aria-labelledby/aria-describedby
 * - Esc fecha; Tab/Shift+Tab ficam presos dentro do diálogo
 * - foco vai para o primeiro campo (ou initialFocusRef) e volta ao elemento de origem ao fechar
 * - no mobile vira "bottom sheet"
 */
export default function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  initialFocusRef,
  closeOnOverlay = true,
  className,
}) {
  const panelRef = useRef(null)
  const onCloseRef = useRef(onClose)
  const [mounted, setMounted] = useState(false)
  const uid = useId().replace(/:/g, '')
  const titleId = `modal-title-${uid}`
  const descId = `modal-desc-${uid}`

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!isOpen) return undefined

    const token = {}
    stack.push(token)
    const previouslyFocused = typeof document !== 'undefined' ? document.activeElement : null

    // Trava o scroll do fundo (restaura o valor anterior ao fechar).
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    // Foco inicial
    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current
      if (!panel) return
      if (initialFocusRef?.current) {
        initialFocusRef.current.focus()
        return
      }
      const firstField = panel.querySelector(
        '[data-autofocus], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])'
      )
      if (firstField && window.matchMedia('(min-width: 640px)').matches) {
        firstField.focus()
      } else {
        panel.focus()
      }
    }, 0)

    const onKeyDown = (e) => {
      if (stack[stack.length - 1] !== token) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current?.()
        return
      }
      if (e.key === 'Tab') {
        const panel = panelRef.current
        const items = getFocusable(panel)
        if (items.length === 0) {
          e.preventDefault()
          panel?.focus()
          return
        }
        const first = items[0]
        const last = items[items.length - 1]
        const active = document.activeElement
        if (e.shiftKey && (active === first || active === panel || !panel.contains(active))) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && (active === last || !panel.contains(active))) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', onKeyDown)
      const idx = stack.indexOf(token)
      if (idx >= 0) stack.splice(idx, 1)
      if (stack.length === 0) {
        if (prevOverflow) document.body.style.overflow = prevOverflow
        else document.body.style.removeProperty('overflow')
      }
      if (previouslyFocused && typeof previouslyFocused.focus === 'function' && document.contains(previouslyFocused)) {
        previouslyFocused.focus()
      }
    }
  }, [isOpen, initialFocusRef])

  if (!isOpen || !mounted) return null

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4">
      <div
        className="absolute inset-0 animate-fade-in bg-overlay/40"
        onClick={closeOnOverlay ? onClose : undefined}
        aria-hidden="true"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cn(
          'relative flex max-h-[92svh] w-full animate-scale-in flex-col rounded-t-2xl border border-border bg-surface shadow-modal outline-none',
          'sm:max-h-[90vh] sm:rounded-2xl',
          sizeClasses[size] || sizeClasses.md,
          className
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 justify-center pb-1 pt-3 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-border-strong" />
        </div>

        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border-subtle px-5 py-4 sm:px-6">
          <div className="min-w-0">
            {title && (
              <h2 id={titleId} className="text-lg font-bold text-foreground">
                {title}
              </h2>
            )}
            {description && (
              <p id={descId} className="mt-1 text-sm text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-3 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">{children}</div>

        {footer && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 rounded-b-2xl border-t border-border-subtle bg-surface-2 px-5 py-4 sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
