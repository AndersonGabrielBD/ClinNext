# Plano de migração para o Design System v2

**Objetivo:** aplicar o novo visual (`DESIGN_SYSTEM.md`, `mockup.html`) ao `frontend-next/` **sem big-bang**: cada etapa pode ir para produção sozinha, e telas antigas continuam funcionando enquanto as novas são migradas.

**Retrato atual (08/12/2026):** Next 14 App Router + Tailwind 3.4, cerca de 15 mil linhas em `src/`. Componentes comuns próprios em `src/components/common` (`Button.tsx`, `Modal.jsx`, `Toast.jsx`, `Sidebar.jsx`, `Header.jsx`, `ResponsiveTable.jsx`, `EmptyState.jsx`). Uso de classes legadas: `bg-white` em 32 arquivos, `rounded-2xl` em 18, `<Modal` em 8, `showToast` em 12, `stat-card` em 7, `input-field` em 8, `STATUS_COLORS` em 3.

> Estimativas para 1 dev front-end que já conhece o código. "d" = dia útil.

---

## Etapa 0: Fundação (tokens, fonte, tema) · ~1 d

Nada muda visualmente de forma brusca: a ponte `legacy` em `tailwind.tokens.cjs` remapeia `primary-*` e `neutral-*` para os novos tokens.

1. **`tailwind.config.cjs`**
   ```js
   const { tokens } = require('./design/tailwind.tokens.cjs') // copie docs/redesign/tailwind.tokens.cjs para frontend-next/design/
   module.exports = {
     darkMode: ['class', '[data-theme="dark"]'],
     content: [/* inalterado */],
     theme: { extend: { ...tokens } },
     plugins: [require('tailwindcss-animate')],
   }
   ```
   Remova os blocos atuais de `colors`, `fontFamily`, `borderRadius`, `boxShadow`, `animation` e `keyframes` (passam a vir de `tokens`). Atenção: `frontend-next/package.json` tem `"type": "module"`, então mantenha a extensão `.cjs` do arquivo de tokens.
2. **`src/app/globals.css`**: cole o conteúdo de `globals.tokens.css` logo após os `@import` do Tailwind e remova:
   - o `:root` antigo (`--primary-*`, `--radius-*`, `--shadow-*`);
   - o `background: linear-gradient(...)` e o `color: #212529` do `body`;
   - `*:focus-visible` com `#2D6A4F` fixo (os tokens já definem o foco);
   - a scrollbar com hex fixo (trocar por `hsl(var(--border-strong))`).
   Mantenha temporariamente `.card`, `.stat-card`, `.input-field`, `.select-field`, `.page-*`, reescritos com tokens (`bg-surface`, `border-border`...) para que as telas antigas já ganhem o tema.
3. **`src/app/layout.js`**
   ```js
   import { Plus_Jakarta_Sans } from 'next/font/google'
   const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400','500','600','700','800'], variable: '--font-sans', display: 'swap' })
   // <html lang="pt-BR" className={jakarta.variable} suppressHydrationWarning>
   //   <body className="bg-background text-foreground font-sans antialiased">
   //     <ThemeProvider attribute="data-theme" defaultTheme="system" enableSystem>
   ```
   Para isso funcionar, remova `--font-sans` do `:root` em `globals.tokens.css` (o `next/font` injeta a variável) ou deixe o valor do `:root` só como fallback.
4. **Dependências:** `npm i next-themes sonner class-variance-authority clsx tailwind-merge tailwindcss-animate` e atualize `lucide-react` (0.298 → versão atual, que tem os ícones usados no mockup, como `folder-heart` e `file-pen-line`).
5. Crie `src/lib/utils.js` com `cn()` (clsx + tailwind-merge).
6. **Não exponha o toggle de tema ainda.** Até a Etapa 5, `defaultTheme="light"` e `enableSystem={false}`: com 32 arquivos usando `bg-white`, o modo escuro ficaria inconsistente.

**Pronto quando:** build passa, telas atuais renderizam com fonte nova e fundo sólido, sem regressão de layout.

---

## Etapa 1: Primitives (`src/components/ui/`) · ~2–3 d

