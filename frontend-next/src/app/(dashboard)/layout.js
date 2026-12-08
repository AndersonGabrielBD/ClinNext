'use client'

import { useState, useEffect } from 'react'
import Header from '@/components/common/Header'
import Sidebar from '@/components/common/Sidebar'
import ProtectedRoute from '@/components/auth/ProtectedRoute'

export default function DashboardLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const closeSidebar = () => setSidebarOpen(false)

  // Evita scroll do conteúdo por trás do overlay no mobile (iOS/Safari “vaza” o scroll
  // e pode deslocar o shell inteiro, fazendo o header sumir ao fechar o menu).
  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(max-width: 1023px)')
    const apply = () => {
      if (!mq.matches) {
        document.body.style.removeProperty('overflow')
        document.documentElement.style.removeProperty('overflow')
        return
      }
      if (sidebarOpen) {
        document.body.style.overflow = 'hidden'
        document.documentElement.style.overflow = 'hidden'
      } else {
        document.body.style.removeProperty('overflow')
        document.documentElement.style.removeProperty('overflow')
      }
    }
    apply()
    mq.addEventListener('change', apply)
    return () => {
      mq.removeEventListener('change', apply)
      document.body.style.removeProperty('overflow')
      document.documentElement.style.removeProperty('overflow')
    }
  }, [sidebarOpen])

  return (
    <ProtectedRoute>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary focus:shadow-float"
      >
        Pular para o conteúdo
      </a>
      <div className="flex h-screen min-h-0 min-w-0 bg-background">
        <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} menuOpen={sidebarOpen} />

          <main
            id="conteudo"
            className="min-h-0 min-w-0 flex-1 touch-pan-y overflow-y-auto overflow-x-hidden overscroll-y-contain bg-background max-lg:pt-16"
          >
            <div className="mx-auto w-full max-w-[1400px] min-w-0 px-4 pb-10 pt-6 md:px-6 lg:px-8 lg:pt-7">
              {children}
            </div>
          </main>
        </div>
      </div>
    </ProtectedRoute>
  )
}
