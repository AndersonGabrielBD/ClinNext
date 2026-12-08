import { useState, useMemo, useEffect } from 'react'
import { ChevronLeft, ChevronRight, Clock } from 'lucide-react'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, startOfWeek, endOfWeek, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { formatTimeHHmm } from '@/lib/dateUtils'
import { STATUS_COLORS } from '@/components/agenda/AgendamentoCard'

/** Mesma ordem e cores da legenda da sidebar em agenda/page.js */

export default function CalendarView({ agendamentos, onAgendamentoClick, selectedDate, onDateChange }) {
  const canOpenAgendamento = typeof onAgendamentoClick === 'function'
  const [currentMonth, setCurrentMonth] = useState(() => {
    if (selectedDate) {
      const [y, m, d] = selectedDate.split('-').map(Number)
      return new Date(y, m - 1, d)
    }
    return new Date()
  })

  // Sincronizar currentMonth quando selectedDate mudar externamente (ex: troca de view, date picker)
  useEffect(() => {
    if (selectedDate) {
      const [y, m, d] = selectedDate.split('-').map(Number)
      const newDate = new Date(y, m - 1, d)
      setCurrentMonth(prev => {
        if (!isSameMonth(prev, newDate)) return newDate
        return prev
      })
    }
  }, [selectedDate])

  // Gerar os dias do calendário
  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth), { locale: ptBR })
    const end = endOfWeek(endOfMonth(currentMonth), { locale: ptBR })
    return eachDayOfInterval({ start, end })
  }, [currentMonth])

  // Agrupar agendamentos por data
  const agendamentosPorData = useMemo(() => {
    const grouped = {}
    agendamentos.forEach(ag => {
      const dateKey = ag.data_agendamento
      if (!grouped[dateKey]) {
        grouped[dateKey] = []
      }
      grouped[dateKey].push(ag)
    })
    return grouped
  }, [agendamentos])

  const handlePrevMonth = () => {
    const newMonth = subMonths(currentMonth, 1)
    setCurrentMonth(newMonth)
    if (onDateChange) {
      onDateChange(format(startOfMonth(newMonth), 'yyyy-MM-dd'))
    }
  }

  const handleNextMonth = () => {
    const newMonth = addMonths(currentMonth, 1)
    setCurrentMonth(newMonth)
    if (onDateChange) {
      onDateChange(format(startOfMonth(newMonth), 'yyyy-MM-dd'))
    }
  }

  const handleToday = () => {
    const today = new Date()
    setCurrentMonth(today)
    if (onDateChange) {
      onDateChange(format(today, 'yyyy-MM-dd'))
    }
  }

  const handleDayClick = (day) => {
    const dateStr = format(day, 'yyyy-MM-dd')
    if (onDateChange) {
      onDateChange(dateStr)
    }
  }

  const getStatusColor = (status) =>
    STATUS_COLORS[status] || 'bg-surface-3 text-secondary border-border'

  const diasSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

  return (
    <div>
      {/* Header do Calendário */}
      <div className="border-b border-border-subtle pb-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex min-w-0 flex-1 items-center justify-center gap-2 sm:justify-start sm:gap-3">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border text-secondary transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Mês anterior"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <h2 className="min-w-0 flex-1 text-center text-base font-bold capitalize text-foreground sm:flex-none sm:min-w-[12rem]">
              {format(currentMonth, 'MMMM yyyy', { locale: ptBR })}
            </h2>
            <button
              type="button"
              onClick={handleNextMonth}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border text-secondary transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Próximo mês"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleToday}
            className="h-10 w-full shrink-0 rounded-lg border border-border px-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:w-auto"
          >
            Hoje
          </button>
        </div>
      </div>

      {/* Grid do Calendário */}
      <div className="overflow-x-hidden pt-3">
        {/* Cabeçalho dos dias da semana */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-1 sm:mb-2">
          {diasSemana.map((dia) => (
            <div
              key={dia}
              className="py-1 text-center text-xs font-medium text-muted-foreground sm:py-2 sm:text-13"
            >
              {dia}
            </div>
          ))}
        </div>

        {/* Dias do mês */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {calendarDays.map((day) => {
            const dateStr = format(day, 'yyyy-MM-dd')
            const agendamentosNoDia = agendamentosPorData[dateStr] || []
            const isCurrentMonth = isSameMonth(day, currentMonth)
            const isToday = isSameDay(day, new Date())
            const isSelected = selectedDate && isSameDay(day, parseISO(selectedDate))

            return (
              <div
                key={day.toString()}
                role="button"
                tabIndex={0}
                aria-label={format(day, "d 'de' MMMM", { locale: ptBR }) + (agendamentosNoDia.length ? `, ${agendamentosNoDia.length} agendamento(s)` : '')}
                aria-pressed={Boolean(isSelected)}
                onClick={() => handleDayClick(day)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    handleDayClick(day)
                  }
                }}
                className={`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary
 min-h-[64px] sm:min-h-[88px] md:min-h-[100px] lg:min-h-[120px] p-1 sm:p-2 border rounded-md sm:rounded-lg cursor-pointer transition-all
 ${!isCurrentMonth ? 'bg-surface-2 opacity-60' : 'bg-surface hover:bg-primary-tint'}
 ${isToday ? 'border-primary bg-primary-tint' : 'border-border-subtle'}
 ${isSelected ? 'ring-2 ring-primary' : ''}
 `}
              >
                {/* Número do dia */}
                <div className={`
 text-xs sm:text-sm font-semibold mb-0.5 sm:mb-2
 ${isToday ? 'text-primary' : isCurrentMonth ? 'text-foreground' : 'text-muted-foreground'}
 `}>
                  {format(day, 'd')}
                </div>

                {/* Agendamentos — compacto no mobile */}
                <div className="hidden sm:block space-y-1">
                  {agendamentosNoDia.slice(0, 3).map((ag) => (
                    <div
                      key={ag.id}
                      onClick={canOpenAgendamento ? (e) => {
                        e.stopPropagation()
                        onAgendamentoClick(ag)
                      } : undefined}
                      className={`
 rounded-md border p-1 text-xs transition-colors
 ${canOpenAgendamento ? 'cursor-pointer hover:brightness-95' : 'cursor-default'}
 ${getStatusColor(ag.status)}
 `}
                    >
                      <div className="flex items-center gap-1 mb-0.5">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span className="font-medium">
                          {formatTimeHHmm(ag.horario_inicio)}
                        </span>
                      </div>
                      <div className="truncate text-xs">
                        {ag.paciente_nome || ag.paciente?.nome_completo || 'Paciente'}
                      </div>
                    </div>
                  ))}
                  {agendamentosNoDia.length > 3 && (
                    <div className="pl-1 text-xs font-semibold text-primary">
                      +{agendamentosNoDia.length - 3} mais
                    </div>
                  )}
                </div>
                <div className="sm:hidden">
                  {agendamentosNoDia.length > 0 && (
                    <p className="text-xs font-semibold leading-tight text-primary">
                      {agendamentosNoDia.length} agend.
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Footer com estatísticas */}
      <div className="mt-3 border-t border-border-subtle pt-3">
        <div className="flex flex-col gap-2 text-13 text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4 sm:gap-y-1">
          <span className="text-center sm:text-left">
            <strong className="text-foreground">{agendamentos.length}</strong> agendamento(s) neste mês
          </span>
          <span className="text-center sm:text-left">
            <strong className="text-foreground">
              {agendamentos.filter(a => ['agendada', 'confirmada'].includes(a.status)).length}
            </strong> agendado(s)
          </span>
          <span className="text-center sm:text-left">
            <strong className="text-foreground">
              {agendamentos.filter(a => a.status === 'concluida').length}
            </strong> concluído(s)
          </span>
        </div>
      </div>
    </div>
  )
}
