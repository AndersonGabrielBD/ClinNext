'use client'

import { useId, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '@/lib/cn'

/**
 * Campo de senha com mostrar/esconder (visual do Login.dc.html: 48px, raio 12px).
 * @param {string} label - Rótulo do campo
 * @param {string} value - Valor do campo
 * @param {function} onChange - Callback para mudança de valor
 * @param {string} placeholder - Placeholder do campo
 * @param {boolean} hasError - Se o campo tem erro
 * @param {boolean} disabled - Se o campo está desabilitado
 * @param {React.ComponentType} errorIcon - Ícone exibido em caso de erro (opcional)
 * @param {React.ReactNode} labelAside - Conteúdo à direita do rótulo (ex.: "Esqueci minha senha")
 * @param {string} autoComplete - padrão "current-password"
 */
export default function PasswordInput({
  label,
  value,
  onChange,
  placeholder = 'Sua senha',
  hasError = false,
  disabled = false,
  errorIcon: ErrorIcon = null,
  labelAside = null,
  autoComplete = 'current-password',
  id,
  describedBy,
}) {
  const [showPassword, setShowPassword] = useState(false)
  const autoId = useId().replace(/:/g, '')
  const inputId = id || `pwd-${autoId}`

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={inputId} className="text-13 font-semibold text-secondary">
          {label}
        </label>
        {labelAside}
      </div>
      <div className="relative">
        <input
          id={inputId}
          type={showPassword ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          className={cn(
            'h-12 w-full rounded-xl border bg-surface pl-3.5 pr-12 text-15 text-foreground outline-none transition-colors',
            'placeholder:text-subtle focus:ring-2',
            hasError
              ? 'border-danger-strong focus:border-danger-strong focus:ring-danger-strong/20'
              : 'border-input focus:border-primary focus:ring-primary/20',
            disabled && 'cursor-not-allowed opacity-60'
          )}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete={autoComplete}
          aria-invalid={hasError || undefined}
          aria-describedby={describedBy}
        />
        <div className="absolute inset-y-0 right-1 flex items-center gap-1">
          {ErrorIcon && hasError && <ErrorIcon className="h-5 w-5 text-danger-strong" aria-hidden="true" />}
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            disabled={disabled}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
            aria-label={showPassword ? 'Esconder senha' : 'Mostrar senha'}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>
    </div>
  )
}
