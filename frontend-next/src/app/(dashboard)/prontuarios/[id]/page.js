'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { prontuarioService } from '@/services/prontuarioService'
import { pacienteService } from '@/services/pacienteService'
import RelatoriosList from '@/components/relatorios/RelatoriosList'
import FrequenciaCard from '@/components/frequencia/FrequenciaCard'
import { 
  ArrowLeft, 
  FileText, 
  User, 
  Calendar, 
  Edit, 
  Trash2, 
  AlertTriangle,
  Pill,
  Clock,
  UserCircle,
  FileDown,
  ClipboardList,
  Lock,
  Plus
} from 'lucide-react'
import Button from '@/components/common/Button'
import Modal from '@/components/common/Modal'
import { LoadingSkeleton } from '@/components/common/LoadingSpinner'
import ProntuarioForm from '@/components/prontuarios/ProntuarioForm'
import EvolucaoForm from '@/components/prontuarios/EvolucaoForm'
import Toast from '@/components/common/Toast'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import Link from 'next/link'
import { api } from '@/lib/api'
import { parseDateSafe } from '@/lib/dateUtils'
import { getUserRole, getUser, isAdmin } from '@/utils/auth'
import { canAccessModule } from '@/utils/roles'
import { logger } from '@/lib/logger'
import Avatar from '@/components/ui/Avatar'
import Badge from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Tabs } from '@/components/ui/Tabs'
import ConfirmDialog, { useConfirm } from '@/components/ui/ConfirmDialog'

function mapUltimaToFormDefaults(row) {
  if (!row) return {}
  return {
    titulo_resumo: row.titulo_resumo || '',
    conteudo: row.conteudo || '',
    observacoes: row.observacoes || '',
    observacoes_confidenciais: row.observacoes_confidenciais || '',
    humor: row.humor || '',
    comportamento: row.comportamento || '',
    data_sessao: row.data_sessao || undefined,
  }
}

function canMutateEvolucao(ev, user) {
  if (!ev || ev.imutavel) return false
  if (!user?.id) return false
  if (isAdmin()) return true
  return ev.criado_por === user.id
}