Gere com shadcn/ui (Radix). A CLI atual assume Tailwind v4; use o modo compatível com v3 da documentação ou gere e ajuste os componentes (as classes são as mesmas; os nomes de token já coincidem: `primary`, `border`, `ring`, `muted`, `accent`). Ordem, da mais reutilizada para a menos:

| # | Componente | Substitui / usado em |
|---|---|---|
| 1 | `button` (variants: default, secondary, outline, ghost, destructive, link; sizes sm/md/lg/icon) | `common/Button.tsx` (manter a mesma API `variant`/`size`/`loading`/`icon` num wrapper para não tocar nas chamadas) |
| 2 | `input`, `textarea`, `label`, `select`, `checkbox`, `radio-group`, `switch` | `.input-field`, `.select-field`, `PasswordInput.jsx` |
| 3 | `form` (react-hook-form + zod, já instalados) | `PacienteForm`, `AgendamentoForm`, `ProntuarioForm`, `EvolucaoForm` |
| 4 | `dialog`, `alert-dialog`, `sheet` (mobile) | `common/Modal.jsx` (manter `Modal` como wrapper de `Dialog` com as mesmas props) |
| 5 | `sonner` (`<Toaster />` no layout) | `common/Toast.jsx`; adaptar `showToast(msg, type)` para `toast[type](msg)` e manter a assinatura |
| 6 | `badge` + `StatusBadge` (domínio) | `STATUS_COLORS`/`STATUS_SIDEBAR`/`STATUS_LABELS` em `agenda/AgendamentoCard.jsx` passam a ler de `lib/status.js` com as classes `bg-status-*-soft text-status-*` |
| 7 | `card`, `table`, `tabs`, `dropdown-menu`, `tooltip`, `skeleton`, `avatar`, `separator`, `progress` | Cards, tabelas e menus "⋯" |
| 8 | `command` (cmdk) | Busca global Ctrl K (Etapa 2) |

Componentes de domínio a criar em seguida (`src/components/app/`): `PageHeader`, `KpiCard`, `EmptyState` (refazer o atual), `DataTable` (tabela que vira cards abaixo de `md`, substituindo `ResponsiveTable`), `SegmentedControl`, `PatientAvatar`.

**Pronto quando:** Storybook (opcional) ou uma rota interna `/dev/ui` mostra todos os componentes nos dois temas.

---

## Etapa 2: Shell (layout do dashboard) · ~1,5 d

Arquivos: `src/app/(dashboard)/layout.js`, `common/Sidebar.jsx`, `common/Header.jsx`.

- **Layout:** remover o gradiente do `<main>` (`bg-gradient-to-br from-primary-50/30 ...`), usar `bg-background`; conteúdo em `mx-auto max-w-[1320px] px-4 py-6 md:px-6 lg:px-8 lg:py-8`. Manter a lógica existente de travar o scroll no mobile, que já resolve o bug do Safari.
- **Sidebar:** 248px, `bg-sidebar border-r`, itens agrupados (Geral · Clínico · Financeiro · Administração), item ativo com `aria-current`, contadores, rodapé com usuário. Mantém `menuItems` + `module` para o controle de permissão por papel.
- **Topbar:** 56px sticky com blur, trilha, busca (cmdk), notificações e menu do usuário. Sem botão de tema por enquanto.

**Pronto quando:** todas as rotas abrem no shell novo; navegação por teclado e o menu mobile (ESC, overlay) funcionam.

---

## Etapa 3: Telas, em ordem de impacto · ~8–11 d

