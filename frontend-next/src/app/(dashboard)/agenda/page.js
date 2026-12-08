'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import { agendamentoService } from '@/services/agendamentoService'
import { Plus, Search, FileDown, ChevronLeft, ChevronRight, Calendar, List } from 'lucide-react'
import Button from '@/components/common/Button'
import Modal from '@/components/common/Modal'
import { LoadingSkeleton } from '@/components/common/LoadingSpinner'
import AgendamentoForm from '@/components/agenda/AgendamentoForm'
import AgendamentoCard from '@/components/agenda/AgendamentoCard'
import CalendarView from '@/components/agenda/CalendarView'
import Toast from '@/components/common/Toast'
import { Input, Textarea, SearchInput } from '@/components/ui/Field'
import { SegmentedControl } from '@/components/ui/Tabs'
import { format, addDays, subDays, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, getDay, addMonths, subMonths } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { getTodayBrazil } from '@/lib/dateUtils'
import { useAuth } from '@/context/AuthContext'
import { getUserRole } from '@/utils/auth'
import * as apiMethods from '@/lib/api'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function parseDateLocal(str) {
  const [y, m, d] = str.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function gerarSlots(inicio = '07:00', fim = '20:00', intervalo = 20) {
  const slots = []
  let [h, m] = inicio.split(':').map(Number)
  const [hFim, mFim] = fim.split(':').map(Number)
  while (h < hFim || (h === hFim && m <= mFim)) {
    slots.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`)
    m += intervalo
    if (m >= 60) { h++; m -= 60 }
  }
  return slots
}

const SLOTS = gerarSlots('07:00', '20:00', 20)

function normalizeTime(t) {
  if (!t) return ''
  return t.substring(0, 5)
}

function slotParaHorario(horario) {
  const norm = normalizeTime(horario)
  let match = SLOTS[0]
  for (const s of SLOTS) {
    if (s <= norm) match = s
    else break
  }
  return match
}

const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

// ─── Mini-calendário ──────────────────────────────────────────────────────────

function MiniCalendario({ selectedDate, onDateChange, agendamentos }) {
  const today = getTodayBrazil()
  const selectedParsed = parseDateLocal(selectedDate)
  const [currentMonth, setCurrentMonth] = useState(new Date(selectedParsed.getFullYear(), selectedParsed.getMonth(), 1))

  useEffect(() => {
    const sel = parseDateLocal(selectedDate)
    if (!isSameMonth(sel, currentMonth)) {
      setCurrentMonth(new Date(sel.getFullYear(), sel.getMonth(), 1))
    }
  }, [selectedDate])

  const days = useMemo(() => {
    const start = startOfMonth(currentMonth)
    const end = endOfMonth(currentMonth)
    const allDays = eachDayOfInterval({ start, end })
    const startPad = getDay(start)
    const padded = [...Array(startPad).fill(null), ...allDays]
    while (padded.length % 7 !== 0) padded.push(null)
    return padded
  }, [currentMonth])

  const datesWithAppointments = useMemo(() => {
    const set = new Set()
    for (const a of agendamentos) {
      if (a.data_agendamento) set.add(a.data_agendamento)
    }
    return set
  }, [agendamentos])

  return (
    <div className="select-none">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-secondary hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="Mês anterior"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <span className="text-sm font-semibold capitalize text-foreground" aria-live="polite">
          {format(currentMonth, 'MMMM yyyy', { locale: ptBR })}
        </span>
        <button
          type="button"
          onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-secondary hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="Próximo mês"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="mb-1 grid grid-cols-7">
        {DIAS_SEMANA.map((d) => (
          <div key={d} className="py-1 text-center text-xs font-medium text-muted-foreground">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-0.5">
        {days.map((day, i) => {
          if (!day) return <div key={`pad-${i}`} />
          const dayStr = format(day, 'yyyy-MM-dd')
          const isSelected = dayStr === selectedDate
          const isToday = dayStr === today
          const hasAppointment = datesWithAppointments.has(dayStr)
          return (
            <button
              type="button"
              key={dayStr}
              onClick={() => onDateChange(dayStr)}
              aria-pressed={isSelected}
              aria-label={format(day, "d 'de' MMMM", { locale: ptBR }) + (hasAppointment ? ', com agendamentos' : '')}
              className={`relative flex aspect-square w-full items-center justify-center rounded-lg text-13 font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary
                ${isSelected ? 'bg-primary text-primary-foreground' : isToday ? 'bg-primary-soft font-bold text-primary' : 'text-secondary hover:bg-surface-3'}
              `}
            >
              {format(day, 'd')}
              {hasAppointment && !isSelected && (
                <span className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-primary" aria-hidden="true" />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ─── Modal de período para PDF ────────────────────────────────────────────────

function ModalExportPdf({ isOpen, onClose, onExport, exporting }) {
  const today = getTodayBrazil()
  const [dataInicio, setDataInicio] = useState(today)
  const [dataFim, setDataFim] = useState(today)

  const invalido = dataInicio > dataFim

  const handleExport = () => {
    if (!dataInicio || !dataFim) return
    if (dataInicio > dataFim) return
    onExport(dataInicio, dataFim)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Exportar agenda em PDF"
      size="sm"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleExport}
            loading={exporting}
            disabled={!dataInicio || !dataFim || invalido}
            icon={<FileDown className="h-4 w-4" aria-hidden="true" />}
          >
            {exporting ? 'Gerando...' : 'Baixar PDF'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Input label="Data início" type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} />
        <Input
          label="Data fim"
          type="date"
          value={dataFim}
          min={dataInicio}
          onChange={(e) => setDataFim(e.target.value)}
          error={invalido ? 'A data fim deve ser igual ou posterior à data início.' : undefined}
        />
      </div>
    </Modal>
  )
}

const LEGENDA_STATUS = [
  { color: 'bg-warning-500', label: 'A confirmar' },
  { color: 'bg-success-500', label: 'Confirmado' },
  { color: 'bg-primary', label: 'Em atendimento' },
  { color: 'bg-neutral-500', label: 'Concluído' },
  { color: 'bg-danger-500', label: 'Faltou' },
  { color: 'bg-neutral-300', label: 'Cancelado' },
]

const filterSelectClass =
  'h-10 min-w-0 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-secondary outline-none transition-colors hover:border-border-strong focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-surface-2'

const navBtnClass =
  'flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-secondary transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'

// ─── Página principal ─────────────────────────────────────────────────────────

export default function AgendaPage() {
  const { user } = useAuth()
  const userRole = getUserRole()
  const isProfissional = ['fono', 'medico', 'profissional'].includes(userRole)

  const [agendamentos, setAgendamentos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // View: 'timeline' | 'calendar'
  const [viewMode, setViewMode] = useState('timeline')

  // Sidebar
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profissionais, setProfissionais] = useState([])
  const [salas, setSalas] = useState([])
  const [filtros, setFiltros] = useState({
    profissional_id: '',
    sala_id: '',
    status: ''
  })

  // Agenda
  const [selectedDate, setSelectedDate] = useState(getTodayBrazil())
  const [searchTerm, setSearchTerm] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingAgendamento, setEditingAgendamento] = useState(null)
  const [exportingPdf, setExportingPdf] = useState(false)
  const [showPdfModal, setShowPdfModal] = useState(false)
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' })

  // Modal de cancelamento
  const [cancelConfirm, setCancelConfirm] = useState({ open: false, id: null, motivo: '', recorrenciaId: null, dataAgendamento: null })
  const [cancelScope, setCancelScope] = useState('single')

  const showToast = useCallback((message, type = 'success') => {
    setToast({ show: true, message, type })
  }, [])

  // Carrega profissionais e salas para os filtros (em paralelo)
  useEffect(() => {
    const loadFiltros = async () => {
      const [profResult, salaResult] = await Promise.allSettled([
        apiMethods.getProfissionais({ ativo: true }),
        apiMethods.getSalas({ ativo: true }),
      ])
      if (profResult.status === 'fulfilled') {
        const profData = profResult.value
        const profList = Array.isArray(profData) ? profData : (profData?.data ?? [])
        setProfissionais(profList)
      } else {
        logger.error('Erro ao carregar profissionais:', profResult.reason)
      }
      if (salaResult.status === 'fulfilled') {
        const salaData = salaResult.value
        const salaList = Array.isArray(salaData) ? salaData : (salaData?.data ?? [])
        setSalas(salaList)
      } else {
        logger.error('Erro ao carregar salas:', salaResult.reason)
      }
    }
    loadFiltros()
  }, [])

  // Garante filtro travado para usuários profissional
  useEffect(() => {
    if (isProfissional && user?.id) {
      setFiltros(prev => ({ ...prev, profissional_id: user.id }))
    }
  }, [isProfissional, user?.id])

  const loadAgendamentos = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      let filters = {}
      if (viewMode === 'calendar') {
        // Carrega o mês inteiro para o calendário
        const [y, m] = selectedDate.split('-').map(Number)
        const startOfMon = new Date(y, m - 1, 1)
        const endOfMon = new Date(y, m, 0)
        filters.data_inicio = format(startOfMon, 'yyyy-MM-dd')
        filters.data_fim = format(endOfMon, 'yyyy-MM-dd')
      } else {
        filters.data_agendamento = selectedDate
      }

      if (filtros.profissional_id) filters.profissional_id = filtros.profissional_id

      const result = await agendamentoService.getAll(filters)
      let data = result.data || result || []

      if (isProfissional && user?.id) {
        data = data.filter(a => a.profissional_id === user.id)
      }
      setAgendamentos(data)
    } catch (err) {
      if (err.code === 'ERR_NETWORK' || err.message?.includes('Network Error')) {
        setError('Backend não está respondendo.')
      } else {
        setError(err.message || 'Erro ao carregar agendamentos')
      }
    } finally {
      setLoading(false)
    }
  }, [selectedDate, viewMode, filtros.profissional_id, isProfissional, user?.id])

  useEffect(() => {
    loadAgendamentos()
  }, [loadAgendamentos])

  // Filtragem frontend (sala + status + search)
  const filteredAgendamentos = useMemo(() => {
    return agendamentos.filter(a => {
      if (filtros.sala_id && a.sala_id !== filtros.sala_id) return false
      if (filtros.status && a.status !== filtros.status) return false
      if (searchTerm) {
        const s = searchTerm.toLowerCase()
        return (
          a.paciente?.nome_completo?.toLowerCase().includes(s) ||
          a.paciente_nome?.toLowerCase().includes(s) ||
          a.profissional?.nome_completo?.toLowerCase().includes(s) ||
          a.tipo_atendimento?.toLowerCase().includes(s)
        )
      }
      return true
    })
  }, [agendamentos, filtros.sala_id, filtros.status, searchTerm])

  // Agrupa por slot de horário (para timeline)
  const agendamentosPorSlot = useMemo(() => {
    const map = {}
    for (const a of filteredAgendamentos) {
      const slot = slotParaHorario(a.horario_inicio)
      if (!map[slot]) map[slot] = []
      map[slot].push(a)
    }
    return map
  }, [filteredAgendamentos])

  // Contadores
  const counts = useMemo(() => ({
    agendadas: agendamentos.filter(a => ['agendada', 'confirmada', 'em_atendimento'].includes(a.status)).length,
    concluidas: agendamentos.filter(a => a.status === 'concluida').length,
    canceladas: agendamentos.filter(a => a.status === 'cancelada').length,
    faltou: agendamentos.filter(a => a.status === 'faltou').length,
    total: agendamentos.length,
  }), [agendamentos])

  const handleCreate = () => {
    if (isProfissional) return
    setEditingAgendamento(null)
    setModalOpen(true)
  }

  const handleEdit = useCallback((agendamento) => {
    if (isProfissional) return
    setEditingAgendamento(agendamento)
    setModalOpen(true)
  }, [isProfissional])

  const handleDelete = useCallback((agendamento) => {
    setCancelScope('single')
    setCancelConfirm({
      open: true,
      id: agendamento.id,
      motivo: '',
      recorrenciaId: agendamento.recorrencia_id || null,
      dataAgendamento: agendamento.data_agendamento || null,
    })
  }, [])

  const confirmCancel = async () => {
    try {
      const { id, motivo, recorrenciaId, dataAgendamento } = cancelConfirm
      if (recorrenciaId && cancelScope !== 'single') {
        const fromDate = cancelScope === 'from_date' ? dataAgendamento : undefined
        await agendamentoService.cancelByRecorrenciaId(recorrenciaId, fromDate, motivo || undefined)
        showToast(cancelScope === 'from_date' ? 'Agendamentos a partir desta data cancelados' : 'Todos os agendamentos da série foram cancelados')
      } else {
        await agendamentoService.cancel(id, motivo || undefined)
        showToast('Agendamento cancelado com sucesso')
      }
      setCancelConfirm({ open: false, id: null, motivo: '', recorrenciaId: null, dataAgendamento: null })
      await loadAgendamentos()
    } catch (err) {
      logger.error(err)
      showToast('Erro ao cancelar agendamento', 'error')
    }
  }

  const handleSave = async () => {
    setModalOpen(false)
    await loadAgendamentos()
    showToast('Agendamento salvo com sucesso')
  }

  const handleExportPdf = async (dataInicio, dataFim) => {
    try {
      setExportingPdf(true)
      const params = new URLSearchParams()
      params.append('data_inicio', dataInicio)
      params.append('data_fim', dataFim)
      if (isProfissional && user?.id) params.append('profissional_id', user.id)
      const response = await api.download(`/agendamentos/export-pdf?${params}`)
      const url = window.URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `agenda_${dataInicio}_${dataFim}.pdf`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      setShowPdfModal(false)
      showToast('PDF exportado com sucesso!')
    } catch {
      showToast('Erro ao exportar agenda em PDF', 'error')
    } finally {
      setExportingPdf(false)
    }
  }

  const selectedDateParsed = parseDateLocal(selectedDate)
  const prevDay = () => setSelectedDate(format(subDays(selectedDateParsed, 1), 'yyyy-MM-dd'))
  const nextDay = () => setSelectedDate(format(addDays(selectedDateParsed, 1), 'yyyy-MM-dd'))

  // Quando o CalendarView muda data, muda selectedDate
  const handleCalendarDateChange = (date) => {
    setSelectedDate(date)
  }

  const closeCancel = () =>
    setCancelConfirm({ open: false, id: null, motivo: '', recorrenciaId: null, dataAgendamento: null })

  const isToday = selectedDate === getTodayBrazil()
  const eyebrow =
    viewMode === 'timeline'
      ? format(selectedDateParsed, "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })
      : format(selectedDateParsed, "MMMM 'de' yyyy", { locale: ptBR })

  return (
    <div className="flex flex-col gap-5">
      {/* Cabeçalho (Agenda.dc.html) */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-sm text-muted-foreground first-letter:uppercase">
            {eyebrow}
            {viewMode === 'timeline' && counts.total > 0 ? ` · ${counts.total} atendimentos` : ''}
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-28">Agenda</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setShowPdfModal(true)}
            disabled={exportingPdf}
            icon={<FileDown className="h-4 w-4" aria-hidden="true" />}
          >
            Exportar PDF
          </Button>
          {!isProfissional && (
            <Button type="button" onClick={handleCreate} icon={<Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />}>
              Novo agendamento
            </Button>
          )}
        </div>
      </header>

      {/* Barra de ferramentas */}
      <div className="flex flex-wrap items-center gap-3">
        {viewMode === 'timeline' && (
          <div className="flex items-center gap-1">
            <button type="button" onClick={prevDay} className={navBtnClass} aria-label="Dia anterior">
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button type="button" onClick={nextDay} className={navBtnClass} aria-label="Próximo dia">
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(getTodayBrazil())}
              disabled={isToday}
              className="h-10 rounded-lg border border-border bg-surface px-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
            >
              Hoje
            </button>
            <label className="sr-only" htmlFor="agenda-data">
              Data
            </label>
            <input
              id="agenda-data"
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="ml-1 h-10 rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
        )}
        {viewMode === 'calendar' && (
          <span className="text-base font-bold text-foreground first-letter:uppercase">
            {format(selectedDateParsed, "MMMM 'de' yyyy", { locale: ptBR })}
          </span>
        )}

        <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center lg:ml-auto lg:w-auto">
          <label className="sr-only" htmlFor="filtro-profissional">
            Profissional
          </label>
          <select
            id="filtro-profissional"
            value={filtros.profissional_id}
            onChange={(e) => setFiltros((f) => ({ ...f, profissional_id: e.target.value }))}
            disabled={isProfissional}
            className={`${filterSelectClass} w-full sm:w-auto sm:max-w-[220px]`}
          >
            <option value="">Todos os profissionais</option>
            {profissionais.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome_completo || p.email}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="filtro-sala">
            Sala
          </label>
          <select
            id="filtro-sala"
            value={filtros.sala_id}
            onChange={(e) => setFiltros((f) => ({ ...f, sala_id: e.target.value }))}
            className={`${filterSelectClass} w-full sm:w-auto sm:max-w-[180px]`}
          >
            <option value="">Todas as salas</option>
            {salas.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="filtro-status">
            Status
          </label>
          <select
            id="filtro-status"
            value={filtros.status}
            onChange={(e) => setFiltros((f) => ({ ...f, status: e.target.value }))}
            className={`${filterSelectClass} w-full sm:w-auto sm:max-w-[180px]`}
          >
            <option value="">Todos os status</option>
            <option value="agendada">A confirmar</option>
            <option value="confirmada">Confirmado</option>
            <option value="em_atendimento">Em atendimento</option>
            <option value="concluida">Concluído</option>
            <option value="faltou">Faltou</option>
            <option value="cancelada">Cancelado</option>
          </select>
          <SegmentedControl
            label="Visualização"
            size="sm"
            value={viewMode}
            onChange={setViewMode}
            className="w-full justify-stretch sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-none"
            options={[
              { value: 'timeline', label: 'Dia', icon: <List className="h-3.5 w-3.5" aria-hidden="true" /> },
              { value: 'calendar', label: 'Mês', icon: <Calendar className="h-3.5 w-3.5" aria-hidden="true" /> },
            ]}
          />
        </div>
      </div>

      {/* Legenda + contadores + busca */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {LEGENDA_STATUS.map(({ color, label }) => (
          <span key={label} className="flex items-center gap-2 text-13 text-secondary">
            <span className={`h-2.5 w-2.5 rounded-[3px] ${color}`} aria-hidden="true" />
            {label}
          </span>
        ))}
        {viewMode === 'timeline' && (
          <div className="flex w-full flex-wrap items-center gap-3 sm:ml-auto sm:w-auto">
            {counts.total > 0 && (
              <span className="text-13 text-muted-foreground">
                <b className="font-semibold text-foreground">{counts.concluidas}</b> concluídos
                {counts.faltou > 0 && (
                  <>
                    {' · '}
                    <b className="font-semibold text-danger">{counts.faltou}</b> faltas
                  </>
                )}
                {counts.canceladas > 0 && (
                  <>
                    {' · '}
                    <b className="font-semibold text-foreground">{counts.canceladas}</b> cancelados
                  </>
                )}
              </span>
            )}
            <SearchInput
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar paciente..."
              label="Buscar paciente"
              icon={<Search className="h-4 w-4" aria-hidden="true" />}
              className="h-10 w-full sm:w-56"
            />
          </div>
        )}
      </div>

      {/* Erro */}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-danger-200 bg-danger-soft p-3 text-sm text-danger"
        >
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={loadAgendamentos}
            className="rounded font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Tentar novamente
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-start gap-6">
        {/* ─── CONTEÚDO: LINHA DO TEMPO ou CALENDÁRIO ─────────────── */}
        <section
          aria-label={viewMode === 'calendar' ? 'Calendário mensal' : 'Agenda do dia'}
          className="min-w-0 flex-[999_1_560px] overflow-hidden rounded-2xl border border-border bg-surface"
        >
          {loading ? (
            <div className="p-5" role="status" aria-label="Carregando agenda">
              <LoadingSkeleton rows={6} />
            </div>
          ) : viewMode === 'calendar' ? (
            <div className="p-4">
              <CalendarView
                agendamentos={filteredAgendamentos}
                selectedDate={selectedDate}
                onDateChange={handleCalendarDateChange}
                onAgendamentoClick={isProfissional ? undefined : handleEdit}
              />
            </div>
          ) : (
            <div className="py-2">
              {SLOTS.map((slot) => {
                const items = agendamentosPorSlot[slot] || []
                const isEmpty = items.length === 0
                const isHourMark = slot.endsWith(':00')

                return (
                  <div
                    key={slot}
                    className={`flex items-start ${isHourMark ? 'border-t border-border-subtle first:border-t-0' : ''}`}
                  >
                    <div
                      className={`w-16 flex-shrink-0 pr-2.5 pt-2.5 text-right text-xs tabular-nums ${isHourMark ? 'font-medium text-muted-foreground' : 'text-transparent'}`}
                      aria-hidden={!isHourMark}
                    >
                      {isHourMark ? slot : ''}
                    </div>
                    <div className="w-px flex-shrink-0 self-stretch bg-border-subtle" />
                    <div className="min-h-[40px] min-w-0 flex-1 py-1 pl-3">
                      {isEmpty ? (
                        <div className="min-h-[32px]" />
                      ) : (
                        <div className="space-y-1 pr-3 sm:pr-4">
                          {items.map((agendamento) => (
                            <AgendamentoCard
                              key={agendamento.id}
                              agendamento={agendamento}
                              onEdit={handleEdit}
                              onDelete={handleDelete}
                              onRefresh={loadAgendamentos}
                              showToast={showToast}
                              compact={true}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Mini-calendário (navegação rápida por data) */}
        {viewMode === 'timeline' && (
          <aside
            aria-label="Escolher data"
            className="min-w-0 flex-[1_1_280px] rounded-2xl border border-border bg-surface p-4 xl:sticky xl:top-4 xl:max-w-[320px]"
          >
            <MiniCalendario selectedDate={selectedDate} onDateChange={(d) => setSelectedDate(d)} agendamentos={agendamentos} />
          </aside>
        )}
      </div>

      {/* ─── Modal criação/edição ────────────────────────────────── */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingAgendamento ? 'Editar agendamento' : 'Novo agendamento'}
        size="lg"
      >
        <AgendamentoForm
          agendamento={editingAgendamento}
          onSuccess={handleSave}
          onCancel={() => setModalOpen(false)}
        />
      </Modal>

      {/* ─── Modal cancelamento ─────────────────────────────────── */}
      <Modal
        isOpen={cancelConfirm.open}
        onClose={closeCancel}
        title="Cancelar agendamento"
        description='O status será alterado para "Cancelado".'
        size="sm"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={closeCancel}>
              Voltar
            </Button>
            <Button type="button" variant="danger" onClick={confirmCancel}>
              Confirmar cancelamento
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {cancelConfirm.recorrenciaId && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-13 font-semibold text-secondary">Este agendamento é recorrente</legend>
              {[
                { value: 'single', label: 'Cancelar só este' },
                { value: 'from_date', label: 'Cancelar este e os futuros da série' },
                { value: 'all', label: 'Cancelar todos da série' },
              ].map(({ value, label }) => (
                <label
                  key={value}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-colors ${cancelScope === value ? 'border-2 border-primary bg-primary-tint' : 'border-input hover:bg-surface-2'}`}
                >
                  <input
                    type="radio"
                    name="cancelScope"
                    value={value}
                    checked={cancelScope === value}
                    onChange={() => setCancelScope(value)}
                    className="h-4 w-4 accent-primary"
                  />
                  <span className="text-sm text-foreground">{label}</span>
                </label>
              ))}
            </fieldset>
          )}

          <Textarea
            label="Motivo do cancelamento (opcional)"
            value={cancelConfirm.motivo}
            onChange={(e) => setCancelConfirm((prev) => ({ ...prev, motivo: e.target.value }))}
            rows={3}
            placeholder="Ex.: paciente solicitou remarcação..."
          />
        </div>
      </Modal>

      {/* ─── Modal PDF ───────────────────────────────────────────── */}
      <ModalExportPdf
        isOpen={showPdfModal}
        onClose={() => setShowPdfModal(false)}
        onExport={handleExportPdf}
        exporting={exportingPdf}
      />

      <Toast
        show={toast.show}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast((prev) => ({ ...prev, show: false }))}
      />
    </div>
  )
}
