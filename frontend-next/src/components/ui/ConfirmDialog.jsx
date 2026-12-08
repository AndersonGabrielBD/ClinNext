'use client'

import { useCallback, useRef, useState } from 'react'
import Modal from '@/components/common/Modal'
import Button from '@/components/ui/Button'

/**
 * Diálogo de confirmação (substitui window.confirm).
 * tone="danger" deixa o botão de confirmação vermelho.
 */
export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirmar ação',
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'danger',
  loading = false,
  children,
}) {
  const cancelRef = useRef(null)
  return (
    <Modal
      isOpen={isOpen}
      onClose={loading ? () => {} : onClose}
      title={title}
      size="sm"
      initialFocusRef={cancelRef}
      footer={
        <>
          <Button ref={cancelRef} type="button" variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button type="button" variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {description && <p className="text-sm leading-relaxed text-secondary">{description}</p>}
      {children}
    </Modal>
  )
}

/**
 * Hook para trocar `if (!confirm('...')) return` por
 * `if (!(await confirm({ title, description }))) return`.
 * Renderize `confirmDialog` em algum lugar do componente.
 */
export function useConfirm() {
  const [state, setState] = useState(null)
  const resolverRef = useRef(null)

  const confirm = useCallback((options = {}) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve
      setState(typeof options === 'string' ? { description: options } : options)
    })
  }, [])

  const close = useCallback((result) => {
    resolverRef.current?.(result)
    resolverRef.current = null
    setState(null)
  }, [])

  const confirmDialog = (
    <ConfirmDialog
      isOpen={Boolean(state)}
      onClose={() => close(false)}
      onConfirm={() => close(true)}
      {...(state || {})}
    />
  )

  return [confirm, confirmDialog]
}
