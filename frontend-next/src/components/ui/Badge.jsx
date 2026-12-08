import { cn } from '@/lib/cn'

/** Tons base (fundo suave + texto escuro, contraste AA). */
export const BADGE_TONES = {
  neutral: 'bg-surface-3 text-secondary',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
  violet: 'bg-violet-soft text-violet',
  primary: 'bg-primary-soft text-primary',
  solid: 'bg-primary text-primary-foreground',
}

/** Status de domínio → tom (labels dos mockups). */
export const STATUS_TONE = {
  concluido: 'neutral',
  concluida: 'neutral',
  finalizada: 'neutral',
  finalizado: 'neutral',
  faltou: 'danger',
  falta: 'danger',
  em_atendimento: 'solid',
  confirmado: 'success',
  confirmada: 'success',
  a_confirmar: 'warning',
  agendado: 'warning',
  agendada: 'warning',
  cancelado: 'neutral',
  cancelada: 'neutral',
  ativo: 'success',
  inativo: 'neutral',
  atrasada: 'danger',
  atrasado: 'danger',
  vencida: 'danger',
  vencido: 'danger',
  em_aberto: 'neutral',
  pendente: 'neutral',
  paga: 'success',
  pago: 'success',
  aguardando: 'info',
  aguardando_avaliacao: 'info',
  confidencial: 'violet',
  rascunho: 'warning',
}

function normalize(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
}

/**
 * Badge pill (12px, 600). Use `status` ("Confirmado", "em_atendimento", "Paga"...)
 * ou `tone` direto. `dot` mostra um ponto antes do texto.
 */
export default function Badge({ status, tone, className, children, size = 'md', dot = false, ...props }) {
  const resolved = tone || STATUS_TONE[normalize(status)] || 'neutral'
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full text-xs font-semibold',
        size === 'sm' ? 'px-2 py-0.5' : 'px-2.5 py-1',
        BADGE_TONES[resolved] || BADGE_TONES.neutral,
        className
      )}
      {...props}
    >
      {dot && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children ?? status}
    </span>
  )
}
