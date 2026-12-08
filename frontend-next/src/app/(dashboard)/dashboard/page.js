'use client'

import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { addMonths, endOfMonth, format, isSameMonth, startOfMonth, startOfToday } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { AlertCircle, ArrowRight, Calendar, CalendarCheck, ChevronLeft, ChevronRight, ShieldX } from 'lucide-react'
import { dashboardService } from '@/services/dashboardService'
import { pacoteService } from '@/services/pacoteService'
import { getUserRole } from '@/utils/auth'
import { canAccessModule } from '@/utils/roles'
import { useAuth } from '@/context/AuthContext'
import { parseDateSafe, formatTimeHHmm } from '@/lib/dateUtils'
import { cn } from '@/lib/cn'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import Avatar from '@/components/ui/Avatar'
import StatCard from '@/components/ui/StatCard'
import Progress from '@/components/ui/Progress'
import { Card, CardHeader } from '@/components/ui/Card'
import { SegmentedControl } from '@/components/ui/Tabs'

const STATUS_LABELS = {
  agendada: 'A confirmar',
  confirmada: 'Confirmado',
  concluida: 'Concluído',
  cancelada: 'Cancelado',
  faltou: 'Faltou',
  em_atendimento: 'Em atendimento',
}

// Cor da barra de cada status (mesma semântica dos badges)
const STATUS_BAR = {
  agendada: 'bg-warning-500',
  confirmada: 'bg-success-500',
  concluida: 'bg-neutral-500',
  cancelada: 'bg-neutral-300',
  faltou: 'bg-danger-500',
  em_atendimento: 'bg-primary',
}

// Formas de pagamento (pacotes): tons da paleta, sem gradiente
const CHART_COLORS = ['#0E6157', '#2F6DB5', '#C27A12', '#6B4FA0', '#9B2C22', '#5D6865']

const METODO_PAGAMENTO_LABELS = {
  pix: 'PIX',
  cartao: 'Cartão',
  dinheiro: 'Dinheiro',
  transferencia: 'Transferência',
  cheque: 'Cheque',
}

/** Linha "rótulo · valor" com barra proporcional (substitui os gráficos de pizza). */
function BarRow({ label, value, max, display, barClass = 'bg-primary', sub }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold text-foreground">{label}</span>
        <span className="text-13 tabular-nums text-muted-foreground">{display ?? value}</span>
      </div>
      <Progress value={value} max={max || 1} barClassName={barClass} label={label} />
      {sub && <span className="text-13 text-muted-foreground">{sub}</span>}
    </div>
  )
}

function MiniStat({ label, value, sub, tone }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-background p-4">
      <span className="text-13 font-medium text-muted-foreground">{label}</span>
      <span
        className={cn(
          'truncate text-xl font-bold tabular-nums tracking-tight',
          tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : 'text-foreground'
        )}
      >
        {value}
      </span>
      {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
    </div>
  )
}

function EmptyBlock({ icon: Icon, text, href, linkLabel }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border py-12 text-center">
      {Icon && <Icon className="h-8 w-8 text-neutral-300" aria-hidden="true" />}
      <p className="text-sm text-muted-foreground">{text}</p>
      {href && (
        <Link href={href} className="text-sm font-semibold text-primary hover:text-primary-hover">
          {linkLabel}
        </Link>
      )}
    </div>
  )
}

