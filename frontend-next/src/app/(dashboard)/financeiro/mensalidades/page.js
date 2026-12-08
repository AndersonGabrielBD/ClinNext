'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { mensalidadeService } from '@/services/mensalidadeService'
import { pacienteService } from '@/services/pacienteService'
import { profissionalService } from '@/services/profissionalService'
import { pacoteService } from '@/services/pacoteService'
import { getUserRole } from '@/utils/auth'
import { canAccessModule } from '@/utils/roles'
import { getTodayBrazil, getFirstDayOfMonthBrazil, getCurrentYearMonthBrazil, parseDateSafe } from '@/lib/dateUtils'
import {
  DollarSign,
  Edit,
  AlertCircle,
  Plus,
  Archive,
  Clock,
  ShieldX,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Search,
  RotateCcw,
} from 'lucide-react'
import { startOfMonth, endOfMonth, eachDayOfInterval, getDay, format, addMonths, subMonths, isSameMonth, isToday, getDate } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import StatCard from '@/components/ui/StatCard'
import Progress from '@/components/ui/Progress'
import PageHeader from '@/components/ui/PageHeader'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { Input, Select, Textarea, SearchInput } from '@/components/ui/Field'
import { FilterTabs, SegmentedControl } from '@/components/ui/Tabs'
import Modal from '@/components/common/Modal'
import Toast from '@/components/common/Toast'

const formatCurrency = (value) => {
  if (!value && value !== 0) return 'R$ 0,00'
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

const normalizeDateKey = (val) => {
  if (val == null) return ''
  if (typeof val === 'string') return val.slice(0, 10)
  if (val instanceof Date) return format(val, 'yyyy-MM-dd')
  if (typeof val === 'object' && typeof val.toISOString === 'function') return val.toISOString().slice(0, 10)
  return String(val).slice(0, 10)
}

const METODOS_PAGAMENTO = [
  { value: 'pix', label: 'PIX' },
  { value: 'cartao', label: 'Cartão' },
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'transferencia', label: 'Transferência' },
  { value: 'cheque', label: 'Cheque' },
]

