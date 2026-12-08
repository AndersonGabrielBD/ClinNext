// Configuração central do frontend.
//
// NEXT_PUBLIC_API_URL é embutida no bundle em tempo de build. Em desenvolvimento,
// sem a variável, usamos o Flask local (porta 5000). Em produção, a ausência da
// variável é erro de configuração: falhamos com mensagem clara em vez de apontar
// silenciosamente para localhost (o que só apareceria como "Failed to fetch").

const RAW_API_URL = process.env.NEXT_PUBLIC_API_URL
const DEV_FALLBACK_API_URL = 'http://localhost:5000'

export const API_URL_MISSING_MESSAGE =
  'NEXT_PUBLIC_API_URL não está configurada. Defina a variável de ambiente no build (ex.: Vercel → Settings → Environment Variables) e faça um novo deploy.'

/** URL base da API (sem barra final). Lança erro em produção se a env não existir. */
export function getApiUrl() {
  const value = (RAW_API_URL || '').trim().replace(/\/+$/, '')
  if (value) return value
  if (process.env.NODE_ENV === 'production') {
    throw new Error(API_URL_MISSING_MESSAGE)
  }
  return DEV_FALLBACK_API_URL
}