export default function DashboardPage() {
  const router = useRouter()
  const { user } = useAuth()
  const [hasAccess, setHasAccess] = useState(null)
  const [stats, setStats] = useState(null)
  const [resumoFinanceiro, setResumoFinanceiro] = useState(null)
  const [pendencias, setPendencias] = useState(null)
  const [resumoPacotes, setResumoPacotes] = useState(null)
  const [statsPacotes, setStatsPacotes] = useState(null)
  const [abaFinanceiroDash, setAbaFinanceiroDash] = useState('mensalidades')
  const [selectedMonth, setSelectedMonth] = useState(() => startOfMonth(new Date()))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const isCurrentMonth = isSameMonth(selectedMonth, startOfToday())
  const selectedMonthLabel = format(selectedMonth, "MMMM 'de' yyyy", { locale: ptBR })

  useEffect(() => {
    const userRole = getUserRole()
    const canAccess = canAccessModule(userRole, 'dashboard')
    setHasAccess(canAccess)
    
    if (!canAccess && userRole) {
      const timeout = setTimeout(() => {
        router.push('/agenda')
      }, 2000)
      return () => clearTimeout(timeout)
    }
  }, [router])

  useEffect(() => {
    if (hasAccess === true) {
      loadStats()
    }
  }, [hasAccess, selectedMonth])

  const loadStats = async () => {
    try {
      setLoading(true)
      setError('')
      
      const data_inicio = format(startOfMonth(selectedMonth), 'yyyy-MM-dd')
      const data_fim = format(endOfMonth(selectedMonth), 'yyyy-MM-dd')
      
      const [dashData, financeiroCombinado, statsPacotesData] = await Promise.allSettled([
        dashboardService.getStats({ data_inicio, data_fim }),
        dashboardService.getFinanceiroResumo({ data_inicio, data_fim }),
        pacoteService.getEstatisticas(),
      ])

      if (dashData.status === 'fulfilled') setStats(dashData.value)
      if (financeiroCombinado.status === 'fulfilled') {
        const { resumo_financeiro, pendencias, resumo_pacotes } = financeiroCombinado.value
        if (resumo_financeiro) setResumoFinanceiro(resumo_financeiro)
        if (pendencias) setPendencias(pendencias)
        if (resumo_pacotes) setResumoPacotes(resumo_pacotes)
      }
      if (statsPacotesData.status === 'fulfilled') setStatsPacotes(statsPacotesData.value)

      if (dashData.status === 'rejected' && financeiroCombinado.status === 'rejected') {
        throw new Error('Não foi possível carregar nenhum dado do dashboard')
      }
    } catch (err) {
      setError(err.message || 'Erro ao carregar estatísticas')
    } finally {
      setLoading(false)
    }
  }

  const formatarValor = (valor) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(valor || 0)
  }

  const formatarValorCurto = (valor) => {
    if (valor >= 1000) return `R$ ${(valor / 1000).toFixed(1)}k`
    return formatarValor(valor)
  }

  const semDadosFinanceiros = !resumoFinanceiro || !resumoFinanceiro.totais
  const resumoTotais = resumoFinanceiro?.totais || { pago: 0, pendente: 0, total: 0 }
  const resumoContadores = resumoFinanceiro?.contadores || { pago: 0, pendente: 0, total: 0 }
  const dadosPendencias = pendencias || { valor_vencido: 0, total_vencidos: 0 }

  const statusChartData = useMemo(() => {
    if (!stats?.distribuicao_status) return []
    return Object.entries(stats.distribuicao_status)
      .filter(([, val]) => val > 0)
      .map(([key, val]) => ({
        name: STATUS_LABELS[key] || key,
        value: val,
        key,
      }))
  }, [stats])

  const pacotesTotaisMes = resumoPacotes?.totais || {}
  const semDadosPacotesMes =
    !resumoPacotes?.totais ||
    (Number(pacotesTotaisMes.recebido_mes || 0) <= 0 &&
      Number(pacotesTotaisMes.recebido_entradas_parcial || 0) <= 0 &&
      Number(pacotesTotaisMes.recebido_quitacoes || 0) <= 0 &&
      Number(pacotesTotaisMes.recebido_avista || 0) <= 0)

  const pacotesMetodoPie = useMemo(() => {
    const arr = resumoPacotes?.por_metodo
    if (!Array.isArray(arr) || !arr.length) return []
    return arr
      .map((row, i) => ({
        name: METODO_PAGAMENTO_LABELS[row.metodo] || row.metodo,
        value: Number(row.valor || 0),
        color: CHART_COLORS[i % CHART_COLORS.length],
      }))
      .filter(d => d.value > 0)
  }, [resumoPacotes])

  const mensalidadesDonutData = useMemo(() => {
    if (semDadosFinanceiros) return []
    const rows = [
      { name: 'Recebido', value: Number(resumoTotais.pago || 0), gradId: 'donRec' },
      { name: 'Pendente', value: Number(resumoTotais.pendente || 0), gradId: 'donPen' },
      { name: 'Vencido', value: Number(dadosPendencias.valor_vencido || 0), gradId: 'donVen' },
    ].filter((r) => r.value > 0)
    return rows
  }, [semDadosFinanceiros, resumoTotais, dadosPendencias])

  const totalMensalidadesDonut = useMemo(
    () => mensalidadesDonutData.reduce((s, d) => s + d.value, 0),
    [mensalidadesDonutData]
  )

  const pacotesBarGradData = useMemo(() => {
    const t = resumoPacotes?.totais
    if (!t) return []
    return [
      { name: 'À vista', valor: Number(t.recebido_avista || 0), gradId: 'barPkg1' },
      { name: 'Entrada parcial', valor: Number(t.recebido_entradas_parcial || 0), gradId: 'barPkg2' },
      { name: 'Quitações', valor: Number(t.recebido_quitacoes || 0), gradId: 'barPkg3' },
    ].filter((d) => d.valor > 0)
  }, [resumoPacotes])

  const weeklyData = useMemo(() => {
    const raw = stats?.semana_por_dia
    if (Array.isArray(raw) && raw.length > 0) {
      return raw.map((row) => ({
        name: row.name,
        atendimentos: Number(row.atendimentos ?? 0),
        concluidos: Number(row.concluidos ?? 0),
      }))
    }
    return ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((name) => ({
      name,
      atendimentos: 0,
      concluidos: 0,
    }))
  }, [stats])

  const handlePrevMonth = () => {
    setSelectedMonth((prev) => startOfMonth(addMonths(prev, -1)))
  }

  const handleNextMonth = () => {
    if (isCurrentMonth) return
    setSelectedMonth((prev) => startOfMonth(addMonths(prev, 1)))
  }

  if (hasAccess === false) {
    return (
      <div className="flex h-96 flex-col items-center justify-center text-center animate-fade-in">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-danger-soft">
          <ShieldX className="h-8 w-8 text-danger" aria-hidden="true" />
        </div>
        <h2 className="mb-2 text-xl font-bold text-foreground">Acesso negado</h2>
        <p className="mb-4 max-w-xs text-muted-foreground">Você não tem permissão para acessar esta página.</p>
        <p className="text-sm text-muted-foreground" role="status">
          Redirecionando...
        </p>
      </div>
    )
  }

  if (hasAccess === null) {
    return (
      <div className="flex h-96 items-center justify-center" role="status" aria-label="Carregando">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-border border-t-primary" />
      </div>
    )
  }

  if (loading) {
    return (
      <div className="space-y-6" role="status" aria-label="Carregando dashboard">
        <div className="space-y-2">
          <div className="h-4 w-48 animate-pulse rounded-lg bg-surface-3" />
          <div className="h-8 w-64 animate-pulse rounded-lg bg-surface-3" />
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-[134px] rounded-2xl border border-border bg-surface p-5">
              <div className="mb-4 h-3 w-24 animate-pulse rounded bg-surface-3" />
              <div className="h-8 w-20 animate-pulse rounded-lg bg-surface-3" />
            </div>
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="h-80 rounded-2xl border border-border bg-surface lg:col-span-2" />
          <div className="h-80 rounded-2xl border border-border bg-surface" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex h-64 flex-col items-center justify-center text-center animate-fade-in" role="alert">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-danger-soft">
          <AlertCircle className="h-7 w-7 text-danger" aria-hidden="true" />
        </div>
        <p className="mb-3 text-sm font-medium text-secondary">{error}</p>
        <Button variant="secondary" type="button" onClick={loadStats}>
          Tentar novamente
        </Button>
      </div>
    )
  }

  const agora = new Date()
  const greeting = agora.getHours() < 12 ? 'Bom dia' : agora.getHours() < 18 ? 'Boa tarde' : 'Boa noite'
  const firstName = (user?.nome || '').trim().split(/\s+/).filter(Boolean)[0]
  const hojeLabel = format(agora, "EEEE, d 'de' MMMM", { locale: ptBR })
  const totalStatus = statusChartData.reduce((s, d) => s + d.value, 0)
  const maxSemana = Math.max(1, ...weeklyData.map((d) => d.atendimentos))
  const agendamentos = stats?.proximos_agendamentos || []
  const temAtraso = !semDadosFinanceiros && Number(dadosPendencias.valor_vencido) > 0

  return (
    <div className="flex flex-col gap-6">
      {/* Cabeçalho (Main.dc.html) */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-sm text-muted-foreground first-letter:uppercase">{hojeLabel}</span>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-28">
            {greeting}
            {firstName ? `, ${firstName}` : ''}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex h-11 items-center gap-1 rounded-xl border border-border bg-surface p-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Mês anterior"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span
              className="min-w-[150px] px-1 text-center text-sm font-semibold text-foreground first-letter:uppercase"
              aria-live="polite"
            >
              {selectedMonthLabel}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              disabled={isCurrentMonth}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Próximo mês"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <Button href="/agenda" icon={<Calendar className="h-4 w-4" aria-hidden="true" />}>
            Ver agenda
          </Button>
        </div>
      </header>

      {/* Indicadores */}
      <section
        aria-label="Indicadores"
        className="grid grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-4"
      >
        <StatCard
          href="/pacientes"
          label="Pacientes"
          value={stats?.total_pacientes || 0}
          hint={`${stats?.pacientes_ativos || 0} ativos`}
        />
        <StatCard
          href="/agenda"
          label="Consultas no mês"
          value={stats?.consultas_hoje || 0}
          hint={`${stats?.consultas_semana || 0} no período`}
        />
        <StatCard
          href="/financeiro/mensalidades"
          label="Recebido no mês"
          value={
            semDadosFinanceiros
              ? formatarValorCurto(stats?.faturamento_mes || 0)
              : formatarValorCurto(resumoTotais.pago)
          }
          hint={
            temAtraso
              ? `${formatarValorCurto(dadosPendencias.valor_vencido)} em atraso`
              : !semDadosFinanceiros
                ? `${resumoContadores.pago} pagamentos`
                : 'este mês'
          }
          hintTone={temAtraso ? 'warning' : 'muted'}
        />
        <StatCard
          label="Comparecimento"
          value={`${stats?.taxa_comparecimento?.toFixed(0) || 0}%`}
          hint="no mês selecionado"
        />
      </section>

      <div className="flex flex-wrap items-start gap-6">
        {/* Agendamentos do período */}
        <Card as="section" aria-label="Agendamentos do mês" className="min-w-0 flex-[999_1_520px] overflow-hidden">
          <CardHeader
            title="Agendamentos do mês"
            action={
              <Link href="/agenda" className="rounded text-sm font-semibold text-primary hover:text-primary-hover">
                Ver agenda completa
              </Link>
            }
          />
          {agendamentos.length > 0 ? (
            <ul className="flex flex-col">
              {agendamentos.slice(0, 8).map((ag) => {
                const date = parseDateSafe(ag.data_agendamento)
                const emAtendimento = ag.status === 'em_atendimento'
                const meta = [
                  date ? format(date, 'dd/MM', { locale: ptBR }) : null,
                  ag.profissional?.nome_completo,
                  ag.sala?.nome,
                ]
                  .filter(Boolean)
                  .join(' · ')
                return (
                  <li
                    key={ag.id}
                    className={cn(
                      'flex items-center gap-3 border-b border-border-subtle px-5 py-3.5 last:border-b-0 sm:gap-4',
                      emAtendimento && 'bg-primary-tint'
                    )}
                  >
                    <span className="w-12 shrink-0 text-sm font-semibold tabular-nums text-secondary">
                      {formatTimeHHmm(ag.horario_inicio)}
                    </span>
                    <Avatar name={ag.paciente?.nome_completo} tone="neutral" className="hidden sm:flex" />
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-sm font-semibold text-foreground">
                        {ag.paciente?.nome_completo || 'Paciente'}
                      </span>
                      {meta && <span className="truncate text-13 text-muted-foreground">{meta}</span>}
                    </div>
                    <Badge status={ag.status}>{STATUS_LABELS[ag.status] || ag.status}</Badge>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="p-5">
              <EmptyBlock
                icon={CalendarCheck}
                text="Nenhum agendamento próximo no período"
                href="/agenda"
                linkLabel="Ir para a agenda"
              />
            </div>
          )}
        </Card>

        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
          {/* Atendimentos por dia da semana (barras simples, como "Receita · 6 meses") */}
          <Card as="section" aria-label="Atendimentos por dia da semana" className="flex flex-col gap-[18px] p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base font-bold text-foreground">Atendimentos por dia</h2>
              <span className="text-13 text-muted-foreground">seg. a sáb.</span>
            </div>
            <div className="flex h-[150px] items-end gap-2.5">
              {weeklyData.map((d) => {
                const h = Math.round((d.atendimentos / maxSemana) * 110)
                const hc = d.atendimentos > 0 ? Math.round((d.concluidos / d.atendimentos) * h) : 0
                return (
                  <div key={d.name} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-xs font-semibold tabular-nums text-secondary">{d.atendimentos}</span>
                    <div
                      className="relative w-full overflow-hidden rounded-b rounded-t-lg bg-primary-muted"
                      style={{ height: Math.max(h, 4) }}
                      title={`${d.atendimentos} agendados · ${d.concluidos} concluídos`}
                    >
                      <div className="absolute inset-x-0 bottom-0 bg-primary" style={{ height: hc }} />
                    </div>
                    <span className="text-xs text-muted-foreground">{d.name}</span>
                  </div>
                )
              })}
            </div>
            <div className="flex flex-wrap gap-4 text-13 text-secondary">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-primary-muted" aria-hidden="true" />
                Agendados
              </span>
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-primary" aria-hidden="true" />
                Concluídos
              </span>
            </div>
          </Card>

          {/* Status do mês */}
          <Card as="section" aria-label="Status do mês" className="flex flex-col gap-4 p-5">
            <h2 className="text-base font-bold text-foreground">Status do mês</h2>
            {statusChartData.length > 0 ? (
              statusChartData.map((s) => (
                <BarRow
                  key={s.key}
                  label={s.name}
                  value={s.value}
                  max={totalStatus}
                  display={`${s.value} de ${totalStatus}`}
                  barClass={STATUS_BAR[s.key] || 'bg-primary'}
                />
              ))
            ) : (
              <p className="text-sm text-muted-foreground">Nenhum agendamento no período.</p>
            )}
          </Card>
        </div>
      </div>

      {/* Financeiro do mês */}
      <Card as="section" aria-label="Financeiro do mês" className="overflow-hidden">
        <CardHeader title="Financeiro do mês">
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl
              label="Visão financeira"
              size="sm"
              value={abaFinanceiroDash}
              onChange={setAbaFinanceiroDash}
              options={[
                { value: 'mensalidades', label: 'Mensalidades' },
                { value: 'pacotes', label: 'Pacotes' },
              ]}
            />
            <Link
              href={abaFinanceiroDash === 'mensalidades' ? '/financeiro/mensalidades' : '/financeiro/pacotes'}
              className="inline-flex items-center gap-1 rounded text-sm font-semibold text-primary hover:text-primary-hover"
            >
              Abrir {abaFinanceiroDash === 'mensalidades' ? 'mensalidades' : 'pacotes'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </CardHeader>

        <div className="p-5">
          {abaFinanceiroDash === 'mensalidades' ? (
            semDadosFinanceiros ? (
              <EmptyBlock
                text="Dados financeiros não disponíveis"
                href="/financeiro/mensalidades"
                linkLabel="Abrir mensalidades"
              />
            ) : (
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
                  <MiniStat
                    label="Recebido"
                    value={formatarValorCurto(resumoTotais.pago)}
                    sub={`${resumoContadores.pago} pagamentos`}
                  />
                  <MiniStat
                    label="A receber"
                    value={formatarValorCurto(resumoTotais.pendente)}
                    sub={`${resumoContadores.pendente} em aberto`}
                  />
                  <MiniStat
                    label="Em atraso"
                    value={formatarValorCurto(dadosPendencias.valor_vencido)}
                    sub={`${dadosPendencias.total_vencidos} títulos`}
                    tone={Number(dadosPendencias.valor_vencido) > 0 ? 'danger' : undefined}
                  />
                  <MiniStat
                    label="Contratado"
                    value={formatarValorCurto(resumoTotais.total)}
                    sub={`${resumoContadores.total} no mês`}
                  />
                </div>
                <div className="flex flex-col justify-center gap-4">
                  {mensalidadesDonutData.length > 0 ? (
                    mensalidadesDonutData.map((r) => (
                      <BarRow
                        key={r.name}
                        label={r.name}
                        value={r.value}
                        max={totalMensalidadesDonut}
                        display={formatarValor(r.value)}
                        barClass={
                          r.name === 'Recebido' ? 'bg-primary' : r.name === 'Pendente' ? 'bg-warning-500' : 'bg-danger-500'
                        }
                      />
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">Sem valores para exibir.</p>
                  )}
                </div>
              </div>
            )
          ) : semDadosPacotesMes && !statsPacotes ? (
            <EmptyBlock text="Não foi possível carregar os pacotes" href="/financeiro/pacotes" linkLabel="Abrir pacotes" />
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="grid grid-cols-1 content-start gap-3 min-[420px]:grid-cols-2">
                <MiniStat
                  label="Recebido no mês"
                  value={formatarValorCurto(Number(pacotesTotaisMes.recebido_mes || 0))}
                  sub="entradas no período"
                />
                <MiniStat
                  label="Saldo em aberto"
                  value={formatarValorCurto(Number(statsPacotes?.valor_saldo_aberto_parcial || 0))}
                  sub={`${statsPacotes?.total_pacotes_parcial ?? 0} com pagamento parcial`}
                  tone={Number(statsPacotes?.valor_saldo_aberto_parcial || 0) > 0 ? 'warning' : undefined}
                />
                <MiniStat
                  label="Acumulado (ativos)"
                  value={formatarValorCurto(Number(statsPacotes?.valor_total_recebido || 0))}
                  sub="já recebido em pacotes ativos"
                />
              </div>
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-4">
                  <h3 className="text-sm font-bold text-foreground">Origem do recebimento</h3>
                  {pacotesBarGradData.length > 0 ? (
                    pacotesBarGradData.map((r) => (
                      <BarRow
                        key={r.name}
                        label={r.name}
                        value={r.valor}
                        max={Math.max(...pacotesBarGradData.map((x) => x.valor))}
                        display={formatarValor(r.valor)}
                      />
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">Nenhum recebimento de pacotes neste mês.</p>
                  )}
                </div>
                {pacotesMetodoPie.length > 0 && (
                  <div className="flex flex-col gap-3">
                    <h3 className="text-sm font-bold text-foreground">Formas de pagamento</h3>
                    <ul className="flex flex-wrap gap-2">
                      {pacotesMetodoPie.map((row) => (
                        <li
                          key={row.name}
                          className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-13 text-secondary"
                        >
                          <span className="h-2.5 w-2.5 rounded-full" style={{ background: row.color }} aria-hidden="true" />
                          {row.name}
                          <span className="font-semibold tabular-nums text-foreground">{formatarValorCurto(row.value)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
