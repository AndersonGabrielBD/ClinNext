'use client'

import { useState, useEffect } from 'react'
import { prontuarioService } from '@/services/prontuarioService'
import { pacienteService } from '@/services/pacienteService'
import { profissionalService } from '@/services/profissionalService'
import { getUserRole } from '@/utils/auth'
import { prontuarioSchema, primeiroErro } from '@/lib/validation'
import Button from '@/components/common/Button'
import { logger } from '@/lib/logger'

export default function ProntuarioForm({ 
  prontuario, 
  initialPacienteId,
  onSuccess, 
  onCancel 
}) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [pacientes, setPacientes] = useState([])

  const [formData, setFormData] = useState({
    paciente_id: prontuario?.paciente_id || initialPacienteId || '',
    titulo: prontuario?.titulo || '',
    descricao: prontuario?.descricao || '',
    queixas: prontuario?.queixas || '',
    diagnostico_preliminar: prontuario?.diagnostico_preliminar || '',
    historico_clinico: prontuario?.historico_clinico || '',
    alergias: prontuario?.alergias || '',
    medicacoes: prontuario?.medicacoes || ''
  })

  useEffect(() => {
    loadPacientes()
  }, [])

  const loadPacientes = async () => {
    try {
      const userRole = getUserRole()
      const isProfissional = ['fono', 'medico', 'profissional'].includes(userRole)
      
      // Profissionais veem apenas seus pacientes vinculados
      let data
      if (isProfissional) {
        data = await profissionalService.getMyPacientes({ ativo: true })
      } else {
        data = await pacienteService.getAll({ ativo: true })
      }
      
      setPacientes(data)
    } catch (error) {
      logger.error('Erro ao carregar pacientes:', error)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    // Sem console.log do formData aqui: são dados clínicos do paciente, e o
    // console fica visível em produção (devtools, extensões, ferramentas de
    // crash reporting que capturam o histórico do console).
    const erroValidacao = primeiroErro(prontuarioSchema, formData)
    if (erroValidacao) {
      setError(erroValidacao)
      return
    }

    try {
      setLoading(true)

      if (prontuario) {
        await prontuarioService.update(prontuario.id, formData)
      } else {
        await prontuarioService.create(formData)
      }

      onSuccess()
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') {
        logger.error('[ProntuarioForm] Erro ao salvar:', err)
      }
      setError(err.message || 'Erro ao salvar prontuário')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* Paciente e Título */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="lg:col-span-2">
          <label className="mb-1.5 block text-13 font-semibold text-secondary">
            Paciente *
          </label>
          <select
            value={formData.paciente_id}
            onChange={(e) => setFormData({ ...formData, paciente_id: e.target.value })}
            className="input-field"
            required
            disabled={!!prontuario}
          >
            <option value="">Selecione um paciente</option>
            {pacientes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome_completo}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label className="mb-1.5 block text-13 font-semibold text-secondary">
            Título do Prontuário *
          </label>
          <input
            type="text"
            value={formData.titulo}
            onChange={(e) => setFormData({ ...formData, titulo: e.target.value })}
            className="input-field"
            placeholder="Ex: Avaliação Inicial, Seguimento Mensal, etc."
            required
          />
        </div>
      </div>

      {/* Descrição */}
      <div>
        <label className="mb-1.5 block text-13 font-semibold text-secondary">
          Descrição
        </label>
        <textarea
          value={formData.descricao}
          onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
          rows={3}
          className="input-field"
          placeholder="Descrição geral do prontuário..."
        />
      </div>

      {/* Queixas */}
      <div>
        <label className="mb-1.5 block text-13 font-semibold text-secondary">
          Queixas
        </label>
        <textarea
          value={formData.queixas}
          onChange={(e) => setFormData({ ...formData, queixas: e.target.value })}
          rows={4}
          className="input-field"
          placeholder="Descreva as queixas principais do paciente..."
        />
      </div>

      {/* Diagnóstico Preliminar */}
      <div>
        <label className="mb-1.5 block text-13 font-semibold text-secondary">
          Diagnóstico Preliminar
        </label>
        <textarea
          value={formData.diagnostico_preliminar}
          onChange={(e) => setFormData({ ...formData, diagnostico_preliminar: e.target.value })}
          rows={3}
          className="input-field"
          placeholder="Diagnóstico inicial do paciente..."
        />
      </div>

      {/* Histórico Clínico */}
      <div>
        <label className="mb-1.5 block text-13 font-semibold text-secondary">
          Histórico Clínico
        </label>
        <textarea
          value={formData.historico_clinico}
          onChange={(e) => setFormData({ ...formData, historico_clinico: e.target.value })}
          rows={4}
          className="input-field"
          placeholder="Histórico médico relevante, cirurgias anteriores, condições preexistentes..."
        />
      </div>

      {/* Alergias e Medicações */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <label className="mb-1.5 block text-13 font-semibold text-secondary">
            Alergias
          </label>
          <textarea
            value={formData.alergias}
            onChange={(e) => setFormData({ ...formData, alergias: e.target.value })}
            rows={3}
            className="input-field"
            placeholder="Liste as alergias conhecidas..."
          />
        </div>

        <div>
          <label className="mb-1.5 block text-13 font-semibold text-secondary">
            Medicações em Uso
          </label>
          <textarea
            value={formData.medicacoes}
            onChange={(e) => setFormData({ ...formData, medicacoes: e.target.value })}
            rows={3}
            className="input-field"
            placeholder="Medicações atuais do paciente..."
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3 pt-4">
        <Button type="submit" loading={loading} className="flex-1">
          {prontuario ? 'Atualizar' : 'Criar'} Prontuário
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