export default function MensalidadesPage() {
  const router = useRouter()
  const [hasAccess, setHasAccess] = useState(null)
  const [mensalidades, setMensalidades] = useState([])
  const [mensalidadesInativas, setMensalidadesInativas] = useState([])
  const [pagamentosMesMap, setPagamentosMesMap] = useState({})
  const [proximosVencimentos, setProximosVencimentos] = useState([])
  const [estatisticas, setEstatisticas] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [selectedMensalidade, setSelectedMensalidade] = useState(null)
  const [pacientes, setPacientes] = useState([])
  const [profissionais, setProfissionais] = useState([])
  const [abaAtiva, setAbaAtiva] = useState('ativas')
  const [calendarioMesAno, setCalendarioMesAno] = useState(() => {
    const { year, month } = getCurrentYearMonthBrazil()
    return { year, month }
  })
  const [pagamentosCalendario, setPagamentosCalendario] = useState([])
  const [loadingCalendario, setLoadingCalendario] = useState(false)
  const [diaSelecionado, setDiaSelecionado] = useState(null)

  const [pagamentoParaPagar, setPagamentoParaPagar] = useState(null)
  const [valorPagoModal, setValorPagoModal] = useState('')
  const [metodoPagamentoModal, setMetodoPagamentoModal] = useState('pix')
  const [observacoesPagamentoModal, setObservacoesPagamentoModal] = useState('')

  const [toast, setToast] = useState({ show: false, message: '', type: '' })
  const [confirmDialog, setConfirmDialog] = useState({ show: false, message: '', onConfirm: null })
  const [busca, setBusca] = useState('')
  const [filtroSituacao, setFiltroSituacao] = useState('todas')

  useEffect(() => {
    const userRole = getUserRole()
    const canAccess = canAccessModule(userRole, 'financeiro')
    setHasAccess(canAccess)
    if (!canAccess && userRole) {
      const timeout = setTimeout(() => router.push('/pacientes'), 2000)
      return () => clearTimeout(timeout)
    }
  }, [router])

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type })
    setTimeout(() => setToast((prev) => ({ ...prev, show: false })), 3000)
  }

  const showConfirm = (message, onConfirm) => {
    setConfirmDialog({ show: true, message, onConfirm })
  }

  const getUltimoDiaMes = (year, month) => new Date(year, month, 0).getDate()

  const getDiasAteVencimento = (mensalidade) => {
    const dia = Number(mensalidade?.dia_vencimento)
    if (!dia || dia < 1 || dia > 31) return null
    const hoje = new Date()
    hoje.setHours(0, 0, 0, 0)
    const y = hoje.getFullYear()
    const m = hoje.getMonth()
    const ultimoDia = getUltimoDiaMes(y, m + 1)
    const diaVenc = Math.min(dia, ultimoDia)
    let vencimento = new Date(y, m, diaVenc)
    if (vencimento < hoje) {
      const nextM = m + 1
      const nextY = nextM > 11 ? y + 1 : y
      const nextMNorm = nextM % 12
      const ultimoProx = getUltimoDiaMes(nextY, nextMNorm + 1)
      vencimento = new Date(nextY, nextMNorm, Math.min(dia, ultimoProx))
    }
    return Math.ceil((vencimento - hoje) / (1000 * 60 * 60 * 24))
  }

  const deveExibirLembrete = (dias) => dias !== null && dias > 0 && dias <= 3

  const proximosVencimentosFromDia = (() => {
    const list = []
    const hoje = new Date()
    hoje.setHours(0, 0, 0, 0)
    const y = hoje.getFullYear()
    const m = hoje.getMonth()
    for (const men of mensalidades) {
      const dias = getDiasAteVencimento(men)
      if (dias == null || dias < 0 || dias > 3) continue
      const pag = pagamentosMesMap[men.id]
      if (!pag || String(pag.status || '').toLowerCase() === 'pago') continue
      const ultimoDia = getUltimoDiaMes(y, m + 1)
      const diaVen = Math.min(Number(men.dia_vencimento) || 1, ultimoDia)
      const dataVenc = new Date(y, m, diaVen)
      list.push({
        pagamento_id: pag.id,
        id: pag.id,
        paciente_nome: men.paciente_nome || 'Paciente',
        profissional_nome: men.profissional_nome,
        valor_pago: pag.valor_pago ?? men.valor_mensalidade,
        valor_mensalidade: men.valor_mensalidade,
        data_vencimento: format(dataVenc, 'yyyy-MM-dd'),
        dias_ate_vencimento: dias,
      })
    }
    return list.sort((a, b) => a.dias_ate_vencimento - b.dias_ate_vencimento)
  })()

  const getCorLembrete = (dias) => {
    if (!dias || dias <= 0) return null
    if (dias === 1) return 'bg-red-50 border-red-200'
    return 'bg-yellow-50 border-yellow-200'
  }

  useEffect(() => {
    if (hasAccess === true) {
      loadData()
      loadPacientes()
    }
  }, [hasAccess])

  useEffect(() => {
    if (hasAccess !== true) return
    ;(async () => {
      try {
        const data = await pacoteService.getProfissionais()
        setProfissionais(Array.isArray(data) ? data : [])
      } catch {
        setProfissionais([])
      }
    })()
  }, [hasAccess])

  useEffect(() => {
    if (hasAccess === true && abaAtiva === 'calendario') {
      loadPagamentosCalendario(calendarioMesAno.year, calendarioMesAno.month)
    }
  }, [hasAccess, abaAtiva, calendarioMesAno.year, calendarioMesAno.month])

  const loadData = async () => {
    try {
      setLoading(true)
      const mesReferencia = getFirstDayOfMonthBrazil()
      const [mensalidadesAtivasData, mensalidadesInativasData, vencimentosData, statsData, pagamentosMes] = await Promise.all([
        mensalidadeService.getAll(true),
        mensalidadeService.getAll(false),
        mensalidadeService.getProximosVencimentos(3),
        mensalidadeService.getEstatisticas(),
        mensalidadeService.getPagamentos({ mes_referencia: mesReferencia }),
      ])
      const pagamentosMesList = pagamentosMes || []
      const pagamentosPorMensalidade = pagamentosMesList.reduce((acc, pagamento) => {
        const mid = pagamento?.mensalidade_id ?? pagamento?.mensalidadeId
        if (mid) acc[mid] = pagamento
        return acc
      }, {})
      const sortMensal = (arr) =>
        [...(arr || [])].sort((a, b) => {
          const byP = (a.paciente_nome || '').localeCompare(b.paciente_nome || '', 'pt-BR', { sensitivity: 'base' })
          if (byP !== 0) return byP
          return (a.profissional_nome || '').localeCompare(b.profissional_nome || '', 'pt-BR', { sensitivity: 'base' })
        })
      setMensalidades(sortMensal(mensalidadesAtivasData))
      setMensalidadesInativas(sortMensal(mensalidadesInativasData))
      setPagamentosMesMap(pagamentosPorMensalidade)
      setProximosVencimentos(vencimentosData)
      setEstatisticas(statsData)
    } catch (error) {
      showToast(error.message || 'Erro ao carregar dados financeiros', 'error')
    } finally {
      setLoading(false)
    }
  }

  const loadPacientes = async () => {
    try {
      const userRole = getUserRole()
      const isProfissional = ['fono', 'medico', 'profissional'].includes(userRole)
      const data = isProfissional
        ? await profissionalService.getMyPacientes({ ativo: true })
        : await pacienteService.getAll({ ativo: true })
      setPacientes(Array.isArray(data) ? data : [])
    } catch {
      setPacientes([])
    }
  }

  const loadPagamentosCalendario = async (year, month) => {
    try {
      setLoadingCalendario(true)
      const mesRef = `${year}-${String(month).padStart(2, '0')}-01`
      const data = await mensalidadeService.getPagamentos({ mes_referencia: mesRef })
      setPagamentosCalendario(Array.isArray(data) ? data : [])
    } catch (error) {
      setPagamentosCalendario([])
      showToast(error.message || 'Erro ao carregar calendário', 'error')
    } finally {
      setLoadingCalendario(false)
    }
  }

  const getEventosPorDiaCalendario = (year, month) => {
    const lastDay = getDate(endOfMonth(new Date(year, month - 1, 1)))
    const mesRef = `${year}-${String(month).padStart(2, '0')}-01`
    const eventosPorData = {}
    const list = Array.isArray(mensalidades) ? mensalidades : []
    const pagamentos = Array.isArray(pagamentosCalendario) ? pagamentosCalendario : []
    for (const m of list) {
      const diaVen = Math.min(Number(m.dia_vencimento) || 1, lastDay)
      const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(diaVen).padStart(2, '0')}`
      const mId = m.id ? String(m.id) : ''
      const pagamento = pagamentos.find(p => {
        const pMid = String(p.mensalidade_id || p.mensalidadeId || '')
        const pMesRef = normalizeDateKey(p.mes_referencia)
        return pMid === mId && pMesRef === mesRef
      })
      const status = pagamento
        ? (String(pagamento.status || '').toLowerCase() === 'pago' ? 'pago' : 'pendente')
        : 'previsto'
      const evento = {
        id: pagamento?.id || `previsto-${m.id}-${dateKey}`,
        mensalidade_id: m.id,
        paciente_nome: m.paciente_nome || 'Paciente',
        profissional_nome: m.profissional_nome,
        valor_mensalidade: m.valor_mensalidade,
        valor_pago: pagamento != null ? (pagamento.valor_pago ?? pagamento.valor_mensalidade ?? m.valor_mensalidade) : m.valor_mensalidade,
        status,
        pagamento: pagamento || null,
        data_vencimento: dateKey,
      }
      if (!eventosPorData[dateKey]) eventosPorData[dateKey] = []
      eventosPorData[dateKey].push(evento)
    }
    return eventosPorData
  }

  const abrirModalMarcarPago = (pagamento) => {
    const valor = pagamento.valor_pago ?? pagamento.valor_mensalidade ?? 0
    setPagamentoParaPagar(pagamento)
    setValorPagoModal(String(valor))
    setMetodoPagamentoModal('pix')
    setObservacoesPagamentoModal(pagamento.observacoes || '')
  }

  const handleConfirmarMarcarPago = async (e) => {
    e.preventDefault()
    const paymentId = pagamentoParaPagar?.pagamento_id ?? pagamentoParaPagar?.id
    if (!paymentId) { showToast('ID do pagamento não encontrado', 'error'); return }
    const valor = parseFloat(valorPagoModal)
    if (Number.isNaN(valor) || valor <= 0) { showToast('Informe um valor válido', 'error'); return }
    try {
      await mensalidadeService.marcarPago(paymentId, {
        metodo_pagamento: metodoPagamentoModal,
        valor_pago: valor,
        observacoes: observacoesPagamentoModal.trim() || undefined,
      })
      showToast('Pagamento registrado com sucesso!')
      setPagamentoParaPagar(null)
      await loadData()
      if (abaAtiva === 'calendario') loadPagamentosCalendario(calendarioMesAno.year, calendarioMesAno.month)
      if (diaSelecionado) setDiaSelecionado(null)
    } catch (error) {
      showToast(error.message || 'Erro ao marcar pagamento', 'error')
    }
  }

  const handleSalvarStatusPagamento = async (mensalidade, status) => {
    const pagamentoMes = pagamentosMesMap[mensalidade.id]
    if (!pagamentoMes?.id) { showToast('Pagamento do mês atual não encontrado', 'error'); return }
    try {
      if (status === 'pago') {
        await mensalidadeService.marcarPago(pagamentoMes.id, {
          metodo_pagamento: 'pix',
          valor_pago: pagamentoMes.valor_pago || mensalidade.valor_mensalidade,
        })
      } else {
        await mensalidadeService.marcarPendente(pagamentoMes.id)
      }
      showToast(`Pagamento marcado como ${status === 'pago' ? 'pago' : 'pendente'}!`)
      await loadData()
      const { year, month } = getCurrentYearMonthBrazil()
      if (calendarioMesAno.year === year && calendarioMesAno.month === month) {
        await loadPagamentosCalendario(calendarioMesAno.year, calendarioMesAno.month)
      }
    } catch (error) {
      showToast(error.message || 'Erro ao salvar status', 'error')
    }
  }

  const handleEditarMensalidade = (mensalidade) => {
    setSelectedMensalidade(mensalidade)
    setShowModal(true)
  }

  const handleSalvarMensalidade = async (e) => {
    e.preventDefault()
    const formData = new FormData(e.target)
    const observacoes = formData.get('observacoes')?.toString().trim() || undefined
    try {
      if (selectedMensalidade?.id) {
        const novoDia = parseInt(formData.get('dia_vencimento'), 10)
        const profissionalIdRaw = formData.get('profissional_id')?.toString().trim()
        await mensalidadeService.update(selectedMensalidade.id, {
          valor_mensalidade: parseFloat(formData.get('valor')),
          dia_vencimento: novoDia,
          observacoes,
          profissional_id: profissionalIdRaw || null,
        })
        const { year, month } = getCurrentYearMonthBrazil()
        const pagamentoMes = pagamentosMesMap[selectedMensalidade.id]
        if (pagamentoMes?.id) {
          const ultimoDia = getUltimoDiaMes(year, month)
          const diaAjustado = Math.min(novoDia, ultimoDia)
          const novaData = `${year}-${String(month).padStart(2, '0')}-${String(diaAjustado).padStart(2, '0')}`
          await mensalidadeService.alterarVencimento(pagamentoMes.id, novaData)
        }
        showToast('Mensalidade atualizada!')
      } else {
        const profissionalIdNovo = formData.get('profissional_id')?.toString().trim()
        if (!profissionalIdNovo) {
          showToast('Selecione o profissional vinculado a esta mensalidade', 'error')
          return
        }
        await mensalidadeService.create({
          paciente_id: formData.get('paciente_id'),
          valor_mensalidade: parseFloat(formData.get('valor')),
          dia_vencimento: parseInt(formData.get('dia_vencimento')),
          observacoes,
          profissional_id: profissionalIdNovo,
        })
        showToast('Mensalidade criada!')
      }
      setShowModal(false)
      setSelectedMensalidade(null)
      loadData()
    } catch (error) {
      showToast(error.message || 'Erro ao salvar mensalidade', 'error')
    }
  }

  const handleToggleAtivo = async (mensalidade) => {
    showConfirm(
      `Deseja ${mensalidade.ativo ? 'desativar' : 'ativar'} esta mensalidade?`,
      async () => {
        try {
          await mensalidadeService.update(mensalidade.id, { ativo: !mensalidade.ativo })
          showToast(`Mensalidade ${mensalidade.ativo ? 'desativada' : 'ativada'}!`)
          loadData()
        } catch (error) {
          showToast(error.message || 'Erro ao alterar status', 'error')
        }
      }
    )
  }

  if (hasAccess === false) {
    return (
      <div className="flex h-96 flex-col items-center justify-center text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-danger-soft">
          <ShieldX className="h-8 w-8 text-danger" aria-hidden="true" />
        </div>
        <h2 className="mb-2 text-xl font-bold text-foreground">Acesso negado</h2>
        <p className="mb-4 text-muted-foreground">Você não tem permissão para acessar esta página.</p>
        <p className="text-sm text-muted-foreground" role="status">
          Redirecionando...
        </p>
      </div>
    )
  }

  if (hasAccess === null || loading) {
    return (
      <div className="flex h-96 items-center justify-center" role="status" aria-label="Carregando mensalidades">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-border border-t-primary" />
      </div>
    )
  }

  // ─── Derivados para a tela (mesmos dados já carregados) ────────────────────
  const hojeStr = getTodayBrazil()
  const situacaoDe = (mensalidade) => {
    const pag = pagamentosMesMap[mensalidade.id]
    if (!pag) return 'sem_pagamento'
    const st = String(pag.status || '').toLowerCase()
    if (st === 'pago') return 'paga'
    const venc = normalizeDateKey(pag.data_vencimento)
    if (venc && venc < hojeStr) return 'atrasada'
    return 'em_aberto'
  }
  const SITUACAO_LABEL = { paga: 'Paga', em_aberto: 'Em aberto', atrasada: 'Atrasada', sem_pagamento: 'Sem cobrança' }
  const SITUACAO_TONE = { paga: 'success', em_aberto: 'neutral', atrasada: 'danger', sem_pagamento: 'warning' }

  const contagem = mensalidades.reduce(
    (acc, m) => {
      acc[situacaoDe(m)] += 1
      return acc
    },
    { paga: 0, em_aberto: 0, atrasada: 0, sem_pagamento: 0 }
  )
  const comCobranca = contagem.paga + contagem.em_aberto + contagem.atrasada
  const adimplencia = comCobranca > 0 ? (contagem.paga / comCobranca) * 100 : null
  const valorAtraso = mensalidades
    .filter((m) => situacaoDe(m) === 'atrasada')
    .reduce((acc, m) => acc + Number(pagamentosMesMap[m.id]?.valor_pago ?? m.valor_mensalidade ?? 0), 0)

  const baseLista = abaAtiva === 'inativas' ? mensalidadesInativas : mensalidades
  const termo = busca.trim().toLowerCase()
  const lista = baseLista.filter((m) => {
    if (termo) {
      const alvo = `${m.paciente_nome || ''} ${m.profissional_nome || ''}`.toLowerCase()
      if (!alvo.includes(termo)) return false
    }
    if (abaAtiva === 'ativas' && filtroSituacao !== 'todas') return situacaoDe(m) === filtroSituacao
    return true
  })

  const mesLabelRaw = format(new Date(), "MMMM 'de' yyyy", { locale: ptBR })
  const mesLabel = mesLabelRaw.charAt(0).toUpperCase() + mesLabelRaw.slice(1)

  const gerarPagamentos = async () => {
    try {
      await mensalidadeService.gerarPagamentosMesAtual()
      showToast('Pagamentos do mês gerados.')
      loadData()
    } catch (err) {
      showToast(err.message || 'Erro ao gerar pagamentos', 'error')
    }
  }

  const fecharModalMensalidade = () => {
    setShowModal(false)
    setSelectedMensalidade(null)
  }

  const iconBtn =
    'flex h-9 w-9 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-surface-3 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40'

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        className="mb-0"
        eyebrow={mesLabel}
        title="Mensalidades"
        actions={
          <>
            {abaAtiva === 'ativas' && mensalidades.length > 0 && (
              <Button type="button" variant="secondary" onClick={gerarPagamentos} icon={<CalendarDays className="h-4 w-4" aria-hidden="true" />}>
                Gerar mensalidades do mês
              </Button>
            )}
            <Button
              type="button"
              onClick={() => {
                setSelectedMensalidade(null)
                setShowModal(true)
              }}
              icon={<Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />}
            >
              Nova mensalidade
            </Button>
          </>
        }
      />

      {/* Resumo (Mensalidades.dc.html) */}
      {estatisticas && (
        <section aria-label="Resumo" className="grid grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-4">
          <StatCard
            size="md"
            label="Recebido no mês"
            value={formatCurrency(estatisticas.valor_total_recebido_mes)}
            hint={`${contagem.paga} mensalidades pagas`}
          />
          <StatCard
            size="md"
            label="A receber"
            value={formatCurrency(estatisticas.valor_total_pendente)}
            hint={`${estatisticas.total_pagamentos_pendentes ?? contagem.em_aberto + contagem.atrasada} pendentes`}
          />
          <StatCard
            size="md"
            label="Em atraso"
            value={formatCurrency(valorAtraso)}
            valueTone={valorAtraso > 0 ? 'danger' : undefined}
            hint={`${contagem.atrasada} paciente${contagem.atrasada === 1 ? '' : 's'}`}
          />
          <StatCard
            size="md"
            label="Adimplência"
            value={adimplencia === null ? '—' : `${adimplencia.toFixed(1).replace('.', ',')}%`}
            hint={adimplencia === null ? `${estatisticas.total_mensalidades_ativas ?? mensalidades.length} ativas` : undefined}
          >
            {adimplencia !== null && <Progress value={adimplencia} max={100} label="Adimplência" />}
          </StatCard>
        </section>
      )}

      {/* Vencimentos próximos */}
      {abaAtiva === 'ativas' && proximosVencimentosFromDia.length > 0 && (
        <section
          aria-label="Pagamentos próximos do vencimento"
          className="rounded-2xl border border-warning-200 bg-warning-50 p-4 sm:p-5"
        >
          <h2 className="mb-3 flex items-center gap-2 text-15 font-bold text-warning-800">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
            Vencem nos próximos dias
          </h2>
          <ul className="flex flex-col gap-2">
            {proximosVencimentosFromDia.map((venc) => (
              <li
                key={venc.pagamento_id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning-100 bg-surface px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">{venc.paciente_nome}</p>
                  <p className="text-13 text-muted-foreground">
                    {venc.profissional_nome ? `${venc.profissional_nome} · ` : ''}
                    vence em {venc.dias_ate_vencimento} dia{venc.dias_ate_vencimento !== 1 ? 's' : ''} (
                    {(() => {
                      const date = parseDateSafe(venc.data_vencimento)
                      return date ? date.toLocaleDateString('pt-BR') : '-'
                    })()}
                    )
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold tabular-nums text-foreground">{formatCurrency(venc.valor_pago)}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="soft"
                    onClick={() =>
                      abrirModalMarcarPago({ ...venc, id: venc.pagamento_id, profissional_nome: venc.profissional_nome })
                    }
                  >
                    Dar baixa
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Lista / calendário */}
      <section aria-label="Mensalidades" className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-4 py-3">
          <FilterTabs
            label="Visualização"
            value={abaAtiva}
            onChange={setAbaAtiva}
            options={[
              { value: 'ativas', label: 'Ativas', count: mensalidades.length },
              { value: 'inativas', label: 'Inativas', count: mensalidadesInativas.length },
              { value: 'calendario', label: 'Calendário' },
            ]}
          />
          {abaAtiva !== 'calendario' && (
            <SearchInput
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar paciente"
              label="Buscar paciente"
              icon={<Search className="h-4 w-4" aria-hidden="true" />}
              className="h-10 w-full sm:w-[260px]"
            />
          )}
        </div>

        {abaAtiva === 'ativas' && (
          <div className="border-b border-border-subtle px-4 py-2.5">
            <SegmentedControl
              label="Situação do pagamento do mês"
              size="sm"
              value={filtroSituacao}
              onChange={setFiltroSituacao}
              options={[
                { value: 'todas', label: 'Todas', count: mensalidades.length },
                { value: 'em_aberto', label: 'Em aberto', count: contagem.em_aberto },
                { value: 'atrasada', label: 'Atrasadas', count: contagem.atrasada },
                { value: 'paga', label: 'Pagas', count: contagem.paga },
                ...(contagem.sem_pagamento > 0
                  ? [{ value: 'sem_pagamento', label: 'Sem cobrança', count: contagem.sem_pagamento }]
                  : []),
              ]}
            />
          </div>
        )}

        {abaAtiva === 'calendario' ? (
          <div className="p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Mês anterior"
                  onClick={() =>
                    setCalendarioMesAno((prev) => {
                      const d = subMonths(new Date(prev.year, prev.month - 1, 1), 1)
                      return { year: d.getFullYear(), month: d.getMonth() + 1 }
                    })
                  }
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-border text-secondary hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Próximo mês"
                  onClick={() =>
                    setCalendarioMesAno((prev) => {
                      const d = addMonths(new Date(prev.year, prev.month - 1, 1), 1)
                      return { year: d.getFullYear(), month: d.getMonth() + 1 }
                    })
                  }
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-border text-secondary hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <h2 className="ml-2 text-base font-bold capitalize text-foreground" aria-live="polite">
                  {format(new Date(calendarioMesAno.year, calendarioMesAno.month - 1, 1), 'MMMM yyyy', { locale: ptBR })}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-13 text-secondary">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-success-500" aria-hidden="true" /> Paga
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-warning-500" aria-hidden="true" /> Pendente
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-neutral-300" aria-hidden="true" /> Prevista
                </span>
              </div>
            </div>

            {loadingCalendario ? (
              <div className="flex items-center justify-center py-16" role="status" aria-label="Carregando calendário">
                <div className="h-10 w-10 animate-spin rounded-full border-2 border-border border-t-primary" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <div className="min-w-[640px]">
                  <div className="grid grid-cols-7 border-b border-border">
                    {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((dia) => (
                      <div key={dia} className="px-2 py-2 text-center text-13 font-medium text-muted-foreground">
                        {dia}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7">
                    {(() => {
                      const mesAtual = new Date(calendarioMesAno.year, calendarioMesAno.month - 1, 1)
                      const inicio = startOfMonth(mesAtual)
                      const fim = endOfMonth(mesAtual)
                      const diasDoMes = eachDayOfInterval({ start: inicio, end: fim })
                      const primeiroDiaSemana = getDay(inicio)
                      const celulasVaziasInicio = Array.from({ length: primeiroDiaSemana }, (_, i) => i)
                      const totalCelulas = 42
                      const celulasVaziasFim = Array.from(
                        { length: Math.max(0, totalCelulas - primeiroDiaSemana - diasDoMes.length) },
                        (_, i) => i
                      )
                      const eventosPorData = getEventosPorDiaCalendario(calendarioMesAno.year, calendarioMesAno.month)
                      const getEventosDoDia = (date) => eventosPorData[format(date, 'yyyy-MM-dd')] || []
                      const statusClass = (status) => {
                        if (status === 'pago') return 'bg-success-soft text-success'
                        if (status === 'pendente') return 'bg-warning-soft text-warning'
                        return 'bg-surface-3 text-secondary'
                      }
                      return (
                        <>
                          {celulasVaziasInicio.map((i) => (
                            <div key={`empty-${i}`} className="min-h-[96px] border-b border-r border-border-subtle bg-surface-2" />
                          ))}
                          {diasDoMes.map((dia) => {
                            const eventosDia = getEventosDoDia(dia)
                            const hoje = isToday(dia)
                            const clicavel = eventosDia.length > 0
                            return (
                              <div
                                key={dia.getTime()}
                                role={clicavel ? 'button' : undefined}
                                tabIndex={clicavel ? 0 : undefined}
                                aria-label={
                                  clicavel
                                    ? `${format(dia, "d 'de' MMMM", { locale: ptBR })}: ${eventosDia.length} vencimento(s)`
                                    : undefined
                                }
                                className={`flex min-h-[96px] flex-col border-b border-r border-border-subtle p-1.5 ${clicavel ? 'cursor-pointer hover:bg-primary-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary' : ''}`}
                                onClick={() => clicavel && setDiaSelecionado({ date: dia, pagamentos: eventosDia })}
                                onKeyDown={(e) => {
                                  if (clicavel && (e.key === 'Enter' || e.key === ' ')) {
                                    e.preventDefault()
                                    setDiaSelecionado({ date: dia, pagamentos: eventosDia })
                                  }
                                }}
                              >
                                <span
                                  className={`mb-1 flex h-7 w-7 items-center justify-center text-13 font-semibold tabular-nums ${hoje ? 'rounded-full bg-primary text-primary-foreground' : 'text-secondary'}`}
                                >
                                  {format(dia, 'd')}
                                </span>
                                <div className="flex-1 space-y-0.5 overflow-hidden">
                                  {eventosDia.slice(0, 3).map((ev) => (
                                    <div
                                      key={ev.id}
                                      className={`truncate rounded px-1.5 py-0.5 text-xs font-medium ${statusClass(ev.status)}`}
                                      title={ev.profissional_nome ? `${ev.paciente_nome} · ${ev.profissional_nome}` : ev.paciente_nome}
                                    >
                                      {ev.paciente_nome}
                                    </div>
                                  ))}
                                  {eventosDia.length > 3 && (
                                    <div className="px-1 text-xs font-semibold text-primary">+{eventosDia.length - 3}</div>
                                  )}
                                </div>
                              </div>
                            )
                          })}
                          {celulasVaziasFim.map((i) => (
                            <div key={`empty-end-${i}`} className="min-h-[96px] border-b border-r border-border-subtle bg-surface-2" />
                          ))}
                        </>
                      )
                    })()}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : lista.length === 0 ? (
          <div className="px-4 py-12 text-center text-muted-foreground">
            <DollarSign className="mx-auto mb-3 h-10 w-10 text-neutral-300" aria-hidden="true" />
            <p className="font-medium">
              {termo || filtroSituacao !== 'todas'
                ? 'Nenhuma mensalidade encontrada com esses filtros.'
                : abaAtiva === 'ativas'
                  ? 'Nenhuma mensalidade ativa.'
                  : 'Nenhuma mensalidade inativa.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead>
                <tr className="bg-surface-2 text-left text-xs text-muted-foreground">
                  <th scope="col" className="border-b border-border px-5 py-3 font-semibold">Paciente</th>
                  <th scope="col" className="border-b border-border px-3 py-3 font-semibold">Vencimento</th>
                  <th scope="col" className="border-b border-border px-3 py-3 text-right font-semibold">Valor</th>
                  {abaAtiva === 'ativas' && (
                    <>
                      <th scope="col" className="border-b border-border px-3 py-3 font-semibold">Forma</th>
                      <th scope="col" className="border-b border-border px-3 py-3 font-semibold">Situação</th>
                    </>
                  )}
                  <th scope="col" className="border-b border-border px-5 py-3 text-right font-semibold">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {lista.map((mensalidade) => {
                  const pagamentoMes = pagamentosMesMap[mensalidade.id]
                  const statusPagamento = pagamentoMes?.status || 'sem_pagamento'
                  const situacao = situacaoDe(mensalidade)
                  const diasAteVencimento = getDiasAteVencimento(mensalidade)
                  const exibirLembrete = abaAtiva === 'ativas' && deveExibirLembrete(diasAteVencimento) && statusPagamento !== 'pago'
                  const abrirBaixa = () =>
                    pagamentoMes &&
                    abrirModalMarcarPago({
                      ...pagamentoMes,
                      paciente_nome: mensalidade.paciente_nome,
                      profissional_nome: mensalidade.profissional_nome,
                      valor_pago: pagamentoMes.valor_pago ?? mensalidade.valor_mensalidade,
                      valor_mensalidade: mensalidade.valor_mensalidade,
                    })
                  return (
                    <tr key={mensalidade.id} className={exibirLembrete ? 'bg-warning-50' : ''}>
                      <td className="border-b border-border-subtle px-5 py-3">
                        <div className="flex flex-col gap-px">
                          <span className="font-semibold text-foreground">{mensalidade.paciente_nome}</span>
                          <span className="text-xs text-muted-foreground">
                            {mensalidade.profissional_nome || 'Sem profissional'}
                            {mensalidade.observacoes ? ` · ${mensalidade.observacoes}` : ''}
                          </span>
                        </div>
                      </td>
                      <td className="border-b border-border-subtle px-3 py-3 tabular-nums text-secondary">
                        Dia {mensalidade.dia_vencimento}
                        {exibirLembrete && (
                          <span className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-warning">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            {diasAteVencimento === 1 ? 'vence amanhã' : `em ${diasAteVencimento} dias`}
                          </span>
                        )}
                      </td>
                      <td className="border-b border-border-subtle px-3 py-3 text-right font-semibold tabular-nums text-foreground">
                        {statusPagamento === 'pago' && pagamentoMes?.valor_pago != null
                          ? formatCurrency(pagamentoMes.valor_pago)
                          : formatCurrency(mensalidade.valor_mensalidade)}
                      </td>
                      {abaAtiva === 'ativas' && (
                        <>
                          <td className="border-b border-border-subtle px-3 py-3 text-secondary">
                            {statusPagamento === 'pago' && pagamentoMes?.metodo_pagamento
                              ? METODOS_PAGAMENTO.find((m) => m.value === pagamentoMes.metodo_pagamento)?.label ||
                                pagamentoMes.metodo_pagamento
                              : '—'}
                          </td>
                          <td className="border-b border-border-subtle px-3 py-3">
                            <Badge tone={SITUACAO_TONE[situacao]}>{SITUACAO_LABEL[situacao]}</Badge>
                          </td>
                        </>
                      )}
                      <td className="border-b border-border-subtle px-5 py-2 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {abaAtiva === 'ativas' ? (
                            <>
                              {statusPagamento === 'sem_pagamento' ? (
                                <Button type="button" size="sm" variant="soft" onClick={gerarPagamentos}>
                                  Gerar mês
                                </Button>
                              ) : statusPagamento !== 'pago' ? (
                                <Button type="button" size="sm" variant="soft" onClick={abrirBaixa}>
                                  Dar baixa
                                </Button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleSalvarStatusPagamento(mensalidade, 'pendente')}
                                  className={iconBtn}
                                  aria-label={`Voltar pagamento de ${mensalidade.paciente_nome} para pendente`}
                                  title="Voltar para pendente"
                                >
                                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleEditarMensalidade(mensalidade)}
                                className={iconBtn}
                                aria-label={`Editar mensalidade de ${mensalidade.paciente_nome}`}
                                title="Editar"
                              >
                                <Edit className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleAtivo(mensalidade)}
                                className={`${iconBtn} hover:bg-danger-soft hover:text-danger`}
                                aria-label={`Inativar mensalidade de ${mensalidade.paciente_nome}`}
                                title="Inativar"
                              >
                                <Archive className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </>
                          ) : (
                            <>
                              <Button type="button" size="sm" variant="ghost" onClick={() => handleEditarMensalidade(mensalidade)}>
                                Ver detalhes
                              </Button>
                              <Button type="button" size="sm" variant="soft" onClick={() => handleToggleAtivo(mensalidade)}>
                                Reativar
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Dia selecionado no calendário */}
      <Modal
        isOpen={Boolean(diaSelecionado)}
        onClose={() => setDiaSelecionado(null)}
        title={diaSelecionado ? `Vencimentos em ${format(diaSelecionado.date, "EEEE, d 'de' MMMM", { locale: ptBR })}` : ''}
        size="md"
      >
        <ul className="flex flex-col gap-2.5">
          {(diaSelecionado?.pagamentos || []).map((ev) => (
            <li
              key={ev.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle p-3"
            >
              <div className="min-w-0">
                <p className="font-semibold text-foreground">{ev.paciente_nome || 'Paciente'}</p>
                {ev.profissional_nome ? <p className="text-xs text-muted-foreground">{ev.profissional_nome}</p> : null}
                <p className="text-sm tabular-nums text-secondary">{formatCurrency(ev.valor_pago || ev.valor_mensalidade)}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={ev.status === 'pago' ? 'success' : ev.status === 'pendente' ? 'warning' : 'neutral'}>
                  {ev.status === 'pago' ? 'Paga' : ev.status === 'pendente' ? 'Pendente' : 'Prevista'}
                </Badge>
                {ev.status === 'pendente' && ev.pagamento && (
                  <Button
                    type="button"
                    size="sm"
                    variant="soft"
                    onClick={() =>
                      abrirModalMarcarPago({
                        ...ev.pagamento,
                        valor_pago: ev.pagamento.valor_pago ?? ev.valor_mensalidade,
                        valor_mensalidade: ev.valor_mensalidade,
                        profissional_nome: ev.profissional_nome,
                      })
                    }
                  >
                    Dar baixa
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Modal>

      {/* Nova / editar mensalidade */}
      <Modal
        isOpen={showModal}
        onClose={fecharModalMensalidade}
        title={selectedMensalidade ? 'Editar mensalidade' : 'Nova mensalidade'}
        description={
          selectedMensalidade
            ? 'Valor, vencimento, profissional e observações.'
            : 'Um mesmo paciente pode ter uma mensalidade por profissional.'
        }
        size="md"
      >
        <form onSubmit={handleSalvarMensalidade} className="flex flex-col gap-4">
          {selectedMensalidade ? (
            <div className="rounded-xl bg-background px-3.5 py-2.5">
              <p className="text-xs font-medium text-muted-foreground">Paciente</p>
              <p className="text-sm font-semibold text-foreground">{selectedMensalidade.paciente_nome}</p>
            </div>
          ) : (
            <Select
              name="paciente_id"
              label="Paciente"
              required
              hint="Para o mesmo paciente com outro valor ou vencimento, crie outra mensalidade com outro profissional (uma ativa por profissional)."
            >
              <option value="">Selecione</option>
              {pacientes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome_completo}
                </option>
              ))}
            </Select>
          )}
          {selectedMensalidade ? (
            <Select name="profissional_id" label="Profissional" defaultValue={selectedMensalidade.profissional_id || ''}>
              <option value="">Sem profissional</option>
              {profissionais.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome_completo}
                </option>
              ))}
            </Select>
          ) : (
            <Select name="profissional_id" label="Profissional" required>
              <option value="">Selecione o profissional</option>
              {profissionais.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome_completo}
                </option>
              ))}
            </Select>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              type="number"
              name="valor"
              label="Valor (R$)"
              step="0.01"
              min="0"
              placeholder="0,00"
              defaultValue={selectedMensalidade?.valor_mensalidade}
              required
            />
            <Select name="dia_vencimento" label="Dia do vencimento" defaultValue={selectedMensalidade?.dia_vencimento ?? 10} required>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  Dia {d}
                </option>
              ))}
            </Select>
          </div>
          <Textarea name="observacoes" label="Observações" rows={2} defaultValue={selectedMensalidade?.observacoes} placeholder="Opcional" />
          <div className="-mx-5 -mb-5 flex flex-wrap justify-end gap-2.5 border-t border-border-subtle bg-surface-2 px-5 py-4 sm:-mx-6 sm:px-6">
            <Button type="button" variant="ghost" onClick={fecharModalMensalidade}>
              Cancelar
            </Button>
            <Button type="submit">{selectedMensalidade ? 'Salvar' : 'Criar mensalidade'}</Button>
          </div>
        </form>
      </Modal>

      {/* Dar baixa (registrar pagamento) */}
      <Modal
        isOpen={Boolean(pagamentoParaPagar)}
        onClose={() => setPagamentoParaPagar(null)}
        title="Registrar pagamento"
        size="md"
      >
        <form onSubmit={handleConfirmarMarcarPago} className="flex flex-col gap-4">
          {pagamentoParaPagar?.paciente_nome && (
            <div className="rounded-xl bg-background px-3.5 py-2.5">
              <p className="text-xs font-medium text-muted-foreground">Paciente</p>
              <p className="font-semibold text-foreground">{pagamentoParaPagar.paciente_nome}</p>
              {pagamentoParaPagar.profissional_nome ? (
                <p className="mt-0.5 text-xs text-muted-foreground">Profissional: {pagamentoParaPagar.profissional_nome}</p>
              ) : null}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              type="number"
              label="Valor pago (R$)"
              step="0.01"
              min="0"
              value={valorPagoModal}
              onChange={(e) => setValorPagoModal(e.target.value)}
              required
            />
            <Select label="Forma de pagamento" value={metodoPagamentoModal} onChange={(e) => setMetodoPagamentoModal(e.target.value)}>
              {METODOS_PAGAMENTO.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
          </div>
          <Textarea
            label="Observações"
            value={observacoesPagamentoModal}
            onChange={(e) => setObservacoesPagamentoModal(e.target.value)}
            rows={2}
            placeholder="Opcional"
          />
          <div className="-mx-5 -mb-5 flex flex-wrap justify-end gap-2.5 border-t border-border-subtle bg-surface-2 px-5 py-4 sm:-mx-6 sm:px-6">
            <Button type="button" variant="ghost" onClick={() => setPagamentoParaPagar(null)}>
              Cancelar
            </Button>
            <Button type="submit">Confirmar pagamento</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={confirmDialog.show}
        onClose={() => setConfirmDialog({ show: false, message: '', onConfirm: null })}
        onConfirm={() => {
          confirmDialog.onConfirm?.()
          setConfirmDialog({ show: false, message: '', onConfirm: null })
        }}
        title="Confirmar ação"
        description={confirmDialog.message}
        confirmLabel="Confirmar"
        tone="primary"
      />

      <Toast
        show={toast.show}
        message={toast.message}
        type={toast.type || 'success'}
        duration={3000}
        onClose={() => setToast((prev) => ({ ...prev, show: false }))}
      />
    </div>
  )
}
