# Auditoria ClinNext — dezembro/2026

Auditoria somente leitura de backend (Flask + Supabase), frontend (Next.js) e design. Causa da parada já conhecida: projeto Supabase (free tier) pausado por inatividade > 7 dias — já reativado.

## 1. O que impede de rodar hoje

| # | Sev. | Onde | Problema | Correção |
|---|---|---|---|---|
| 1 | **Crítico** | `frontend-next/src/components/pacientes/PacienteForm.jsx:7`, `prontuarios/EvolucaoForm.jsx:7`, `prontuarios/ProntuarioForm.jsx:8` | Importam `@/lib/validation`, que **não existe** → `next build` quebra. Veio das mudanças não commitadas. | Criar `src/lib/validation.js` (zod já instalado) com `pacienteSchema`, `evolucaoSchema`, `prontuarioSchema`, `primeiroErro` — ou reverter os 3 arquivos. |
| 2 | Alto | `backend/Procfile:1` | `gunicorn app:app` falha (o pacote `app/` não expõe `app`). Só afeta deploy fora da Vercel. | `gunicorn "app:create_app()"` ou `gunicorn api.index:app`. |
| 3 | Alto | `frontend-next/next.config.mjs:3-15` | CSP `connect-src` é montado **no build** com `NEXT_PUBLIC_API_URL`/`NEXT_PUBLIC_SUPABASE_URL`. Sem elas na Vercel, o browser bloqueia o backend. | Conferir env vars na Vercel e redeployar. |
| 4 | Médio | `backend/config.py:50`, `auth_routes.py:98` | `ALLOW_PUBLIC_SIGNUP` agora é `False` por padrão → `/auth/signup` dá 403, mas o front ainda chama. | Decidir a política; remover signup do front se não houver cadastro público. |
| 5 | Médio | `backend/config.py:32` / `.env` | `CORS_ORIGINS` com placeholder `https://frontend.vercel.app`. | Colocar o domínio real. Não trocar `SECRET_KEY` (invalida tokens). |
| 6 | Médio | `../venv` | venv criado antes de mover a pasta → `pytest.exe`, `flask.exe` quebrados. | Usar `python -m pytest` ou recriar o venv. |

Verificado OK: os services/middleware deletados não são importados por ninguém (remoção segura); `create_app()` sobe (126 rotas); 40 testes passam; todos os endpoints chamados pelo front existem no backend; nenhum `.env` versionado.

## 2. Segurança (prioridade antes de abrir para usuários)

- **CRÍTICO — RPCs `SECURITY DEFINER` vazam prontuários entre clínicas** (`supabase/migrations/migration.sql:42-103`). `get_prontuarios` e `get_prontuario_by_id` ignoram RLS e confiam no `p_clinica_id` recebido. Se `anon`/`authenticated` tiverem EXECUTE, qualquer um com a anon key (pública) lê dados clínicos de qualquer clínica. Idem `log_event` (falsificar auditoria). SQL de correção:
  ```sql
  REVOKE EXECUTE ON FUNCTION public.get_prontuarios FROM public, anon, authenticated;
  REVOKE EXECUTE ON FUNCTION public.get_prontuario_by_id FROM public, anon, authenticated;
  REVOKE EXECUTE ON FUNCTION public.log_event FROM public, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public.get_prontuarios, public.get_prontuario_by_id, public.log_event TO service_role;
  ```
  (ajuste a assinatura com os tipos dos parâmetros se o Postgres pedir; depois rode o Security Advisor.)