export default function ProntuarioDetailPage() {
  const params = useParams()
  const router = useRouter()
  const prontuarioId = params.id
  
  const [prontuario, setProntuario] = useState(null)
  const [paciente, setPaciente] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [exportingPdf, setExportingPdf] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' })
  const [evolucoes, setEvolucoes] = useState([])
  const [evolucaoModalOpen, setEvolucaoModalOpen] = useState(false)
  const [editingEvolucao, setEditingEvolucao] = useState(null)
  const [novaEvolucaoDefaults, setNovaEvolucaoDefaults] = useState({})
  const [evolucaoFormSeed, setEvolucaoFormSeed] = useState(0)
  const [evolucaoActionId, setEvolucaoActionId] = useState(null)
  const [finalizarEvolucaoTarget, setFinalizarEvolucaoTarget] = useState(null)
  const [tab, setTab] = useState('evolucoes')
  const [confirm, confirmDialog] = useConfirm()

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type })
  }

  useEffect(() => {
    const role = getUserRole()
    if (role && !canAccessModule(role, 'prontuarios')) {
      router.replace('/agenda')
      return
    }
    if (prontuarioId) {
      loadProntuario()
    }
  }, [prontuarioId, router])

  const refreshEvolucoes = async () => {
    if (!prontuarioId) return
    try {
      const list = await prontuarioService.getEvolucoes(prontuarioId)
      setEvolucoes(Array.isArray(list) ? list : [])
    } catch (e) {
      logger.error('Erro ao listar evoluções:', e)
    }
  }

  const loadProntuario = async () => {
    try {
      setLoading(true)
      const [prontuarioData, evolucoesList] = await Promise.all([
        prontuarioService.getById(prontuarioId),
        prontuarioService.getEvolucoes(prontuarioId).catch(() => []),
      ])
      setProntuario(prontuarioData)
      setEvolucoes(Array.isArray(evolucoesList) ? evolucoesList : [])

      if (prontuarioData.paciente_id) {
        const pacienteData = await pacienteService.getById(prontuarioData.paciente_id)
        setPaciente(pacienteData)
      }
    } catch (error) {
      logger.error('[PRONTUARIO DETAIL] Erro ao carregar prontuário:', error)
      showToast('Erro ao carregar prontuário', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleEdit = () => {
    setEditModalOpen(true)
  }

  const handleDelete = () => {
    setDeleteConfirm(true)
  }

  const confirmDelete = async () => {
    try {
      await prontuarioService.delete(prontuarioId)
      router.push('/prontuarios')
    } catch (error) {
      logger.error('Erro ao excluir prontuário:', error)
      showToast('Erro ao excluir prontuário', 'error')
    }
  }

  const handleSave = async () => {
    setEditModalOpen(false)
    await loadProntuario()
  }

  const openNovaEvolucao = async () => {
    try {
      const ultima = await prontuarioService.getUltimaEvolucao(prontuarioId)
      setEditingEvolucao(null)
      setNovaEvolucaoDefaults(mapUltimaToFormDefaults(ultima))
      setEvolucaoFormSeed((s) => s + 1)
      setEvolucaoModalOpen(true)
    } catch (e) {
      showToast(e.message || 'Erro ao preparar nova evolução', 'error')
    }
  }

  const openEditEvolucao = (ev) => {
    setEditingEvolucao(ev)
    setEvolucaoModalOpen(true)
  }

  const closeEvolucaoModal = () => {
    setEvolucaoModalOpen(false)
    setEditingEvolucao(null)
  }

  const handleEvolucaoSaved = async () => {
    const wasEdit = Boolean(editingEvolucao)
    closeEvolucaoModal()
    await refreshEvolucoes()
    showToast(wasEdit ? 'Evolução atualizada' : 'Evolução registrada')
  }

  const confirmFinalizarEvolucao = async () => {
    const ev = finalizarEvolucaoTarget
    if (!ev) return
    try {
      setEvolucaoActionId(ev.id)
      await prontuarioService.finalizarEvolucao(prontuarioId, ev.id)
      setFinalizarEvolucaoTarget(null)
      showToast('Evolução finalizada')
      await refreshEvolucoes()
    } catch (e) {
      showToast(e.message || 'Erro ao finalizar', 'error')
    } finally {
      setEvolucaoActionId(null)
    }
  }

  const handleDeleteEvolucao = async (ev) => {
    const ok = await confirm({
      title: 'Excluir evolução',
      description: 'Excluir esta evolução? Esta ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
      tone: 'danger',
    })
    if (!ok) return
    try {
      setEvolucaoActionId(ev.id)
      await prontuarioService.deleteEvolucao(prontuarioId, ev.id)
      showToast('Evolução excluída')
      await refreshEvolucoes()
    } catch (e) {
      showToast(e.message || 'Erro ao excluir', 'error')
    } finally {
      setEvolucaoActionId(null)
    }
  }

  const handleExportPdf = async () => {
    try {
      setExportingPdf(true)
      
      // Fazer requisição para exportar PDF
      const response = await api.download(`/prontuarios/${prontuarioId}/export-pdf`)
      
      // Criar link para download
      const url = window.URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = url
      const pacienteNome = paciente?.nome_completo?.replace(/ /g, '_').toLowerCase() || 'prontuario'
      link.setAttribute('download', `prontuario_${pacienteNome}.pdf`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      
    } catch (error) {
      logger.error('Erro ao exportar PDF:', error)
      showToast('Erro ao exportar prontuário em PDF', 'error')
    } finally {
      setExportingPdf(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6" role="status" aria-label="Carregando prontuário">
        <LoadingSkeleton />
      </div>
    )
  }

  if (!prontuario) {
    return (
      <div className="rounded-2xl border border-border bg-surface px-6 py-12 text-center">
        <FileText className="mx-auto mb-4 h-12 w-12 text-neutral-300" aria-hidden="true" />
        <h1 className="mb-2 text-xl font-bold text-foreground">Prontuário não encontrado</h1>
        <p className="mb-6 text-muted-foreground">O prontuário que você está procurando não existe ou foi removido.</p>
        <Button href="/prontuarios" icon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}>
          Voltar para prontuários
        </Button>
      </div>
    )
  }

  const fmt = (value, pattern = 'dd/MM/yyyy') => {
    const d = parseDateSafe(value)
    return d ? format(d, pattern, { locale: ptBR }) : null
  }
  const currentUser = getUser()
  const showRelatorios = canAccessModule(getUserRole(), 'relatorios') && prontuario.paciente_id
  const tabs = [
    { value: 'evolucoes', label: 'Evoluções', count: evolucoes.length },
    { value: 'clinico', label: 'Dados clínicos' },
    { value: 'frequencia', label: 'Frequência' },
    ...(showRelatorios ? [{ value: 'relatorios', label: 'Relatórios' }] : []),
  ]
  const activeTab = tabs.some((t) => t.value === tab) ? tab : 'evolucoes'

  const clinicos = [
    { key: 'descricao', label: 'Descrição' },
    { key: 'queixas', label: 'Queixas' },
    { key: 'diagnostico_preliminar', label: 'Diagnóstico preliminar' },
    { key: 'historico_clinico', label: 'Histórico clínico' },
    { key: 'medicacoes', label: 'Medicações' },
  ].filter((c) => prontuario[c.key])

  return (
    <div className="flex flex-col gap-5">
      {/* Trilha */}
      <nav aria-label="Trilha" className="flex flex-wrap items-center gap-2 text-sm">
        <Link href="/prontuarios" className="rounded font-medium text-primary hover:text-primary-hover">
          Prontuários
        </Link>
        {paciente && (
          <>
            <span className="text-subtle" aria-hidden="true">
              /
            </span>
            <Link href={`/pacientes/${paciente.id}`} className="rounded font-medium text-primary hover:text-primary-hover">
              {paciente.nome_completo}
            </Link>
          </>
        )}
        <span className="text-subtle" aria-hidden="true">
          /
        </span>
        <span className="truncate text-secondary" aria-current="page">
          {prontuario.titulo}
        </span>
      </nav>

      {/* Resumo (Paciente.dc.html) */}
      <section
        aria-label="Resumo do prontuário"
        className="flex flex-wrap items-center gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-6"
      >
        <Avatar name={paciente?.nome_completo || prontuario.titulo} size="xl" />
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-26">
              {paciente?.nome_completo || 'Paciente não encontrado'}
            </h1>
            {paciente && (
              <Badge tone={paciente.ativo === false ? 'neutral' : 'success'}>
                {paciente.ativo === false ? 'Inativo' : 'Ativo'}
              </Badge>
            )}
          </div>
          <span className="text-sm text-muted-foreground">
            {[prontuario.titulo, fmt(prontuario.data_criacao) && `aberto em ${fmt(prontuario.data_criacao)}`, prontuario.criado_por_nome]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button
            type="button"
            onClick={handleExportPdf}
            variant="secondary"
            loading={exportingPdf}
            icon={<FileDown className="h-4 w-4" aria-hidden="true" />}
          >
            PDF
          </Button>
          <Button type="button" onClick={handleEdit} variant="secondary" icon={<Edit className="h-4 w-4" aria-hidden="true" />}>
            Editar
          </Button>
          <Button
            type="button"
            onClick={handleDelete}
            variant="ghost"
            size="icon"
            aria-label="Excluir prontuário"
            title="Excluir prontuário"
            className="text-danger hover:bg-danger-soft hover:text-danger"
            icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
          />
          <Button type="button" onClick={openNovaEvolucao} icon={<Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />}>
            Nova evolução
          </Button>
        </div>
      </section>

      {prontuario.alergias && (
        <div role="note" className="flex items-start gap-3 rounded-2xl border border-danger-200 bg-danger-soft px-5 py-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-danger">Alergias</p>
            <p className="whitespace-pre-wrap text-sm font-medium text-danger">{prontuario.alergias}</p>
          </div>
        </div>
      )}

      <Tabs label="Seções do prontuário" options={tabs} value={activeTab} onChange={setTab} idPrefix="pront-tab" />

      <div className="flex flex-wrap items-start gap-6">
        <div role="tabpanel" aria-labelledby={`pront-tab-${activeTab}`} className="min-w-0 flex-[999_1_520px]">
          {activeTab === 'evolucoes' &&
            (evolucoes.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-surface px-6 py-12 text-center">
                <ClipboardList className="h-8 w-8 text-neutral-300" aria-hidden="true" />
                <p className="max-w-md text-sm text-muted-foreground">
                  Nenhuma evolução registrada. Use &quot;Nova evolução&quot; para começar; sua última evolução é sugerida
                  automaticamente.
                </p>
                <Button type="button" onClick={openNovaEvolucao} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
                  Nova evolução
                </Button>
              </div>
            ) : (
              <ol aria-label="Linha do tempo de evoluções" className="flex flex-col">
                {evolucoes.map((ev, i) => (
                  <EvolucaoItem
                    key={ev.id}
                    ev={ev}
                    first={i === 0}
                    last={i === evolucoes.length - 1}
                    canEdit={canMutateEvolucao(ev, currentUser)}
                    busy={evolucaoActionId === ev.id}
                    dataLabel={fmt(ev.data_sessao || ev.data_criacao, "dd/MM/yyyy 'às' HH:mm") || '—'}
                    onEdit={() => openEditEvolucao(ev)}
                    onFinalizar={() => setFinalizarEvolucaoTarget(ev)}
                    onDelete={() => handleDeleteEvolucao(ev)}
                  />
                ))}
              </ol>
            ))}

          {activeTab === 'clinico' && (
            <div className="flex flex-col gap-4">
              {clinicos.length === 0 && !prontuario.alergias ? (
                <p className="rounded-2xl border border-border bg-surface px-5 py-6 text-sm text-muted-foreground">
                  Nenhum dado clínico preenchido. Use &quot;Editar&quot; para completar o prontuário.
                </p>
              ) : (
                clinicos.map((c) => (
                  <Card as="section" key={c.key} className="p-5">
                    <h2 className="mb-2 text-15 font-bold text-foreground">{c.label}</h2>
                    <p className="whitespace-pre-wrap text-15 leading-relaxed text-body">{prontuario[c.key]}</p>
                  </Card>
                ))
              )}
            </div>
          )}

          {activeTab === 'frequencia' && <FrequenciaCard pacienteId={prontuario.paciente_id} />}

          {activeTab === 'relatorios' && showRelatorios && <RelatoriosList pacienteId={prontuario.paciente_id} />}
        </div>

        {/* Coluna lateral */}
        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          {paciente && (
            <Card as="section" aria-label="Informações do paciente" className="flex flex-col gap-3 p-5">
              <h2 className="text-15 font-bold text-foreground">Paciente</h2>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-sm">
                {paciente.data_nascimento && (
                  <>
                    <dt className="text-muted-foreground">Nascimento</dt>
                    <dd className="m-0 font-medium">{fmt(paciente.data_nascimento) || 'Data inválida'}</dd>
                  </>
                )}
                {paciente.cpf && (
                  <>
                    <dt className="text-muted-foreground">CPF</dt>
                    <dd className="m-0 font-medium tabular-nums">{paciente.cpf}</dd>
                  </>
                )}
                {paciente.telefone_principal && (
                  <>
                    <dt className="text-muted-foreground">Telefone</dt>
                    <dd className="m-0 font-medium tabular-nums">{paciente.telefone_principal}</dd>
                  </>
                )}
              </dl>
              <Link
                href={`/pacientes/${paciente.id}`}
                className="rounded text-sm font-semibold text-primary hover:text-primary-hover"
              >
                Ver perfil completo
              </Link>
            </Card>
          )}

          <Card as="section" aria-label="Informações do registro" className="flex flex-col gap-3 p-5">
            <h2 className="text-15 font-bold text-foreground">Informações do registro</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-sm">
              <dt className="text-muted-foreground">Criado em</dt>
              <dd className="m-0 font-medium">{fmt(prontuario.data_criacao, "dd/MM/yyyy 'às' HH:mm") || 'Data inválida'}</dd>
              {prontuario.data_atualizacao && prontuario.data_atualizacao !== prontuario.data_criacao && (
                <>
                  <dt className="text-muted-foreground">Atualizado</dt>
                  <dd className="m-0 font-medium">{fmt(prontuario.data_atualizacao, "dd/MM/yyyy 'às' HH:mm")}</dd>
                </>
              )}
              {(prontuario.criado_por_nome || prontuario.criado_por) && (
                <>
                  <dt className="text-muted-foreground">Criado por</dt>
                  <dd className="m-0 font-medium">{prontuario.criado_por_nome || prontuario.criado_por}</dd>
                </>
              )}
              <dt className="text-muted-foreground">ID</dt>
              <dd className="m-0 break-all font-mono text-xs text-secondary">{prontuario.id}</dd>
            </dl>
            {prontuario.agendamento_id && (
              <Link
                href={`/agendamentos/${prontuario.agendamento_id}`}
                className="flex items-center gap-2 rounded text-sm font-semibold text-primary hover:text-primary-hover"
              >
                <Calendar className="h-4 w-4" aria-hidden="true" />
                Ver agendamento relacionado
              </Link>
            )}
          </Card>
        </aside>
      </div>

      <ConfirmDialog
        isOpen={Boolean(finalizarEvolucaoTarget)}
        onClose={() => setFinalizarEvolucaoTarget(null)}
        onConfirm={confirmFinalizarEvolucao}
        loading={Boolean(evolucaoActionId)}
        title="Finalizar evolução"
        description="Depois de finalizar, esta evolução não poderá mais ser editada nem excluída. Deseja continuar?"
        confirmLabel="Finalizar"
        tone="primary"
      />

      {evolucaoModalOpen && (
        <Modal
          isOpen={evolucaoModalOpen}
          onClose={closeEvolucaoModal}
          title={editingEvolucao ? 'Editar evolução' : 'Nova evolução'}
          description={paciente?.nome_completo}
          size="lg"
        >
          <EvolucaoForm
            key={editingEvolucao?.id || `nova-${evolucaoFormSeed}`}
            prontuarioId={prontuarioId}
            evolucao={editingEvolucao}
            defaultValues={novaEvolucaoDefaults}
            seed={evolucaoFormSeed}
            showTemplates={!editingEvolucao}
            onSuccess={handleEvolucaoSaved}
            onCancel={closeEvolucaoModal}
          />
        </Modal>
      )}

      {editModalOpen && (
        <Modal isOpen={editModalOpen} onClose={() => setEditModalOpen(false)} title="Editar prontuário" size="lg">
          <ProntuarioForm prontuario={prontuario} onSuccess={handleSave} onCancel={() => setEditModalOpen(false)} />
        </Modal>
      )}

      <ConfirmDialog
        isOpen={deleteConfirm}
        onClose={() => setDeleteConfirm(false)}
        onConfirm={confirmDelete}
        title="Excluir prontuário"
        description="Tem certeza que deseja excluir este prontuário? Esta ação não pode ser desfeita."
        confirmLabel="Excluir"
        tone="danger"
      />

      {confirmDialog}

      <Toast
        show={toast.show}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast((prev) => ({ ...prev, show: false }))}
      />
    </div>
  )
}

/** Item da linha do tempo de evoluções (Paciente.dc.html). */
function EvolucaoItem({ ev, first, last, canEdit, busy, dataLabel, onEdit, onFinalizar, onDelete }) {
  const [expanded, setExpanded] = useState(false)
  const longo = (ev.conteudo || '').length > 420 || (ev.conteudo || '').split('\n').length > 5
  const meta = [dataLabel, ev.criado_por_nome].filter(Boolean).join(' · ')

  return (
    <li className="flex gap-4">
      <div className="flex w-4 shrink-0 flex-col items-center" aria-hidden="true">
        <span
          className={`mt-[22px] h-3 w-3 shrink-0 rounded-full ${first ? 'bg-primary' : 'border-2 border-border-strong bg-surface'}`}
        />
        {!last && <span className="w-0.5 flex-1 bg-border" />}
      </div>
      <article className="mb-4 flex min-w-0 flex-1 flex-col gap-2.5 rounded-2xl border border-border bg-surface px-5 py-[18px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h3 className="text-15 font-bold text-foreground">{ev.titulo_resumo || 'Evolução'}</h3>
            <span className="text-13 text-muted-foreground">{meta}</span>
          </div>
          {ev.imutavel ? (
            <Badge tone="neutral">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Finalizada
            </Badge>
          ) : (
            <Badge tone="warning">Em edição</Badge>
          )}
        </div>

        {(ev.humor || ev.comportamento) && (
          <div className="flex flex-wrap gap-2 text-13 text-secondary">
            {ev.humor && <span className="rounded-full bg-surface-3 px-2.5 py-0.5">Humor: {ev.humor}</span>}
            {ev.comportamento && (
              <span className="rounded-full bg-surface-3 px-2.5 py-0.5">Comportamento: {ev.comportamento}</span>
            )}
          </div>
        )}

        {ev.conteudo && (
          <div>
            <p className={`whitespace-pre-wrap text-15 leading-relaxed text-body ${!expanded && longo ? 'line-clamp-4' : ''}`}>
              {ev.conteudo}
            </p>
            {longo && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
                className="mt-1 rounded text-sm font-semibold text-primary hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {expanded ? 'Ver menos' : 'Ver mais'}
              </button>
            )}
          </div>
        )}

        {ev.observacoes && (
          <div className="flex gap-2 rounded-lg bg-background px-3 py-2.5 text-sm leading-normal text-secondary">
            <span className="shrink-0 font-bold text-foreground">Obs.</span>
            <span className="whitespace-pre-wrap">{ev.observacoes}</span>
          </div>
        )}

        {canEdit && (
          <div className="flex flex-wrap gap-2 border-t border-border-subtle pt-3">
            <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={onEdit}>
              Editar
            </Button>
            {!ev.imutavel && (
              <Button
                type="button"
                variant="soft"
                size="sm"
                disabled={busy}
                onClick={onFinalizar}
                icon={<Lock className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Finalizar
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={onDelete}
              className="text-danger hover:bg-danger-soft hover:text-danger"
            >
              Excluir
            </Button>
          </div>
        )}
      </article>
    </li>
  )
}
