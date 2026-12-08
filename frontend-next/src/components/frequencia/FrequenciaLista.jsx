'use client'

import { useState, useEffect } from 'react'
import { frequenciaService } from '@/services/frequenciaService'
import { useAuth } from '@/context/AuthContext'
import { 
  Calendar, 
  Check, 
  X, 
  Trash2, 
  AlertCircle,
  User,
  Link2
} from 'lucide-react'
import Toast from '@/components/common/Toast'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { parseDateSafe } from '@/lib/dateUtils'
import { logger } from '@/lib/logger'
import ConfirmDialog from '@/components/ui/ConfirmDialog'

export default function FrequenciaLista({ pacienteId, pacienteNome, user: userProp }) {
  const { user: userContext } = useAuth()
  const user = userProp || userContext
  const [frequencias, setFrequencias] = useState([])
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' })
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [frequenciaToDelete, setFrequenciaToDelete] = useState(null)

  // Verificar se é admin ou recepcionista
  const isAdminOrRecepcao = user?.role === 'admin' || user?.role === 'recepcao'

  useEffect(() => {
    loadFrequencias()
  }, [pacienteId])

  const loadFrequencias = async () => {
    try {
      setLoading(true)
      const data = await frequenciaService.getByPacienteId(pacienteId)
      setFrequencias(data)
    } catch (error) {
      logger.error('Erro ao carregar frequências:', error)
      setToast({ 
        show: true, 
        message: 'Erro ao carregar frequências', 
        type: 'error' 
      })
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteClick = (frequencia) => {
    setFrequenciaToDelete(frequencia)
    setDeleteModalOpen(true)
  }

  const confirmDelete = async () => {
    if (!frequenciaToDelete) return

    try {
      await frequenciaService.delete(frequenciaToDelete.id)
      setToast({ 
        show: true, 
        message: 'Frequência deletada com sucesso!', 
        type: 'success' 
      })
      setDeleteModalOpen(false)
      setFrequenciaToDelete(null)
      loadFrequencias()
    } catch (error) {
      logger.error('Erro ao deletar frequência:', error)
      setToast({ 
        show: true, 
        message: 'Erro ao deletar frequência', 
        type: 'error' 
      })
    }
  }

  if (loading) {
    return <div className="text-center py-8 text-neutral-600">Carregando frequências...</div>
  }

  if (frequencias.length === 0) {
    return (
      <div className="bg-surface rounded-lg p-8 text-center border border-border">
        <AlertCircle className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
        <p className="text-neutral-600">Nenhuma frequência registrada para este paciente</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Histórico de Frequências</h3>
        <span className="text-sm text-neutral-600">
          {frequencias.length} registros
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-neutral-50">
              <th className="px-4 py-3 text-left">Data</th>
              <th className="px-4 py-3 text-left">Profissional</th>
              <th className="px-4 py-3 text-center">Comparecimento</th>
              <th className="px-4 py-3 text-left">Observações</th>
              <th className="px-4 py-3 text-left">Registrado por</th>
              <th className="px-4 py-3 text-center">Agendamento</th>
              {isAdminOrRecepcao && <th className="px-4 py-3 text-center">Ações</th>}
            </tr>
          </thead>
          <tbody>
            {frequencias.map((freq) => (
              <tr 
                key={freq.id} 
                className="border-b border-border hover:bg-neutral-50 transition-colors"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-neutral-400" />
                    {(() => {
                      const date = parseDateSafe(freq.data_atendimento)
                      return date ? format(date, 'dd/MM/yyyy', { locale: ptBR }) : 'Data inválida'
                    })()}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-neutral-400" />
                    {freq.profissional_nome || 'Profissional desconhecido'}
                  </div>
                </td>
                <td className="px-4 py-3 text-center">
                  {freq.compareceu ? (
                    <div className="flex items-center justify-center gap-1">
                      <Check className="w-4 h-4 text-green-600" />
                      <span className="text-green-600 font-medium">Presente</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-1">
                      <X className="w-4 h-4 text-red-600" />
                      <span className="text-red-600 font-medium">Ausente</span>
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-neutral-600">
                  {freq.observacoes ? (
                    <span className="text-xs bg-neutral-100 px-2 py-1 rounded">
                      {freq.observacoes.substring(0, 30)}{freq.observacoes.length > 30 ? '...' : ''}
                    </span>
                  ) : (
                    <span className="text-neutral-400 italic">-</span>
                  )}
                </td>
                <td className="px-4 py-3 text-neutral-600 text-xs">
                  {freq.registrado_por_nome || freq.usuario_nome || 'Desconhecido'}
                </td>
                <td className="px-4 py-3 text-center">
                  {freq.agendamento_id ? (
                    <span
                      className="inline-flex items-center gap-1 text-teal-600"
                      title="Vinculado ao agendamento"
                    >
                      <Link2 className="w-4 h-4" />
                      <span className="text-xs">Vinculado</span>
                    </span>
                  ) : (
                    <span className="text-neutral-300 text-xs">-</span>
                  )}
                </td>
                {isAdminOrRecepcao && (
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => handleDeleteClick(freq)}
                      className="inline-flex items-center gap-1 px-3 py-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                      title="Deletar frequência"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span className="text-xs">Deletar</span>
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal de Confirmação de Deleção */}
      <ConfirmDialog
        isOpen={Boolean(deleteModalOpen && frequenciaToDelete)}
        onClose={() => {
          setDeleteModalOpen(false)
          setFrequenciaToDelete(null)
        }}
        onConfirm={confirmDelete}
        title="Excluir frequência"
        confirmLabel="Excluir"
        tone="danger"
      >
        {frequenciaToDelete && (
          <p className="text-sm leading-relaxed text-secondary">
            Tem certeza que deseja excluir a frequência registrada em{' '}
            <strong className="text-foreground">
              {(() => {
                const date = parseDateSafe(frequenciaToDelete.data_atendimento)
                return date ? format(date, 'dd/MM/yyyy', { locale: ptBR }) : 'Data inválida'
              })()}
            </strong>
            {frequenciaToDelete.profissional_nome && (
              <>
                {' '}com <strong className="text-foreground">{frequenciaToDelete.profissional_nome}</strong>
              </>
            )}
            ? Esta ação não pode ser desfeita.
          </p>
        )}
      </ConfirmDialog>

      {/* Toast Notification */}
      <Toast
        show={toast.show}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ ...toast, show: false })}
      />
    </div>
  )
}
