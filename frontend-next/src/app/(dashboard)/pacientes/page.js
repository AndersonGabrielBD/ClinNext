'use client'

import { useEffect, useState } from 'react'
import { pacienteService } from '@/services/pacienteService'
import { profissionalService } from '@/services/profissionalService'
import { Plus, Search, Users } from 'lucide-react'
import Button from '@/components/common/Button'
import Modal from '@/components/common/Modal'
import { LoadingSkeleton } from '@/components/common/LoadingSpinner'
import EmptyState from '@/components/common/EmptyState'
import PacienteRow from '@/components/pacientes/PacienteRow'
import PacienteForm from '@/components/pacientes/PacienteForm'
import Toast from '@/components/common/Toast'
import PageHeader from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/Field'
import { SegmentedControl } from '@/components/ui/Tabs'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { getUserRole } from '@/utils/auth'
import { canPerformAction } from '@/utils/roles'
import { logger } from '@/lib/logger'

const PAGE_SIZE = 25

export default function PacientesPage() {
  const [pacientes, setPacientes] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingPaciente, setEditingPaciente] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  // 'ativos' | 'inativos' | 'todos' — inativos/todos buscam a lista completa (como o antigo 'Mostrar inativos')
  const [situacao, setSituacao] = useState('ativos')
  const showInactive = situacao !== 'ativos'
  const [page, setPage] = useState(1)
  const userRole = getUserRole()
  const canCreate = canPerformAction(userRole, 'pacientes', 'create')
  const isProfissional = ['fono', 'medico', 'profissional'].includes(userRole)
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' })
  const [deactivateConfirm, setDeactivateConfirm] = useState({ open: false, id: null })

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type })
  }

  useEffect(() => {
    loadPacientes()
  }, [showInactive])

  const loadPacientes = async () => {
    try {
      setLoading(true)
      let data
      if (isProfissional) {
        data = await profissionalService.getMyPacientes({ 
          ativo: showInactive ? undefined : true 
        })
      } else {
        data = await pacienteService.getAll({ 
          ativo: showInactive ? undefined : true 
        })
      }
      setPacientes(data)
    } catch (error) {
      logger.error('Erro ao carregar pacientes:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = () => {
    setEditingPaciente(null)
    setModalOpen(true)
  }

  const handleEdit = (paciente) => {
    setEditingPaciente(paciente)
    setModalOpen(true)
  }

  const handleDeactivate = (id) => {
    setDeactivateConfirm({ open: true, id })
  }

  const confirmDeactivate = async () => {
    try {
      await pacienteService.deactivate(deactivateConfirm.id)
      setDeactivateConfirm({ open: false, id: null })
      await loadPacientes()
      showToast('Paciente desativado com sucesso', 'success')
    } catch (error) {
      showToast('Erro ao desativar paciente', 'error')
    }
  }

  const handleReactivate = async (id) => {
    try {
      await pacienteService.reactivate(id)
      await loadPacientes()
    } catch (error) {
      showToast('Erro ao reativar paciente', 'error')
    }
  }

  const handleSave = async () => {
    setModalOpen(false)
    await loadPacientes()
  }

  const filteredPacientes = (searchTerm
    ? pacientes.filter(p =>
        p.nome_completo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.cpf?.includes(searchTerm) ||
        p.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.telefone_principal?.includes(searchTerm)
      )
    : pacientes
  ).filter(p => (situacao === 'inativos' ? !p.ativo : true))

  const totalAtivos = pacientes.filter(p => p.ativo).length
  const totalInativos = pacientes.filter(p => !p.ativo).length

  const totalPages = Math.max(1, Math.ceil(filteredPacientes.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageStart = (currentPage - 1) * PAGE_SIZE
  const pageItems = filteredPacientes.slice(pageStart, pageStart + PAGE_SIZE)

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        className="mb-0"
        eyebrow={
          loading
            ? 'Carregando…'
            : situacao === 'ativos'
              ? `${totalAtivos} pacientes ativos`
              : `${pacientes.length} pacientes · ${totalAtivos} ativos · ${totalInativos} inativos`
        }
        title="Pacientes"
        actions={
          canCreate && (
            <Button type="button" onClick={handleCreate} icon={<Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />}>
              Novo paciente
            </Button>
          )
        }
      />

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2.5">
        <SearchInput
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value)
            setPage(1)
          }}
          placeholder="Nome, CPF, e-mail ou telefone"
          label="Buscar pacientes"
          icon={<Search className="h-4 w-4" aria-hidden="true" />}
          className="min-w-0 flex-[1_1_280px] sm:max-w-[420px]"
        />
        <SegmentedControl
          label="Situação"
          value={situacao}
          onChange={(v) => {
            setSituacao(v)
            setPage(1)
          }}
          options={[
            { value: 'ativos', label: 'Ativos' },
            { value: 'inativos', label: 'Inativos' },
            { value: 'todos', label: 'Todos' },
          ]}
        />
      </div>

      {/* Lista */}
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : filteredPacientes.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface">
          <EmptyState
            title="Nenhum paciente encontrado"
            description={searchTerm ? 'Tente buscar com outros termos' : 'Cadastre o primeiro paciente da clínica'}
            icon={<Users className="h-8 w-8" aria-hidden="true" />}
            action={!searchTerm && canCreate ? handleCreate : undefined}
            actionLabel={!searchTerm && canCreate ? 'Cadastrar paciente' : undefined}
          />
        </div>
      ) : (
        <section aria-label="Lista de pacientes" className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-surface-2 text-left text-xs text-muted-foreground">
                  <th scope="col" className="border-b border-border px-4 py-3 font-semibold sm:px-5">Paciente</th>
                  <th scope="col" className="hidden border-b border-border px-3 py-3 font-semibold md:table-cell">Telefone</th>
                  <th scope="col" className="hidden border-b border-border px-3 py-3 font-semibold lg:table-cell">Profissionais</th>
                  <th scope="col" className="hidden border-b border-border px-3 py-3 font-semibold xl:table-cell">CPF</th>
                  <th scope="col" className="border-b border-border px-3 py-3 font-semibold">Situação</th>
                  <th scope="col" className="border-b border-border px-3 py-3 sm:pr-5">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((paciente) => (
                  <PacienteRow
                    key={paciente.id}
                    paciente={paciente}
                    onEdit={handleEdit}
                    onDeactivate={handleDeactivate}
                    onReactivate={handleReactivate}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
            <span className="text-13 text-muted-foreground">
              Mostrando {pageStart + 1}–{Math.min(pageStart + PAGE_SIZE, filteredPacientes.length)} de{' '}
              {filteredPacientes.length}
            </span>
            {totalPages > 1 && (
              <div className="flex gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={currentPage <= 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  Anterior
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  Próxima
                </Button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Modal cadastro/edição */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPaciente ? 'Editar paciente' : 'Novo paciente'}
        size="xl"
      >
        <PacienteForm
          paciente={editingPaciente}
          onSuccess={handleSave}
          onCancel={() => setModalOpen(false)}
        />
      </Modal>

      <ConfirmDialog
        isOpen={deactivateConfirm.open}
        onClose={() => setDeactivateConfirm({ open: false, id: null })}
        onConfirm={confirmDeactivate}
        title="Desativar paciente"
        description="O paciente ficará inativo e não aparecerá nas listagens padrão. Você pode reativá-lo depois."
        confirmLabel="Desativar"
        tone="danger"
      />

      <Toast
        show={toast.show}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast(prev => ({ ...prev, show: false }))}
      />
    </div>
  )
}
