'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useMemo } from 'react'
import {
  LayoutGrid,
  Users,
  Calendar,
  FileText,
  DollarSign,
  Settings,
  ClipboardCheck,
  X,
  Building2,
  Tag,
  Package,
  LayoutTemplate,
  LifeBuoy,
  LogOut,
  Plus,
} from 'lucide-react'
import { getUserRole } from '@/utils/auth'
import { canAccessModule, getDefaultHomePath, ROLE_NAMES } from '@/utils/roles'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/cn'

function isMenuItemActive(pathname, href) {
  if (pathname === href) return true
  if (href === '/configuracoes') return false
  return pathname.startsWith(`${href}/`)
}

// Grupos como no mockup: principal (sem rótulo) · Financeiro · Clínica.
const MENU_GROUPS = [
  {
    label: null,
    items: [
      { name: 'Dashboard', href: '/dashboard', icon: LayoutGrid, module: 'dashboard' },
      { name: 'Agenda', href: '/agenda', icon: Calendar, module: 'agenda' },
      { name: 'Pacientes', href: '/pacientes', icon: Users, module: 'pacientes' },
      { name: 'Prontuários', href: '/prontuarios', icon: FileText, module: 'prontuarios' },
      { name: 'Frequência', href: '/frequencia', icon: ClipboardCheck, module: 'frequencia' },
    ],
  },
  {
    label: 'Financeiro',
    items: [
      { name: 'Mensalidades', href: '/financeiro/mensalidades', icon: DollarSign, module: 'financeiro' },
      { name: 'Pacotes', href: '/financeiro/pacotes', icon: Package, module: 'financeiro' },
    ],
  },
  {
    label: 'Clínica',
    items: [
      { name: 'Salas', href: '/salas', icon: Building2, module: 'salas' },
      { name: 'Atendimentos', href: '/tipos-atendimento', icon: Tag, module: 'tipos_atendimento' },
      {
        name: 'Modelos de evolução',
        href: '/configuracoes/modelos-evolucao',
        icon: LayoutTemplate,
        module: 'modelos_evolucao',
      },
      { name: 'Configurações', href: '/configuracoes', icon: Settings, module: 'configuracoes' },
      { name: 'Suporte', href: '/suporte', icon: LifeBuoy, module: 'suporte' },
    ],
  },
]

export function Logo({ href = '/', onClick }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex items-center gap-2.5 rounded-lg px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-primary text-primary-foreground">
        <Plus className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span className="text-lg font-bold tracking-tight text-foreground">ClinNext</span>
    </Link>
  )
}

export default function Sidebar({ isOpen, onClose }) {
  const pathname = usePathname()
  const userRole = getUserRole()
  const { user, signOut } = useAuth()

  const groups = useMemo(() => {
    if (!userRole) return []
    return MENU_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((item) => canAccessModule(userRole, item.module)),
    })).filter((g) => g.items.length > 0)
  }, [userRole])

  const homeHref = useMemo(() => getDefaultHomePath(userRole), [userRole])

  // Esc fecha o menu no mobile
  useEffect(() => {
    if (!isOpen) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  const displayName = user?.nome || user?.email?.split('@')[0] || 'Usuário'
  const role = (user?.role || userRole || '').toLowerCase()
  const displayRole = ROLE_NAMES[role] || user?.role || 'Profissional'
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .map((n) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'U'

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 touch-none overscroll-none bg-overlay/40 transition-opacity lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        id="app-sidebar"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col gap-7 border-r border-border bg-sidebar px-4 py-6',
          'transform transition-transform duration-300 ease-in-out',
          'lg:static lg:w-sidebar lg:translate-x-0',
          isOpen ? 'translate-x-0 shadow-modal lg:shadow-none' : '-translate-x-full'
        )}
        aria-label="Menu principal"
      >
        <div className="flex shrink-0 items-center justify-between">
          <Logo href={homeHref} onClick={() => onClose?.()} />
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-3 hover:text-foreground lg:hidden"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Principal" className="-mx-1 flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-1">
          {groups.map((group, gi) => (
            <div key={group.label || `g${gi}`} className="flex flex-col gap-0.5">
              {group.label && (
                <span className="px-3 pb-1.5 text-xs font-semibold text-muted-foreground">{group.label}</span>
              )}
              <ul className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const active = isMenuItemActive(pathname, item.href)
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => onClose && onClose()}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'flex min-h-[40px] items-center gap-3 rounded-lg px-3 text-sm transition-colors',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                          active
                            ? 'bg-primary-soft font-semibold text-primary'
                            : 'font-medium text-secondary hover:bg-surface-2 hover:text-foreground'
                        )}
                      >
                        <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
                        <span className="truncate">{item.name}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2.5 rounded-xl bg-background p-3">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-muted text-13 font-bold text-primary"
            aria-hidden="true"
          >
            {initials}
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold text-foreground">{displayName}</span>
            <span className="truncate text-xs text-muted-foreground">{displayRole}</span>
          </div>
          <button
            type="button"
            onClick={() => signOut()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Sair do sistema"
            title="Sair do sistema"
          >
            <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
      </aside>
    </>
  )
}
