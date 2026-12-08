'use client'

import Link from 'next/link'
import { Menu, Plus } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { getDefaultHomePath } from '@/utils/roles'

/**
 * Barra superior do mobile/tablet (< lg). No desktop o mockup não tem topbar:
 * logo e usuário ficam na sidebar, e cada página tem seu próprio cabeçalho.
 */
export default function Header({ onMenuClick, menuOpen = false }) {
  const { user } = useAuth()
  const displayName = user?.nome || user?.email?.split('@')[0] || 'Usuário'
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .map((n) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'U'

  return (
    <header className="fixed inset-x-0 top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-3 lg:hidden">
      <button
        type="button"
        onClick={onMenuClick}
        className="flex h-11 w-11 items-center justify-center rounded-xl text-secondary transition-colors hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        aria-label="Abrir menu"
        aria-expanded={menuOpen}
        aria-controls="app-sidebar"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>

      <Link
        href={getDefaultHomePath(user?.role?.toLowerCase())}
        className="flex items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
        </span>
        <span className="text-base font-bold tracking-tight text-foreground">ClinNext</span>
      </Link>

      <span
        className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-muted text-xs font-bold text-primary"
        title={displayName}
        aria-label={`Conectado como ${displayName}`}
        role="img"
      >
        {initials}
      </span>
    </header>
  )
}
