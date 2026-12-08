'use client'

import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import * as api from '@/lib/api'
import { useRouter } from 'next/navigation'
import { getDefaultHomePath } from '@/utils/roles'
import { logger } from '@/lib/logger'

const AuthContext = createContext(undefined)

const TOKEN_KEY = 'token'
const USER_KEY = 'user'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const sessionCheckIdRef = useRef(0)

  useEffect(() => {
    checkSession()
  }, [])

  const checkSession = async () => {
    const checkId = ++sessionCheckIdRef.current
    const tokenAtStart =
      typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null

    try {
      if (tokenAtStart) {
        setIsAuthenticated(true)

        const userData =
          typeof window !== 'undefined' ? localStorage.getItem(USER_KEY) : null
        if (userData) {
          setUser(JSON.parse(userData))
        }

        try {
          const response = await api.getCurrentUser()
          if (checkId !== sessionCheckIdRef.current) return

          if (response && response.user) {
            setUser(response.user)
            if (typeof window !== 'undefined') {
              localStorage.setItem(USER_KEY, JSON.stringify(response.user))
            }
          }
        } catch (error) {
          if (checkId !== sessionCheckIdRef.current) return

          const currentToken =
            typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null
          if (currentToken !== tokenAtStart) return

          logger.error('Erro ao carregar usuário:', error)

          // Só derruba a sessão em falha de autenticação confirmada (401).
          // Erros de rede/timeout/500 são transitórios — a sessão local
          // (já carregada do localStorage acima) é mantida.
          if (error.status === 401) {
            if (typeof window !== 'undefined') {
              localStorage.removeItem(TOKEN_KEY)
              localStorage.removeItem(USER_KEY)
            }
            setIsAuthenticated(false)
            setUser(null)
          }
        }
      } else {
        setIsAuthenticated(false)
        setUser(null)
      }
    } catch (error) {
      if (checkId !== sessionCheckIdRef.current) return
      logger.error('Erro ao verificar sessão:', error)
      setIsAuthenticated(false)
      setUser(null)
    } finally {
      if (checkId === sessionCheckIdRef.current) {
        setLoading(false)
      }
    }
  }

  const signIn = async (email, password) => {
    sessionCheckIdRef.current += 1
    setLoading(true)

    try {
      const response = await api.login(email, password)

      if (response && response.token && response.user) {
        // Armazenar token e usuário
        if (typeof window !== 'undefined') {
          localStorage.setItem(TOKEN_KEY, response.token)
          localStorage.setItem(USER_KEY, JSON.stringify(response.user))
        }

        setIsAuthenticated(true)
        setUser(response.user)
        
        router.replace(getDefaultHomePath(response.user.role?.toLowerCase()))
        return response
      } else {
        throw new Error('Resposta inválida do servidor')
      }
    } catch (error) {
      logger.error('Erro no login:', error)
      // Garantir que estados são resetados em caso de erro
      setIsAuthenticated(false)
      setUser(null)
      
      // Re-lançar o erro para ser tratado no componente
      throw error
    } finally {
      setLoading(false)
    }
  }

  const signOut = async () => {
    try {
      setLoading(true)
      
      // Limpar todo o localStorage para evitar estados residuais
      if (typeof window !== 'undefined') {
        localStorage.clear()
        sessionStorage.clear()
      }

      setIsAuthenticated(false)
      setUser(null)
      
      // Forçar recarregamento completo para limpar qualquer estado em memória
      window.location.href = '/login'
    } catch (error) {
      logger.error('Erro ao fazer logout:', error)
      // Em caso de erro, ainda tentar redirecionar
      window.location.href = '/login'
    } finally {
      setLoading(false)
    }
  }

  const value = {
    user,
    loading,
    signIn,
    signOut,
    isAuthenticated,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

