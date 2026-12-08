'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { pacienteService } from '@/services/pacienteService'
import { prontuarioService } from '@/services/prontuarioService'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, User, FileText, Edit } from 'lucide-react'
import Button from '@/components/common/Button'
import Modal from '@/components/common/Modal'
import { LoadingSkeleton } from '@/components/common/LoadingSpinner'
import PacienteForm from '@/components/pacientes/PacienteForm'
import RelatoriosList from '@/components/relatorios/RelatoriosList'
import FrequenciaCard from '@/components/frequencia/FrequenciaCard'
import Toast from '@/components/common/Toast'
import { format, differenceInYears } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { parseDateSafe } from '@/lib/dateUtils'
import { getUserRole } from '@/utils/auth'
import { canAccessModule } from '@/utils/roles'
import { logger } from '@/lib/logger'
import Avatar from '@/components/ui/Avatar'
import Badge from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { Tabs } from '@/components/ui/Tabs'

export default function PacienteDetailPage() {
  const params = useParams()
  const router = useRouter()
  const pacienteId = params.id
  
  const [paciente, setPaciente] = useState(null)
  const [prontuarios, setProntuarios] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [tab, setTab] = useState('dados')
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' })

  const userRole = getUserRole()
  const canViewProntuarios = canAccessModule(userRole, 'prontuarios')
  const canViewRelatorios = canAccessModule(userRole, 'relatorios')

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type })
  }

  useEffect(() => {
    if (pacienteId) {
      loadPaciente()
    }
  }, [pacienteId])

  const loadPaciente = async () => {
    try {
      setLoading(true)
      
      // Buscar dados do paciente
      const pacienteData = await pacienteService.getById(pacienteId)
      setPaciente(pacienteData)

      const role = getUserRole()
      if (canAccessModule(role, 'prontuarios')) {
        const prontuariosData = await prontuarioService.getAll({ paciente_id: pacienteId })
        setProntuarios(prontuariosData)
      } else {
        setProntuarios([])
      }
      
      // Buscar estatísticas
      const statsData = await pacienteService.getStats(pacienteId)
      setStats(statsData)
    } catch (error) {
      logger.error('Erro ao carregar paciente:', error)
      showToast('Erro ao carregar dados do paciente', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleEdit = () => {
    setEditModalOpen(true)
  }

  const handleSave = async () => {
    setEditModalOpen(false)
    await loadPaciente()
  }

  const calcularIdade = (dataNascimento) => {
    if (!dataNascimento) return null
    return differenceInYears(new Date(), new Date(dataNascimento))
  }

  if (loading) {
    return (
      <div className="space-y-6" role="status" aria-label="Carregando paciente">
        <LoadingSkeleton />
      </div>
    )
  }

  if (!paciente) {
    return (
      <div className="rounded-2xl border border-border bg-surface px-6 py-12 text-center">
        <User className="mx-auto mb-4 h-12 w-12 text-neutral-300" aria-hidden="true" />
        <h1 className="mb-2 text-xl font-bold text-foreground">Paciente não encontrado</h1>
        <p className="mb-6 text-muted-foreground">O paciente que você está procurando não existe ou foi removido.</p>
        <Button href="/pacientes" icon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}>
          Voltar para pacientes
        </Button>
      </div>
    )
  }

  const idade = calcularIdade(paciente.data_nascimento)
  const fmt = (value, pattern = 'dd/MM/yyyy') => {
    const date = parseDateSafe(value)
    return date ? format(date, pattern, { locale: ptBR }) : null
  }
  const desde = fmt(paciente.created_at, 'MMM/yyyy')
  const resumo = [
    idade !== null && !Number.isNaN(idade) ? `${idade} anos` : null,
    paciente.telefone_principal,
    desde ? `paciente desde ${desde}` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const tabs = [
    { value: 'dados', label: 'Dados pessoais' },
    ...(canViewProntuarios ? [{ value: 'prontuarios', label: 'Prontuários', count: prontuarios.length }] : []),
    { value: 'frequencia', label: 'Frequência' },
    ...(canViewRelatorios ? [{ value: 'relatorios', label: 'Relatórios' }] : []),
  ]
  const activeTab = tabs.some((t) => t.value === tab) ? tab : 'dados'

  const Info = ({ label, children }) =>
    children ? (
      <>
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="m-0 font-medium text-foreground">{children}</dd>
      </>
    ) : null

  return (
    <div className="flex flex-col gap-5">
      {/* Trilha */}
      <nav aria-label="Trilha" className="flex items-center gap-2 text-sm">
        <Link href="/pacientes" className="rounded font-medium text-primary hover:text-primary-hover">
          Pacientes
        </Link>
        <span className="text-subtle" aria-hidden="true">
          /
        </span>
        <span className="truncate text-secondary" aria-current="page">
          {paciente.nome_completo}
        </span>
      </nav>

      {/* Resumo do paciente */}
      <section
        aria-label="Resumo do paciente"
        className="flex flex-wrap items-center gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-6"
      >
        <Avatar name={paciente.nome_completo} size="xl" tone={paciente.ativo ? 'auto' : 'neutral'} />
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-26">{paciente.nome_completo}</h1>
            <Badge tone={paciente.ativo ? 'success' : 'neutral'}>{paciente.ativo ? 'Ativo' : 'Inativo'}</Badge>
          </div>
          {resumo && <span className="text-sm text-muted-foreground">{resumo}</span>}
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button type="button" onClick={handleEdit} variant="secondary" icon={<Edit className="h-4 w-4" aria-hidden="true" />}>
            Editar
          </Button>
          {canViewProntuarios && (
            <Button href={`/prontuarios?paciente_id=${pacienteId}`} icon={<FileText className="h-4 w-4" aria-hidden="true" />}>
              Prontuários
            </Button>
          )}
        </div>
      </section>

      <Tabs label="Seções do paciente" options={tabs} value={activeTab} onChange={setTab} idPrefix="paciente-tab" />

      <div className="flex flex-wrap items-start gap-6">
        <div
          role="tabpanel"
          aria-labelledby={`paciente-tab-${activeTab}`}
          className="flex min-w-0 flex-[999_1_520px] flex-col gap-4"
        >
          {activeTab === 'dados' && (
            <>
              <Card as="section" className="p-5">
                <h2 className="mb-4 text-15 font-bold text-foreground">Dados pessoais</h2>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-sm">
                  <Info label="Nome">{paciente.nome_completo}</Info>
                  <Info label="CPF">{paciente.cpf}</Info>
                  <Info label="Nascimento">
                    {paciente.data_nascimento
                      ? `${fmt(paciente.data_nascimento) || 'Data inválida'}${idade ? ` (${idade} anos)` : ''}`
                      : null}
                  </Info>
                  <Info label="Sexo">
                    {paciente.sexo ? (paciente.sexo === 'M' ? 'Masculino' : paciente.sexo === 'F' ? 'Feminino' : 'Outro') : null}
                  </Info>
                </dl>
              </Card>

              <Card as="section" className="p-5">
                <h2 className="mb-4 text-15 font-bold text-foreground">Contato</h2>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-sm">
                  <Info label="Telefone">{paciente.telefone_principal}</Info>
                  <Info label="Telefone 2">{paciente.telefone_secundario}</Info>
                  <Info label="E-mail">{paciente.email && <span className="break-all">{paciente.email}</span>}</Info>
                </dl>
                {!paciente.telefone_principal && !paciente.telefone_secundario && !paciente.email && (
                  <p className="text-sm text-muted-foreground">Nenhum contato cadastrado.</p>
                )}
              </Card>

              {(paciente.endereco || paciente.cidade || paciente.estado) && (
                <Card as="section" className="p-5">
                  <h2 className="mb-4 text-15 font-bold text-foreground">Endereço</h2>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-sm">
                    <Info label="Endereço">{paciente.endereco}</Info>
                    <Info label="Cidade">{paciente.cidade}</Info>
                    <Info label="Estado">{paciente.estado}</Info>
                    <Info label="CEP">{paciente.cep}</Info>
                  </dl>
                </Card>
              )}

              {paciente.observacoes && (
                <Card as="section" className="p-5">
                  <h2 className="mb-3 text-15 font-bold text-foreground">Observações</h2>
                  <p className="whitespace-pre-wrap text-15 leading-relaxed text-body">{paciente.observacoes}</p>
                </Card>
              )}
            </>
          )}

          {activeTab === 'prontuarios' && canViewProntuarios && (
            <Card as="section" className="overflow-hidden">
              <CardHeader
                title="Prontuários"
                action={
                  <Link
                    href={`/prontuarios?paciente_id=${pacienteId}`}
                    className="rounded text-sm font-semibold text-primary hover:text-primary-hover"
                  >
                    Ver todos
                  </Link>
                }
              />
              {prontuarios.length > 0 ? (
                <ul>
                  {prontuarios.map((p) => (
                    <li key={p.id} className="border-b border-border-subtle last:border-b-0">
                      <Link
                        href={`/prontuarios/${p.id}`}
                        className="flex min-h-[56px] items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                      >
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-sm font-semibold text-foreground">{p.titulo}</span>
                          <span className="text-13 text-muted-foreground">
                            {fmt(p.data_criacao) || 'Data inválida'}
                          </span>
                        </span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-5 py-6 text-sm text-muted-foreground">Nenhum prontuário registrado.</p>
              )}
            </Card>
          )}

          {activeTab === 'frequencia' && <FrequenciaCard pacienteId={pacienteId} />}

          {activeTab === 'relatorios' && canViewRelatorios && <RelatoriosList pacienteId={pacienteId} />}
        </div>

        {/* Coluna lateral */}
        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          {stats && (
            <Card as="section" aria-label="Consultas" className="flex flex-col gap-3 p-5">
              <h2 className="text-15 font-bold text-foreground">Consultas</h2>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Total', value: stats.total_consultas, tone: 'text-foreground' },
                  { label: 'Realizadas', value: stats.consultas_realizadas, tone: 'text-success' },
                  { label: 'Canceladas', value: stats.consultas_canceladas, tone: 'text-warning' },
                  { label: 'Faltas', value: stats.consultas_faltou, tone: 'text-danger' },
                ].map((s) => (
                  <div key={s.label} className="flex flex-col gap-0.5 rounded-xl bg-background p-3">
                    <span className="text-13 text-muted-foreground">{s.label}</span>
                    <span className={`text-xl font-bold tabular-nums ${s.tone}`}>{s.value ?? 0}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {(paciente.responsavel_nome || paciente.responsavel_cpf) && (
            <Card as="section" aria-label="Responsável financeiro" className="flex flex-col gap-3 p-5">
              <h2 className="text-15 font-bold text-foreground">Responsável financeiro</h2>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-sm">
                <Info label="Nome">{paciente.responsavel_nome}</Info>
                <Info label="CPF">{paciente.responsavel_cpf}</Info>
                <Info label="Telefone">{paciente.responsavel_telefone}</Info>
              </dl>
            </Card>
          )}

          <Card as="section" aria-label="Informações do registro" className="flex flex-col gap-3 p-5">
            <h2 className="text-15 font-bold text-foreground">Informações do registro</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-sm">
              <Info label="Cadastro">{fmt(paciente.created_at, "dd/MM/yyyy 'às' HH:mm")}</Info>
              {paciente.updated_at && paciente.updated_at !== paciente.created_at && (
                <Info label="Atualizado">{fmt(paciente.updated_at, "dd/MM/yyyy 'às' HH:mm")}</Info>
              )}
              <Info label="Situação">{paciente.ativo ? 'Ativo' : 'Inativo'}</Info>
            </dl>
          </Card>
        </aside>
      </div>

      {editModalOpen && (
        <Modal isOpen={editModalOpen} onClose={() => setEditModalOpen(false)} title="Editar paciente" size="xl">
          <PacienteForm paciente={paciente} onSuccess={handleSave} onCancel={() => setEditModalOpen(false)} />
        </Modal>
      )}

      <Toast
        show={toast.show}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast((prev) => ({ ...prev, show: false }))}
      />
    </div>
  )
}
