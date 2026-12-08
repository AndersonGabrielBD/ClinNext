'use client'

import { useEffect, useState } from 'react'
import { prontuarioService } from '@/services/prontuarioService'
import { modeloEvolucaoService } from '@/services/modeloEvolucaoService'
import Button from '@/components/common/Button'
import { Input, Select, Textarea } from '@/components/ui/Field'
import { evolucaoSchema, primeiroErro } from '@/lib/validation'
import { HUMOR_OPTIONS, COMPORTAMENTO_OPTIONS } from '@/constants/evolucaoTemplates'

function toDatetimeLocalValue(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function fromDatetimeLocalValue(s) {
  if (!s || !String(s).trim()) return undefined
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return undefined
  return d.toISOString()
}

function mapRowToForm(row) {
  if (!row) {
    return {
      titulo_resumo: '',
      conteudo: '',
      observacoes: '',
      observacoes_confidenciais: '',
      humor: '',
      comportamento: '',
      data_sessao_local: '',
    }
  }
  return {
    titulo_resumo: row.titulo_resumo || '',
    conteudo: row.conteudo || '',
    observacoes: row.observacoes || '',
    observacoes_confidenciais: row.observacoes_confidenciais || '',
    humor: row.humor || '',
    comportamento: row.comportamento || '',
    data_sessao_local: toDatetimeLocalValue(row.data_sessao),
  }
}

export default function EvolucaoForm({
  prontuarioId,
  evolucao,
  defaultValues = {},
  /** Incrementar para reaplicar defaultValues no modo criação */
  seed = 0,
  showTemplates = false,
  onSuccess,
  onCancel,
}) {
  const [loading, setLoading] = useState(false)
  const [copyLoading, setCopyLoading] = useState(false)
  const [error, setError] = useState('')
  const [templateId, setTemplateId] = useState('')
  const [origem, setOrigem] = useState(() => (defaultValues?.conteudo ? 'ultima' : 'branco'))
  const [modelos, setModelos] = useState([])
  const [modelosLoading, setModelosLoading] = useState(false)
  const [formData, setFormData] = useState(() => {
    if (evolucao) return mapRowToForm(evolucao)
    const base = mapRowToForm(null)
    const merged = { ...base, ...defaultValues }
    merged.data_sessao_local =
      defaultValues.data_sessao_local !== undefined
        ? defaultValues.data_sessao_local
        : toDatetimeLocalValue(defaultValues.data_sessao) || ''
    return merged
  })

  const defaultsKey = JSON.stringify(defaultValues)

  useEffect(() => {
    if (evolucao) {
      setFormData(mapRowToForm(evolucao))
      return
    }
    const base = mapRowToForm(null)
    const merged = { ...base, ...defaultValues }
    merged.data_sessao_local =
      defaultValues.data_sessao_local !== undefined
        ? defaultValues.data_sessao_local
        : toDatetimeLocalValue(defaultValues.data_sessao) || ''
    setFormData(merged)
    setOrigem(defaultValues?.conteudo ? 'ultima' : 'branco')
  }, [evolucao?.id, seed, defaultsKey])

  useEffect(() => {
    if (!showTemplates || evolucao) return
    let cancelled = false
    ;(async () => {
      try {
        setModelosLoading(true)
        const rows = await modeloEvolucaoService.list()
        if (!cancelled) setModelos(Array.isArray(rows) ? rows : [])
      } catch {
        if (!cancelled) setModelos([])
      } finally {
        if (!cancelled) setModelosLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [showTemplates, evolucao?.id])

  const applyTemplate = (id) => {
    setTemplateId(id)
    if (!id) return
    const t = modelos.find((x) => x.id === id)
    if (!t) return
    const v = t.valores_padrao || {}
    setFormData((prev) => ({
      ...prev,
      titulo_resumo: v.titulo_resumo ?? '',
      conteudo: v.conteudo ?? '',
      observacoes: v.observacoes ?? '',
      humor: v.humor ?? '',
      comportamento: v.comportamento ?? '',
      observacoes_confidenciais: prev.observacoes_confidenciais,
      data_sessao_local: prev.data_sessao_local,
    }))
  }

  const handleCopyPrevious = async () => {
    setError('')
    try {
      setCopyLoading(true)
      const ultima = await prontuarioService.getUltimaEvolucao(prontuarioId)
      if (!ultima) {
        setError('Não há evolução anterior sua neste prontuário.')
        return
      }
      setFormData(mapRowToForm(ultima))
      setTemplateId('')
    } catch (err) {
      setError(err.message || 'Erro ao buscar evolução anterior')
    } finally {
      setCopyLoading(false)
    }
  }

  const buildPayload = () => {
    const data_sessao = fromDatetimeLocalValue(formData.data_sessao_local)
    return {
      conteudo: formData.conteudo.trim(),
      titulo_resumo: formData.titulo_resumo.trim() || undefined,
      observacoes: formData.observacoes.trim() || undefined,
      observacoes_confidenciais: formData.observacoes_confidenciais.trim() || undefined,
      humor: formData.humor || undefined,
      comportamento: formData.comportamento || undefined,
      ...(data_sessao ? { data_sessao } : {}),
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const erroValidacao = primeiroErro(evolucaoSchema, formData)
    if (erroValidacao) {
      setError(erroValidacao)
      return
    }

    try {
      setLoading(true)
      const payload = buildPayload()

      if (evolucao) {
        await prontuarioService.updateEvolucao(prontuarioId, evolucao.id, payload)
      } else {
        await prontuarioService.createEvolucao(prontuarioId, payload)
      }

      onSuccess()
    } catch (err) {
      setError(err.message || 'Erro ao salvar evolução')
    } finally {
      setLoading(false)
    }
  }

  const isEdit = Boolean(evolucao)

  // "Começar a partir de" (NovaEvolucao.dc.html) — só usa a lógica que já existia:
  // em branco = limpa os campos; modelo = templates da clínica; última = copiar evolução anterior.
  const escolherOrigem = async (valor) => {
    setOrigem(valor)
    setError('')
    if (valor === 'branco') {
      setTemplateId('')
      setFormData((prev) => ({ ...mapRowToForm(null), data_sessao_local: prev.data_sessao_local }))
    } else if (valor === 'ultima') {
      await handleCopyPrevious()
    }
  }

  const ORIGENS = [
    { value: 'branco', titulo: 'Em branco', desc: 'Campos vazios para escrever do zero' },
    { value: 'modelo', titulo: 'Modelo da clínica', desc: 'Campos e textos-guia de um modelo' },
    { value: 'ultima', titulo: 'Copiar a última', desc: 'Parte da sua evolução anterior para editar' },
  ]

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      {error && (
        <div role="alert" className="rounded-xl border border-danger-200 bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
          {error}
        </div>
      )}

      {!isEdit && showTemplates && (
        <div className="flex flex-col gap-2.5">
          <span id="evo-origem-label" className="text-13 font-semibold text-secondary">
            Começar a partir de
          </span>
          <div role="radiogroup" aria-labelledby="evo-origem-label" className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {ORIGENS.map((o) => {
              const on = origem === o.value
              const busy = o.value === 'ultima' && copyLoading
              return (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => escolherOrigem(o.value)}
                  disabled={busy}
                  className={`flex min-h-[44px] flex-col items-start gap-1 rounded-xl px-3.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 ${
                    on ? 'border-2 border-primary bg-primary-tint' : 'border border-input bg-surface hover:bg-surface-2'
                  }`}
                >
                  <span className="text-sm font-bold text-foreground">{busy ? 'Copiando…' : o.titulo}</span>
                  <span className="text-13 text-muted-foreground">{o.desc}</span>
                </button>
              )
            })}
          </div>
          {origem === 'modelo' && (
            <Select
              label="Modelo"
              value={templateId}
              onChange={(e) => applyTemplate(e.target.value)}
              disabled={modelosLoading}
            >
              <option value="">{modelosLoading ? 'Carregando modelos…' : 'Selecione um modelo…'}</option>
              {modelos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </Select>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 border-t border-border-subtle pt-5 sm:grid-cols-3">
        <Input
          label="Data da sessão"
          type="datetime-local"
          value={formData.data_sessao_local}
          onChange={(e) => setFormData({ ...formData, data_sessao_local: e.target.value })}
        />
        <Select label="Humor" value={formData.humor} onChange={(e) => setFormData({ ...formData, humor: e.target.value })}>
          {HUMOR_OPTIONS.map((o) => (
            <option key={o.value || 'empty'} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
        <Select
          label="Comportamento"
          value={formData.comportamento}
          onChange={(e) => setFormData({ ...formData, comportamento: e.target.value })}
        >
          {COMPORTAMENTO_OPTIONS.map((o) => (
            <option key={o.value || 'empty'} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>

      <div className="flex flex-col gap-[18px] border-t border-border-subtle pt-5">
        <Input
          label="Título / resumo"
          value={formData.titulo_resumo}
          onChange={(e) => setFormData({ ...formData, titulo_resumo: e.target.value })}
          placeholder="Ex.: Retorno, avaliação, sessão X"
        />
        <Textarea
          label="Descrição da evolução"
          required
          rows={6}
          value={formData.conteudo}
          onChange={(e) => setFormData({ ...formData, conteudo: e.target.value })}
          placeholder="Evolução clínica, procedimentos, objetivos…"
          textareaClassName="min-h-[9rem]"
        />
        <Textarea
          label="Observações"
          rows={2}
          value={formData.observacoes}
          onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
          placeholder="Anotações gerais (não confidenciais)"
        />
        <Textarea
          label="Observações confidenciais"
          hint="Uso interno · não compartilhar com o paciente"
          rows={2}
          value={formData.observacoes_confidenciais}
          onChange={(e) => setFormData({ ...formData, observacoes_confidenciais: e.target.value })}
        />
      </div>

      <p className="rounded-xl bg-background px-3.5 py-2.5 text-13 leading-relaxed text-secondary">
        Depois de salvar, você pode <strong className="font-semibold text-foreground">finalizar</strong> a evolução
        para torná-la imutável.
      </p>

      <div className="-mx-5 -mb-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-border-subtle bg-surface-2 px-5 py-4 sm:-mx-6 sm:px-6">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" loading={loading}>
          {evolucao ? 'Atualizar evolução' : 'Registrar evolução'}
        </Button>
      </div>
    </form>
  )
}
