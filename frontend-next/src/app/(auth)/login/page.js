'use client'

import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { AlertCircle, Plus } from 'lucide-react'
import PasswordInput from '@/components/common/PasswordInput'
import Link from 'next/link'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({ email: false, password: false })
  const { signIn, loading } = useAuth()

  const validateEmail = (email) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    
    setError('')
    setFieldErrors({ email: false, password: false })

    if (!email || !password) {
      setError('Preencha todos os campos para continuar')
      setFieldErrors({ email: !email, password: !password })
      return
    }

    if (!validateEmail(email)) {
      setError('Por favor, insira um e-mail válido')
      setFieldErrors({ email: true, password: false })
      return
    }
    
    try {
      await signIn(email, password)
    } catch (err) {
      e.preventDefault()
      const errorMessage = err.message || 'Erro ao fazer login'
      
      if (errorMessage.includes('credentials') || errorMessage.includes('Invalid')) {
        setError('E-mail ou senha incorretos. Verifique seus dados e tente novamente.')
        setFieldErrors({ email: true, password: true })
      } else if (errorMessage.includes('email')) {
        setError('E-mail não encontrado no sistema')
        setFieldErrors({ email: true, password: false })
      } else if (errorMessage.includes('password') || errorMessage.includes('senha')) {
        setError('Senha incorreta. Tente novamente.')
        setFieldErrors({ email: false, password: true })
      } else {
        setError(errorMessage)
        setFieldErrors({ email: true, password: true })
      }
    }
  }

  const handleEmailChange = (e) => {
    setEmail(e.target.value)
    if (fieldErrors.email) setFieldErrors({ ...fieldErrors, email: false })
  }

  const handlePasswordChange = (e) => {
    setPassword(e.target.value)
    if (fieldErrors.password) setFieldErrors({ ...fieldErrors, password: false })
  }

  return (
    <div className="flex min-h-screen flex-wrap bg-background text-foreground">
      {/* Painel da marca (mockup Login.dc.html) */}
      <section className="relative hidden flex-[1_1_420px] flex-col justify-between gap-12 overflow-hidden bg-primary p-12 text-primary-foreground lg:flex">
        <svg
          aria-hidden="true"
          width="520"
          height="520"
          viewBox="0 0 520 520"
          className="pointer-events-none absolute -bottom-40 -right-40 opacity-[0.14]"
        >
          <circle cx="260" cy="260" r="250" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="260" cy="260" r="190" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="260" cy="260" r="130" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M260 200v120M200 260h120" stroke="#FFFFFF" strokeWidth="10" strokeLinecap="round" />
        </svg>
        <div className="relative flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-white text-primary">
            <Plus className="h-5 w-5" strokeWidth={2.4} aria-hidden="true" />
          </span>
          <span className="text-xl font-bold tracking-tight">ClinNext</span>
        </div>
        <div className="relative flex max-w-[440px] flex-col gap-4">
          <p className="text-34 font-bold [text-wrap:balance]">
            Agenda, prontuários e financeiro da clínica em um só lugar.
          </p>
          <p className="text-base leading-relaxed text-[#D3EAE5]">
            Dados de saúde protegidos e acesso separado para cada profissional.
          </p>
        </div>
        <span className="relative text-13 text-[#BFE0D9]">© 2026 ClinNext</span>
      </section>

      {/* Formulário */}
      <section className="flex flex-[999_1_480px] items-center justify-center px-6 py-12">
        <div className="w-full max-w-[400px] animate-fade-in">
          {/* Logo no mobile */}
          <div className="mb-10 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary text-primary-foreground">
              <Plus className="h-5 w-5" strokeWidth={2.4} aria-hidden="true" />
            </span>
            <span className="text-xl font-bold tracking-tight">ClinNext</span>
          </div>

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5" aria-describedby={error ? 'login-error' : undefined}>
            <div className="flex flex-col gap-1.5">
              <h1 className="text-28 font-bold">Entrar</h1>
              <p className="text-15 text-muted-foreground">Use o e-mail cadastrado pela sua clínica.</p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="login-email" className="text-13 font-semibold text-secondary">
                E-mail
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={handleEmailChange}
                autoComplete="email"
                inputMode="email"
                aria-invalid={fieldErrors.email || undefined}
                className={`h-12 w-full rounded-xl border bg-surface px-3.5 text-15 text-foreground outline-none transition-colors placeholder:text-subtle focus:ring-2 ${
                  fieldErrors.email
                    ? 'border-danger-strong focus:border-danger-strong focus:ring-danger-strong/20'
                    : 'border-input focus:border-primary focus:ring-primary/20'
                }`}
                placeholder="voce@clinica.com.br"
                disabled={loading}
              />
            </div>

            <PasswordInput
              id="login-password"
              label="Senha"
              value={password}
              onChange={handlePasswordChange}
              placeholder="Sua senha"
              hasError={fieldErrors.password}
              disabled={loading}
              errorIcon={AlertCircle}
              labelAside={
                <Link
                  href="/forgot-password"
                  className="rounded text-13 font-semibold text-primary hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Esqueci minha senha
                </Link>
              }
            />

            {error && (
              <div
                id="login-error"
                role="alert"
                className="flex items-center gap-2.5 rounded-xl border border-danger-200 bg-danger-soft p-3.5 animate-shake"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                <p className="text-sm font-medium text-danger">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-15 font-bold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" />
                  <span className="sr-only">Entrando…</span>
                </>
              ) : (
                'Entrar'
              )}
            </button>

            <p className="text-center text-13 leading-normal text-muted-foreground">
              Ainda não tem acesso? Peça ao administrador da sua clínica.
            </p>
          </form>
        </div>
      </section>
    </div>
  )
}