- **Alto — reset de senha enumera usuários e revela o e-mail a partir do CPF** (`auth_service.py:30-80`). Sempre responder a mesma mensagem genérica.
- **Alto — laudos via URL pública do Storage** (`relatorio_service.py:41`). Bucket privado + `create_signed_url` curto.
- **Alto — rate limit em memória** (`extensions.py:6`): inútil em serverless/multi-worker. Usar Redis (Upstash).
- **Alto — JWT no `localStorage`** + CSP com `unsafe-inline`/`unsafe-eval`; proteção de rotas só no client. Migrar para cookie httpOnly e garantir papel/clínica em todo endpoint.
- **Médio** — IDs no body (`paciente_id`, `profissional_ids`, `agendamento_id`) não validados contra a clínica (`prontuario_routes`, `paciente_routes`, `frequencia_routes`, `relatorios_routes`); 127 `'error': str(e)` vazando detalhes do banco; `create_usuario`/`update_usuario` com mass assignment; retry em escritas pode duplicar registros; CPF/e-mail em logs; código de reset em texto puro por 24h; JWT sem revogação.
- **Frontend** — `AgendamentoForm.jsx:114` lê `user_info` (chave que não existe) → filtro "profissional vê só a si" nunca aplica.

## 3. Banco / infraestrutura

- **Schema não versionado**: ~8 RPCs usadas pelo backend, RLS e policies não estão nas migrations. Rodar `supabase db pull` e commitar um baseline.
- A migration solta `fix_usuarios_select_rls_service_role.sql` provavelmente não resolve nada (service_role já ignora RLS); a causa real foi corrigida no commit `1379381`.
- CI só roda em `main/develop` — o branch `dev` nunca passou pela CI.
- **Evitar nova pausa do Supabase**: plano Pro, ou cron (GitHub Actions a cada 3 dias) num endpoint que **consulte o banco** — o `/health` atual não consulta.

## 4. Qualidade e performance

- Páginas gigantes: `financeiro/pacotes/page.js` (1374 linhas, 44 `useState`), `mensalidades` (1058), `dashboard` (953), `agenda` (861).
- Sem React Query/SWR: fetches duplicados, cascatas de `await` (`AgendamentoForm`), sem cache.
- Código/dependências mortos: `utils/cache.js`, `@supabase/supabase-js` (0 imports), `react-hook-form` (0), `signUp` no `AuthContext`, pastas vazias.
- 10 modais reimplementados à mão, sem `role="dialog"` nem focus trap; 40 usos de texto 10–11px; `confirm()` nativo.
- JS + ilhas de TS com `ignoreBuildErrors: true`; `pydantic` não declarado no `requirements.txt`; Pydantic V1 depreciado.
- Backend: lógica de vínculo profissional↔paciente copiada 5x em `prontuario_routes.py`; cache de usuário sem limite.

## 5. Design

- Visual atual: gradientes, glassmorphism, verde fora de paleta (78 usos de `green`, 47 hex soltos), sem dark mode, sem tokens.
- **Novo design aprovado (Direção A · Sereno)** no Claude Design: https://claude.ai/artifact/VyuQ5aYGWksgqjxFMkJpzW — Login, Dashboard, Agenda semanal, Pacientes, Ficha do paciente, Nova evolução, Mensalidades.
- Material para implementar: `docs/redesign/` (DESIGN_SYSTEM.md, `tailwind.tokens.cjs`, `globals.tokens.css`, PLANO_MIGRACAO.md). Base: Plus Jakarta Sans, teal `#0E6157`, shadcn/ui + Radix + lucide-react.

## 6. Plano para reativar e melhorar (ordem)

1. **Corrigir o build**: criar `src/lib/validation.js` (ou reverter os 3 forms). `npm ci`. `npm run build`.
2. **Rodar o SQL do item 2** (RPCs) no SQL Editor do Supabase; rodar o Security Advisor.
3. **Env vars na Vercel** (front e back): `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `CORS_ORIGINS` real, `ALLOW_PUBLIC_SIGNUP`. Redeploy.
4. Testar o fluxo: login → dashboard → paciente → prontuário → evolução → agendamento.
5. Commitar o trabalho pendente (remoções são seguras) e incluir `dev` na CI.
6. Keep-alive do Supabase ou plano Pro.
7. Segurança restante: reset genérico, bucket privado, rate limit Redis, validação de IDs por clínica, erros genéricos, token em cookie.
8. `supabase db pull` → baseline de migrations.
9. Redesign seguindo `docs/redesign/PLANO_MIGRACAO.md`, junto com TanStack Query e quebra das páginas gigantes.
