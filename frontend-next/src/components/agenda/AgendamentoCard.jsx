'use client'

import { useState, useRef, useLayoutEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { MapPin, UserRound, Stethoscope, Edit, Trash2, CheckCircle, AlertCircle, ChevronDown, Clock } from 'lucide-react'
import { agendamentoService } from '@/services/agendamentoService'
import { frequenciaService } from '@/services/frequenciaService'
import * as api from '@/lib/api'
import Button from '@/components/common/Button'
import Modal from '@/components/common/Modal'
import { Select, Textarea } from '@/components/ui/Field'
import { getUserRole } from '@/utils/auth'
import { formatTimeHHmm } from '@/lib/dateUtils'
import { logger } from '@/lib/logger'

// Status → badge (fundo suave + texto), mesma semântica dos mockups.
export const STATUS_COLORS = {
  agendada:       'bg-warning-soft text-warning border-warning-200',
  confirmada:     'bg-success-soft text-success border-success-200',
  em_atendimento: 'bg-primary text-primary-foreground border-primary',
  concluida:      'bg-surface-3 text-secondary border-border',
  cancelada:      'bg-surface-2 text-muted-foreground border-border',
  faltou:         'bg-danger-soft text-danger border-danger-200',
}

export const STATUS_SIDEBAR = {
  agendada:       'bg-warning-500',
  confirmada:     'bg-success-500',
  em_atendimento: 'bg-primary',
  concluida:      'bg-neutral-500',
  cancelada:      'bg-neutral-300',
  faltou:         'bg-danger-500',
}

// Bloco de evento na linha do tempo (Agenda.dc.html: fundo suave + borda esquerda 3px)
export const STATUS_CARD = {
  agendada:       'border-l-warning-500 bg-warning-50 text-warning-800',
  confirmada:     'border-l-primary bg-cat-teal-bg text-cat-teal-fg',
  em_atendimento: 'border-l-primary bg-cat-teal-bg text-cat-teal-fg ring-2 ring-primary',
  concluida:      'border-l-neutral-400 bg-surface-3 text-secondary',
  cancelada:      'border-l-neutral-300 bg-surface-2 text-muted-foreground',
  faltou:         'border-l-danger-strong bg-danger-soft text-danger',
}

export const STATUS_LABELS = {
  agendada:       'A confirmar',
  confirmada:     'Confirmado',
  em_atendimento: 'Em atendimento',
  concluida:      'Concluído',
  cancelada:      'Cancelado',
  faltou:         'Faltou',
}

export default function AgendamentoCard({
  agendamento,
  onEdit,
  onDelete,
  onRefresh,
  showToast,
  compact = false,
}) {
  const userRole = getUserRole()
  const isProfissional = ['fono', 'medico', 'profissional'].includes(userRole)
  const [showConcluirModal, setShowConcluirModal] = useState(false)
  const [concluirMode, setConcluirMode] = useState('concluida')
  const [profissionais, setProfissionais] = useState([])
  const [concluirForm, setConcluirForm] = useState({
    compareceu: true,
    profissional_id: '',
    observacoes: ''
  })
  const [concluirLoading, setConcluirLoading] = useState(false)
  const [showActionsDropdown, setShowActionsDropdown] = useState(false)
  const actionsButtonRef = useRef(null)
  const [dropdownRect, setDropdownRect] = useState(null)

  const updateDropdownPosition = useCallback(() => {
    const el = actionsButtonRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    if (typeof window === 'undefined') return
    const padding = 8
    const desiredWidth = Math.max(r.width, 170)
    const maxWidth = Math.max(0, window.innerWidth - padding * 2)
    const width = Math.min(desiredWidth, maxWidth)
    const left = Math.min(
      Math.max(padding, r.right - width),
      window.innerWidth - width - padding
    )
    setDropdownRect({
      top: r.bottom + 4,
      left,
      width,
    })
  }, [])

  /** Abre/fecha menu — posição medida no clique (evita 1º render sem rect / ref ainda null). */
  const toggleActionsDropdown = useCallback((e) => {
    e.stopPropagation()
    if (showActionsDropdown) {
      setShowActionsDropdown(false)
      setDropdownRect(null)
      return
    }
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    if (typeof window === 'undefined') return
    const padding = 8
    const desiredWidth = Math.max(r.width, 170)
    const maxWidth = Math.max(0, window.innerWidth - padding * 2)
    const width = Math.min(desiredWidth, maxWidth)
    const left = Math.min(
      Math.max(padding, r.right - width),
      window.innerWidth - width - padding
    )
    setDropdownRect({
      top: r.bottom + 4,
      left,
      width,
    })
    setShowActionsDropdown(true)
  }, [showActionsDropdown])

  const closeActionsDropdown = useCallback(() => {
    setShowActionsDropdown(false)
    setDropdownRect(null)
  }, [])

  useLayoutEffect(() => {
    if (!compact || !showActionsDropdown) {
      return
    }
    updateDropdownPosition()
    const onScrollOrResize = () => updateDropdownPosition()
    window.addEventListener('scroll', onScrollOrResize, true)
    window.addEventListener('resize', onScrollOrResize)
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true)
      window.removeEventListener('resize', onScrollOrResize)
    }
  }, [compact, showActionsDropdown, updateDropdownPosition])

  const loadProfissionais = async () => {
    try {
      const data = await api.getProfissionais({ ativo: true })
      const list = data?.data || data || []
      setProfissionais(Array.isArray(list) ? list : [])
    } catch (error) {
      logger.error('Erro ao carregar profissionais:', error)
      setProfissionais([])
    }
  }

  const handleConfirm = async () => {
    try {
      await agendamentoService.confirm(agendamento.id)
      onRefresh()
      showToast?.('Agendamento confirmado!', 'success')
    } catch (error) {
      logger.error('Erro ao confirmar:', error)
    }
  }

  const openConcluirModal = (mode) => {
    setConcluirMode(mode)
    setConcluirForm({
      compareceu: mode === 'concluida',
      profissional_id: agendamento.profissional_id || '',
      observacoes: ''
    })
    loadProfissionais()
    setShowConcluirModal(true)
    closeActionsDropdown()
  }

  const handleConcluirConfirm = async () => {
    if (!concluirForm.profissional_id) {
      showToast?.('Selecione o profissional que atendeu', 'error')
      return
    }
    setConcluirLoading(true)
    try {
      const status = concluirMode === 'concluida' ? 'concluida' : 'faltou'
      await agendamentoService.updateStatus(agendamento.id, status)
      await frequenciaService.registrar({
        paciente_id: agendamento.paciente_id,
        profissional_id: concluirForm.profissional_id,
        agendamento_id: agendamento.id,
        data_atendimento: agendamento.data_agendamento,
        compareceu: concluirForm.compareceu,
        observacoes: concluirForm.observacoes || null
      })
      if (agendamento.pacote_item_id) {
        try { localStorage.setItem('pacotes_refresh_needed', Date.now().toString()) } catch (_) {}
      }
      setShowConcluirModal(false)
      onRefresh()
      showToast?.(concluirMode === 'concluida' ? 'Agendamento concluído e frequência registrada!' : 'Falta registrada.', 'success')
    } catch (error) {
      logger.error('Erro ao concluir:', error)
      showToast?.(error?.message || 'Erro ao concluir agendamento', 'error')
    } finally {
      setConcluirLoading(false)
    }
  }

  const handleComplete = () => openConcluirModal('concluida')
  const handleMarkAsMissed = () => openConcluirModal('faltou')

  const pacienteNome =
    agendamento.paciente?.nome_completo ||
    agendamento.paciente_nome ||
    'Paciente não informado'

  const profissionalNome =
    agendamento.profissional?.nome_completo ||
    agendamento.profissional_nome ||
    'Profissional não informado'

  const statusLabel = STATUS_LABELS[agendamento.status] || agendamento.status

  const concluirModal = (
    <Modal
      isOpen={showConcluirModal}
      onClose={() => setShowConcluirModal(false)}
      title={concluirMode === 'concluida' ? 'Concluir e registrar frequência' : 'Marcar falta e registrar'}
      description={
        concluirMode === 'concluida'
          ? 'O paciente compareceu? Confirme o profissional que realizou o atendimento.'
          : 'Registre a falta e informe o profissional que estava agendado.'
      }
      size="md"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={() => setShowConcluirModal(false)}>
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleConcluirConfirm}
            loading={concluirLoading}
            disabled={!concluirForm.profissional_id}
          >
            {concluirLoading ? 'Salvando...' : concluirMode === 'concluida' ? 'Concluir e registrar' : 'Registrar falta'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Select
          label="Paciente compareceu?"
          value={String(concluirForm.compareceu)}
          onChange={(e) => setConcluirForm({ ...concluirForm, compareceu: e.target.value === 'true' })}
        >
          <option value="true">Sim</option>
          <option value="false">Não</option>
        </Select>
        <Select
          label="Profissional que atendeu"
          required
          value={concluirForm.profissional_id}
          onChange={(e) => setConcluirForm({ ...concluirForm, profissional_id: e.target.value })}
        >
          <option value="">Selecione o profissional</option>
          {profissionais.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome_completo || p.email}
            </option>
          ))}
        </Select>
        <Textarea
          label="Observações (opcional)"
          value={concluirForm.observacoes}
          onChange={(e) => setConcluirForm({ ...concluirForm, observacoes: e.target.value })}
          rows={2}
          placeholder="Observações..."
        />
      </div>
    </Modal>
  )

  const menuItemClass =
    'flex min-h-[40px] w-full items-center gap-2 px-3 py-2 text-left text-sm text-secondary hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none'

  // ─── COMPACT MODE (para linha do tempo) ──────────────────────────────────
  if (compact) {
    const faltou = agendamento.status === 'faltou'
    const cancelada = agendamento.status === 'cancelada'
    return (
      <>
        {/* Sem overflow-hidden: senão o menu fica recortado e some */}
        <div
          className={`relative flex items-stretch overflow-visible rounded-lg border-l-[3px] ${STATUS_CARD[agendamento.status] || 'border-l-neutral-300 bg-surface-2'} ${
            agendamento.status === 'concluida' ? 'opacity-80' : ''
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-3 py-2 pl-3 pr-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold tabular-nums opacity-90">
                  {formatTimeHHmm(agendamento.horario_inicio)} – {formatTimeHHmm(agendamento.horario_fim)}
                </span>
                <span className={`truncate text-sm font-bold ${faltou || cancelada ? 'line-through' : ''}`}>
                  {pacienteNome}
                </span>
                {agendamento.recorrencia_id && (
                  <span className="flex-shrink-0 rounded-full bg-violet-soft px-2 py-0.5 text-xs font-semibold text-violet">
                    Recorrente
                  </span>
                )}
                {agendamento.pacote_item_id && (
                  <span className="flex-shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">
                    Pacote
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-secondary">
                <span className="flex min-w-0 items-center gap-1">
                  <Stethoscope className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="max-w-[160px] truncate">{profissionalNome}</span>
                </span>
                {agendamento.tipo_atendimento && <span>· {agendamento.tipo_atendimento}</span>}
                {agendamento.sala?.nome && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    {agendamento.sala.nome}
                  </span>
                )}
              </div>
            </div>

            <span
              className={`hidden flex-shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold sm:inline-flex ${STATUS_COLORS[agendamento.status] || 'bg-surface-3 text-secondary'}`}
            >
              {statusLabel}
            </span>

            {/* Ações — portal + fixed para não ser recortado pela timeline */}
            {!isProfissional && (
              <div className="relative flex-shrink-0">
                <button
                  ref={actionsButtonRef}
                  type="button"
                  aria-expanded={showActionsDropdown}
                  aria-haspopup="menu"
                  aria-label={`Ações do agendamento de ${pacienteNome}`}
                  onClick={toggleActionsDropdown}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${showActionsDropdown ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                {showActionsDropdown &&
                  typeof document !== 'undefined' &&
                  dropdownRect &&
                  createPortal(
                    <>
                      <div
                        className="fixed inset-0 bg-transparent"
                        aria-hidden
                        style={{ zIndex: 100000 }}
                        onClick={() => closeActionsDropdown()}
                      />
                      <div
                        role="menu"
                        className="fixed max-h-[min(70vh,480px)] overflow-y-auto rounded-xl border border-border bg-surface py-1 shadow-float"
                        style={{
                          zIndex: 100001,
                          top: dropdownRect.top,
                          left: dropdownRect.left,
                          width: dropdownRect.width,
                          maxWidth: 'calc(100vw - 16px)',
                        }}
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            closeActionsDropdown()
                            actionsButtonRef.current?.focus()
                          }
                        }}
                      >
                        {agendamento.status === 'agendada' && (
                          <button
                            type="button"
                            role="menuitem"
                            autoFocus
                            onClick={() => {
                              handleConfirm()
                              closeActionsDropdown()
                            }}
                            className={menuItemClass}
                          >
                            <CheckCircle className="h-4 w-4 text-success" aria-hidden="true" /> Confirmar
                          </button>
                        )}
                        {(agendamento.status === 'agendada' ||
                          agendamento.status === 'confirmada' ||
                          agendamento.status === 'em_atendimento') && (
                          <>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => openConcluirModal('concluida')}
                              className={menuItemClass}
                            >
                              <CheckCircle className="h-4 w-4 text-primary" aria-hidden="true" /> Concluir
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => openConcluirModal('faltou')}
                              className={menuItemClass}
                            >
                              <AlertCircle className="h-4 w-4 text-warning" aria-hidden="true" /> Faltou
                            </button>
                          </>
                        )}
                        {agendamento.status !== 'concluida' && agendamento.status !== 'cancelada' && (
                          <>
                            <div className="my-1 border-t border-border-subtle" />
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                onEdit(agendamento)
                                closeActionsDropdown()
                              }}
                              className={menuItemClass}
                            >
                              <Edit className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> Editar
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                onDelete(agendamento)
                                closeActionsDropdown()
                              }}
                              className={`${menuItemClass} text-danger hover:bg-danger-soft`}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" /> Cancelar
                            </button>
                          </>
                        )}
                      </div>
                    </>,
                    document.body
                  )}
              </div>
            )}
          </div>
        </div>

        {concluirModal}
      </>
    )
  }

  // ─── FULL MODE (modo padrão) ──────────────────────────────────────────────
  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="flex items-center justify-between gap-2 border-b border-border-subtle px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary-soft px-2.5 py-1 text-xs font-semibold tabular-nums text-primary">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {formatTimeHHmm(agendamento.horario_inicio)} – {formatTimeHHmm(agendamento.horario_fim)}
            </span>
            <span className="hidden text-xs text-muted-foreground sm:inline">{agendamento.data_agendamento}</span>
            {agendamento.recorrencia_id && (
              <span className="rounded-full bg-violet-soft px-2 py-0.5 text-xs font-semibold text-violet">Recorrente</span>
            )}
            {agendamento.pacote_item_id && (
              <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">Pacote</span>
            )}
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_COLORS[agendamento.status] || 'bg-surface-3 text-secondary'}`}
          >
            {statusLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 divide-y divide-border-subtle sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="flex items-center gap-2.5 px-4 py-3">
            <UserRound className="h-4 w-4 flex-shrink-0 text-muted-foreground" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Paciente</p>
              <p className="truncate text-sm font-semibold text-foreground">{pacienteNome}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 px-4 py-3">
            <Stethoscope className="h-4 w-4 flex-shrink-0 text-muted-foreground" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Profissional</p>
              <p className="truncate text-sm font-medium text-secondary">{profissionalNome}</p>
            </div>
          </div>
        </div>

        {(agendamento.sala?.nome || agendamento.tipo_atendimento || agendamento.observacoes) && (
          <div className="flex flex-wrap items-center gap-3 border-t border-border-subtle bg-surface-2 px-4 py-2 text-xs text-secondary">
            {agendamento.sala?.nome && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3" aria-hidden="true" />
                {agendamento.sala.nome}
              </span>
            )}
            {agendamento.tipo_atendimento && <span className="font-medium">{agendamento.tipo_atendimento}</span>}
            {agendamento.observacoes && <span className="max-w-[200px] truncate italic">{agendamento.observacoes}</span>}
          </div>
        )}

        {agendamento.status === 'cancelada' && agendamento.motivo_cancelamento && (
          <div className="flex items-start gap-2 border-t border-danger-100 bg-danger-soft px-4 py-2 text-xs text-danger">
            <span className="shrink-0 font-semibold">Motivo:</span>
            <span>{agendamento.motivo_cancelamento}</span>
          </div>
        )}

        {!isProfissional && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-border-subtle px-4 py-2.5">
            {agendamento.status === 'agendada' && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleConfirm}
                icon={<CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Confirmar
              </Button>
            )}
            {(agendamento.status === 'agendada' || agendamento.status === 'confirmada') && (
              <>
                <Button type="button" size="sm" variant="primary" onClick={handleComplete}>
                  Concluir
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={handleMarkAsMissed}>
                  Faltou
                </Button>
              </>
            )}
            {agendamento.status === 'em_atendimento' && (
              <Button type="button" size="sm" variant="primary" onClick={handleComplete}>
                Concluir
              </Button>
            )}
            {agendamento.status !== 'concluida' && agendamento.status !== 'cancelada' && (
              <div className="ml-auto flex items-center gap-1">
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => onEdit(agendamento)}
                  aria-label="Editar agendamento"
                  icon={<Edit className="h-4 w-4" aria-hidden="true" />}
                />
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => onDelete(agendamento)}
                  aria-label="Cancelar agendamento"
                  icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                  className="text-danger hover:bg-danger-soft hover:text-danger"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {concluirModal}
    </>
  )
}
