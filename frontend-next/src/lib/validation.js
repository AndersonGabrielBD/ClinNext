// Schemas de validação dos formulários (zod).
//
// São propositalmente permissivos: o backend já valida formatos (CPF, e-mail,
// datas etc.). Aqui só barramos o que antes era checado à mão nos forms
// (campos obrigatórios), para não bloquear fluxos que já funcionavam.
// `.passthrough()` mantém campos extras sem reclamar.

import { z } from 'zod'

const textoObrigatorio = (mensagem) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? v.trim() : v),
    z.string({ required_error: mensagem, invalid_type_error: mensagem }).min(1, mensagem)
  )

const idObrigatorio = (mensagem) =>
  z.preprocess(
    (v) => (v === null || v === undefined ? '' : String(v).trim()),
    z.string().min(1, mensagem)
  )

export const pacienteSchema = z
  .object({
    nome_completo: textoObrigatorio('Nome é obrigatório'),
  })
  .passthrough()

export const evolucaoSchema = z
  .object({
    conteudo: textoObrigatorio('Descrição da evolução (conteúdo) é obrigatória'),
  })
  .passthrough()

export const prontuarioSchema = z
  .object({
    paciente_id: idObrigatorio('Paciente e título são obrigatórios'),
    titulo: textoObrigatorio('Paciente e título são obrigatórios'),
  })
  .passthrough()

/**
 * Valida `data` com `schema` e devolve a mensagem do primeiro erro,
 * ou `null` quando está tudo certo.
 */
export function primeiroErro(schema, data) {
  const result = schema.safeParse(data ?? {})
  if (result.success) return null
  const issue = result.error.issues[0]
  return issue?.message || 'Dados inválidos'
}