| Ordem | Tela | Por que nessa ordem | Esforço |
|---|---|---|---|
| 3.1 | **Login** `(auth)/login`, `forgot-password`, `ResetPassword.tsx` | Primeira impressão, isolada, baixo risco | 0,5 d |
| 3.2 | **Dashboard** `(dashboard)/dashboard` | Tela mais vista; usa o endpoint combinado já existente (commit `12e334a`). `KpiCard`, agenda do dia, gráfico (pode continuar com `recharts`, já instalado, aplicando `chart-1` e as regras de cor) | 1,5 d |
| 3.3 | **Agenda** `agenda`, `CalendarView.jsx`, `AgendamentoCard.jsx`, `AgendamentoForm.jsx` | Uso intenso diário; nova grade semanal, linha do "agora", lista por dia no mobile, `StatusBadge` | 2–3 d |
| 3.4 | **Pacientes** lista + `PacienteForm` | `DataTable` + filtros; valida o padrão de formulário com `Form` | 1,5 d |
| 3.5 | **Paciente/Prontuário + Evoluções** `pacientes/[id]`, `prontuarios/[id]`, `EvolucaoForm`, `ProntuarioForm` | Maior ganho de UX (timeline, "Ver mais" inline, diálogo "Como começar", vínculo com `agendamento_id`). Combina com os itens P0 de `docs/ANALISE_EVOLUCOES_UI_UX.md` | 2–3 d |
| 3.6 | **Financeiro** `financeiro`, `mensalidades`, `pacotes` | KPIs + tabela com status de pagamento | 1,5 d |
| 3.7 | Frequência, Relatórios (`RelatoriosList`), Salas, Tipos de atendimento, Configurações, Modelos de evolução, Suporte, Legal/LGPD | Telas de menor tráfego; basicamente `PageHeader` + `DataTable` + `Form` | 2 d |

Em cada tela: trocar `bg-white` → `bg-surface`, `text-neutral-900` → `text-foreground`, `text-neutral-500/600` → `text-muted-foreground`/`text-subtle`, `border-neutral-100/200` → `border-border`, `rounded-2xl` em cards → `rounded-lg`, remover `shadow-card-hover`/`hover:-translate-y`. Um *codemod* com `sed`/`jscodeshift` resolve uns 70% disso; revise o resto à mão.

---

## Etapa 4: Dark mode · ~1–1,5 d

1. Garantir que não sobrou cor fixa: `grep -rE "bg-white|text-black|#[0-9a-fA-F]{3,6}|(bg|text|border)-(gray|slate|yellow|blue|green|red|orange|purple)-[0-9]" src/`.
2. Revisar PDFs: `backend/app/services/pdf_theme.py` define o tema dos relatórios separadamente; alinhe a cor primária (`#126E6B`) e a fonte se quiser consistência. Os PDFs continuam sempre claros.
3. Ativar `enableSystem` + `defaultTheme="system"` no `ThemeProvider` e expor o toggle na topbar e em Configurações.
4. Passada visual de cada tela nos dois temas (Playwright, já instalado: screenshots em 375 / 768 / 1440 × claro/escuro).

---

## Etapa 5: Limpeza · ~0,5–1 d

- Remover a ponte `legacy` de `tailwind.tokens.cjs` (escalas `primary-50..900` e `neutral-50..900`) e corrigir o que quebrar no build.
- Remover de `globals.css`: `.glass-card`, `.stat-card`, `.card`, `.input-field`, `.select-field`, `.skeleton` antigo, `animate-shake` (se não for usado).
- Apagar `common/Modal.jsx`, `common/Toast.jsx`, `ResponsiveTable.jsx` depois que nenhuma tela os importar.
- Atualizar `ARQUITETURA_TECNICA.md` com a seção de design system.

---

## Resumo de esforço

| Etapa | Esforço |
|---|---|
| 0. Fundação | 1 d |
| 1. Primitives | 2–3 d |
| 2. Shell | 1,5 d |
| 3. Telas | 8–11 d |
| 4. Dark mode | 1–1,5 d |
| 5. Limpeza | 0,5–1 d |
| **Total** | **~14–19 dias úteis** (3 a 4 semanas) |

## Riscos e cuidados

- **Trabalho em andamento:** há alterações não commitadas em `PacienteForm.jsx`, `EvolucaoForm.jsx`, `ProntuarioForm.jsx`, `RelatoriosList.jsx`, `AuthContext.jsx` e `api.js`. Faça a migração em branch própria (`feat/design-system-v2`) a partir de `dev` **depois** de commitar esse trabalho, para evitar conflitos.
- **Uma tela por PR**, com screenshots antes/depois; a Etapa 0 deve ser um PR pequeno e isolado.
- **Comportamento não muda:** a migração é visual. Mudanças de fluxo (diálogo "Como começar", vínculo agenda → evolução, autosave) devem entrar em PRs separados, ligados ao backlog de `ANALISE_EVOLUCOES_UI_UX.md`.
- **Tailwind v4:** não migre o Tailwind junto com o redesign. Os tokens em CSS variables tornam essa migração futura trivial.
