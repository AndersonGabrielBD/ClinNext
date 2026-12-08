'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Edit, FileText, UserCheck, UserX } from 'lucide-react'
import { isValid, parseISO } from 'date-fns'
import { pacienteService } from '@/services/pacienteService'
import { getUserRole } from '@/utils/auth'
import { canAccessModule, canPerformAction } from '@/utils/roles'
import Avatar from '@/components/ui/Avatar'
import Badge from '@/components/ui/Badge'

const safeParseDate = (dateValue) => {
  if (!dateValue) return null
  try {
    let date
    if (typeof dateValue === 'string') {
      const isoString = dateValue.includes(' ') ? dateValue.replace(' ', 'T') : dateValue
      const fullIsoString = isoString.includes('T') ? isoString : `${isoString}T00:00:00`
      date = parseISO(fullIsoString)
    } else {
      date = new Date(dateValue)
    }
    return isValid(date) ? date : null
  } catch {
    return null
  }
}

export const calculateAge = (birthDate) => {
  const date = safeParseDate(birthDate)
  if (!date) return null
  const age = Math.floor((Date.now() - date.getTime()) / (365.25 * 24 * 60 * 60 * 1000))
  return age >= 0 ? age : null
}

const iconBtn =
  'flex h-10 w-10 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-surface-3 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'

/**
 * Linha da tabela de pacientes (Pacientes.dc.html). Mantém o comportamento do
 * antigo PacienteCard: carrega os profissionais vinculados e expõe
 * Perfil · Prontuários · Editar · Desativar/Reativar conforme o papel.
 */
export default function PacienteRow({ paciente, onEdit, onDeactivate, onReactivate }) {
  const userRole = getUserRole()
  const canEdit = canPerformAction(userRole, 'pacientes', 'edit')
  const canDelete = canPerformAction(userRole, 'pacientes', 'delete')
  const canSeeProntuarios = canAccessModule(userRole, 'prontuarios')

  const [profissionais, setProfissionais] = useState([])

  useEffect(() => {
    let cancelled = false
    if (!paciente?.id) return undefined
    pacienteService
      .getProfissionais(paciente.id)
      .then((data) => {
        if (!cancelled) setProfissionais(Array.isArray(data) ? data : [])
      })
      .catch(() => {
        /* silencioso, como antes */
      })
    return () => {
      cancelled = true
    }
  }, [paciente?.id])

  const age = calculateAge(paciente.data_nascimento)
  const sub = [age !== null ? `${age} anos` : null, paciente.responsavel_nome ? `Resp.: ${paciente.responsavel_nome}` : null]
    .filter(Boolean)
    .join(' · ')

  return (
    <tr className={paciente.ativo ? '' : 'bg-surface-2'}>
      <td className="border-b border-border-subtle px-4 py-3 sm:px-5">
        <Link
          href={`/pacientes/${paciente.id}`}
          className="flex items-center gap-3 rounded-lg text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Avatar name={paciente.nome_completo} tone={paciente.ativo ? 'auto' : 'neutral'} />
          <span className="flex min-w-0 flex-col gap-px">
            <span className="truncate font-semibold hover:text-primary">{paciente.nome_completo}</span>
            {sub && <span className="truncate text-xs text-muted-foreground">{sub}</span>}
          </span>
        </Link>
      </td>
      <td className="hidden border-b border-border-subtle px-3 py-3 tabular-nums text-secondary md:table-cell">
        {paciente.telefone_principal || <span className="text-muted-foreground">—</span>}
      </td>
      <td className="hidden border-b border-border-subtle px-3 py-3 text-secondary lg:table-cell">
        {profissionais.length > 0 ? (
          <span className="line-clamp-2">{profissionais.map((p) => p.nome_completo).join(', ')}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
      <td className="hidden border-b border-border-subtle px-3 py-3 text-secondary xl:table-cell">
        {paciente.cpf || <span className="text-muted-foreground">—</span>}
      </td>
      <td className="border-b border-border-subtle px-3 py-3">
        <Badge tone={paciente.ativo ? 'success' : 'neutral'}>{paciente.ativo ? 'Ativo' : 'Inativo'}</Badge>
      </td>
      <td className="border-b border-border-subtle py-2 pl-2 pr-3 sm:pr-5">
        <div className="flex items-center justify-end gap-0.5">
          {canSeeProntuarios && (
            <Link
              href={`/prontuarios?paciente_id=${paciente.id}`}
              className={iconBtn}
              aria-label={`Prontuários de ${paciente.nome_completo}`}
              title="Prontuários"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          {paciente.ativo
            ? canEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(paciente)}
                  className={iconBtn}
                  aria-label={`Editar ${paciente.nome_completo}`}
                  title="Editar"
                >
                  <Edit className="h-4 w-4" aria-hidden="true" />
                </button>
              )
            : null}
          {paciente.ativo
            ? canDelete && (
                <button
                  type="button"
                  onClick={() => onDeactivate(paciente.id)}
                  className={`${iconBtn} hover:bg-danger-soft hover:text-danger`}
                  aria-label={`Desativar ${paciente.nome_completo}`}
                  title="Desativar"
                >
                  <UserX className="h-4 w-4" aria-hidden="true" />
                </button>
              )
            : canEdit && (
                <button
                  type="button"
                  onClick={() => onReactivate(paciente.id)}
                  className={`${iconBtn} hover:bg-success-soft hover:text-success`}
                  aria-label={`Reativar ${paciente.nome_completo}`}
                  title="Reativar"
                >
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
        </div>
      </td>
    </tr>
  )
}
