# ClinNext — Design System v2

**Data:** 08/12/2026
**Arquivos irmãos:** `globals.tokens.css` (variáveis), `tailwind.tokens.cjs` (`theme.extend`), `mockup.html` (referência visual navegável), `PLANO_MIGRACAO.md`.

> Abra `mockup.html` direto no navegador. Ele navega por hash: `#login`, `#dashboard`, `#agenda`, `#pacientes`, `#paciente`. O botão de lua/sol no topo alterna o tema.

---

## 1. Diagnóstico do visual atual

| O que existe hoje | Problema |
|---|---|
| Cores fixas em hex no `tailwind.config.cjs` (`primary-500 #2D6A4F`, `neutral` estilo Bootstrap) e repetidas em `globals.css` | Sem dark mode possível, sem fonte única de verdade; o verde-musgo `#2D6A4F` sobre neutros frios fica "sistema de 2015". |
| Fundo do `body` e do `<main>` com gradiente verde→cinza→azul | Ruído visual atrás de tabelas densas; prejudica contraste percebido e dá cara de template. |
| `glass-card` (blur + branco 80%), `rounded-2xl/3xl`, sombras em quase todo card, `hover:translateY` | Estilo "dribbble" que compete com o conteúdo clínico; cards demais "flutuando". |
| Status de agendamento com amarelo/azul/roxo/verde/vermelho/laranja padrão do Tailwind (`bg-yellow-100` etc.) | Paleta arco-íris sem relação com a marca; "Agendada" em amarelo lê como alerta. |
| `Inter` via `next/font`, tamanhos ad hoc (`text-[10px]`, `text-xl md:text-2xl`) | Sem escala tipográfica; badges com 10px uppercase ficam ilegíveis. |
| Componentes próprios (`Modal`, `Toast`, `Button`) sem primitives de acessibilidade | Foco, trap de foco, ESC e `aria-*` são reimplementados (e às vezes esquecidos) em cada lugar. |
| Sidebar com 12 itens em lista plana | Navegação sem agrupamento; difícil de escanear. |

**Resumo:** a base funciona, mas o visual é genérico, não escala para o modo escuro e não tem um sistema de tokens. O redesign troca decoração por **hierarquia**: bordas finas, superfícies quentes, uma cor de marca usada com intenção e tipografia densa.

---

## 2. Princípios

1. **Clínico, não hospitalar.** Teal profundo e neutros quentes (família *stone*): transmite cuidado sem a frieza do azul-hospital nem o "verde de farmácia".
2. **Confiável.** Nada pisca nem flutua. Estados de registro (rascunho, finalizada/imutável, confidencial) sempre têm **ícone + rótulo**, nunca só cor.
3. **Calmo.** Uma cor de ação por tela (primária). Cores de status aparecem só onde há status. Sombras mínimas; a hierarquia vem de bordas de 1px e contraste de superfície.
4. **Denso, mas legível.** Corpo de UI com 13–14px, números com `tabular-nums`, linhas de tabela de 44–52px. Texto clínico longo (evoluções) sobe para 15px com `leading-relaxed`.
5. **Rápido entre uma consulta e outra.** Ação principal sempre visível (Nova evolução, Agendar), atalhos (Ctrl K), e "da agenda para a evolução" em um clique.
6. **Acessível por padrão.** Contraste AA, foco visível em tudo, alvos ≥ 36px (≥ 40px em mobile), `prefers-reduced-motion` respeitado.

---

## 3. Cor

Todas as cores são CSS variables em formato `H S% L%` (padrão shadcn), consumidas pelo Tailwind como `hsl(var(--x) / <alpha-value>)`. Assim `bg-primary/10` funciona e o tema escuro é só outro bloco de variáveis.

### 3.1 Neutros e superfícies

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--background` | `40 20% 98%` (#FAF9F7) | `30 8% 6%` | Fundo do app (sólido, sem gradiente) |
| `--surface` | `0 0% 100%` | `30 6% 9%` | Cards, tabelas, modais |
| `--surface-2` | `40 14% 96%` | `30 5% 12%` | Header de tabela, hover de linha, rodapé de modal |
| `--surface-3` | `36 12% 92%` | `30 5% 16%` | Trilhas de progresso, segmented control, chips neutros |
| `--sidebar` | `40 18% 96.5%` | `30 7% 7.5%` | Sidebar (levemente diferente do fundo) |
| `--foreground` | `24 10% 10%` | `40 15% 93%` | Texto principal |
| `--muted-foreground` | `25 6% 36%` | `35 7% 68%` | Texto secundário (≈ 6:1) |
| `--subtle-foreground` | `25 5% 44%` | `35 5% 58%` | Metadados, placeholders (≥ 4.5:1) |
| `--border` / `--border-strong` / `--input` | `32 12% 88%` / `30 9% 78%` / `32 12% 84%` | `30 5% 18%` / `26%` / `22%` | Divisórias, bordas de campos |

### 3.2 Marca

| Token | Claro | Escuro | Notas |
|---|---|---|---|
| `--primary` | `178 72% 25%` (#126E6B) | `174 58% 46%` | Teal clínico. Branco sobre ele ≈ 6:1. No escuro o texto sobre primário é teal quase preto (`--primary-foreground: 178 80% 8%`). |
| `--primary-hover` | `178 74% 21%` | `174 60% 54%` | |
| `--primary-soft` / `-soft-foreground` | `172 40% 94%` / `178 75% 20%` | `176 45% 13%` / `172 55% 70%` | Seleção, chips de vínculo, avatar do paciente |
| `--accent` (índigo suave) | `232 50% 52%` | `230 75% 72%` | Só para **rascunho**, avatar do usuário logado e a 2ª série de gráficos. Nunca para botão. |
| `--ring` | `178 72% 30%` | `174 60% 52%` | Foco: `outline 2px` + offset 2px |

### 3.3 Estados semânticos

| Estado | Texto (claro) | Fundo (claro) | Uso |
|---|---|---|---|
| `success` | `152 62% 28%` | `145 45% 93%` | Em dia, presença, ganho em KPI |
| `warning` | `30 92% 31%` | `42 90% 92%` | Vencendo, alergia, nota confidencial |
| `danger` | `0 68% 44%` | `0 85% 96%` | Vencida, erro de formulário, ação destrutiva |
| `info` | `214 72% 40%` | `214 90% 95%` | A vencer, dicas, documentos |

Regra: o **texto** de estado é a cor forte, o **fundo** é a versão `-soft`. Toda combinação passa AA (≥ 4.8:1). No escuro inverte-se: texto claro e saturado sobre fundo escuro com leve matiz.

### 3.4 Status de agendamento

Substitui o arco-íris do Tailwind. Cada status tem cor de texto/borda e fundo `-soft`, e um **marcador de forma** além da cor:

| Status (`agendamentos.status`) | Rótulo | Cor | Marcador |
|---|---|---|---|
| `agendada` | Agendada | ardósia (neutro frio) | ○ anel vazio |
| `confirmada` | Confirmada | teal (marca) | ● ponto |
| `em_atendimento` | Em atendimento | violeta | ● ponto pulsando (desligado com reduced-motion) |
| `concluida` | Concluída | verde | ● ponto |
| `faltou` | Faltou | terracota | ● ponto |
| `cancelada` | Cancelada | cinza quente | ● ponto + texto riscado no evento |

"Agendada" deixa de ser amarelo (que lia como alerta) e passa a ser neutro: é o estado padrão, não um problema.

### 3.5 Gráficos

Ordem categórica fixa: `chart-1` teal → `chart-2` índigo → `chart-3` âmbar → `chart-4` rosa → `chart-5` cinza-azulado. Uma série só usa `chart-1` e dispensa legenda (o título nomeia a série). Valores parciais (mês corrente) usam a mesma cor com 45% de opacidade e uma nota de rodapé. Cores de status **nunca** viram série de gráfico.

---

## 4. Tipografia

**Fonte: [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans)** (400/500/600/700/800), via `next/font/google`.

Por quê: tem a precisão geométrica de Inter/Geist, mas terminais mais abertos e um tom mais humano, que combina com saúde; diferencia o produto da "cara Vercel/Linear" de Inter e Geist; tem `tabular-nums`, acentuação completa para PT-BR e boa legibilidade a 13px. Alternativa: **Geist** se o time preferir um tom mais técnico.

| Token | Tamanho / altura de linha | Uso |
|---|---|---|
| `text-2xs` | 11 / 16 | Overlines (uppercase + tracking 0.08em), contadores, badges |
| `text-xs` | 12 / 18 | Metadados, legendas, helper text |
| `text-sm` | 13 / 20 | Tabelas, inputs, itens de menu |
| `text-base` | 14 / 22 | Corpo de UI (padrão do `body`) |
| `text-md` | 15 / 24 | Texto clínico longo (evoluções, anamnese) |
| `text-lg` | 17 / 26 | Títulos de card/seção |
| `text-xl` / `text-2xl` | 20 / 28, 24 / 32 | Título de página (mobile / desktop) |
| `text-3xl` | 30 / 36 | Número de KPI |
| `text-4xl` | 36 / 40 | Login / marketing |

Pesos: 400 corpo, 500 labels e navegação, 600 títulos e botões, 700 título de página e KPI. Tracking negativo leve a partir de `text-lg`. Números (horas, valores, contagens) sempre com `.tabular`.

---

## 5. Espaçamento, raios, sombras

- **Espaçamento:** escala padrão do Tailwind (base 4px). Ritmo recomendado: `gap-1.5/2` dentro de controles, `gap-3/4` entre cards, `px-4 py-3` em cabeçalhos de card, `p-4`/`p-5` em corpo de card, `py-6 lg:py-8` na página. Gutter da página `px-4 md:px-6 lg:px-8`, largura máxima 1320px.
- **Alturas de controle:** `h-9` (36px) padrão desktop; `h-10` em formulários de login e mobile; `h-7`/`h-8` para ações dentro de linha.
- **Raios:** `xs 4` (chips), `sm 6` (eventos da agenda), `md 8` (botões, inputs), `lg 12` (cards), `xl 16` (modais, painéis). Pills (`rounded-full`) só para badges de status e avatares.
- **Sombras:** `xs` em cards e botões secundários; `md` em popovers/tooltips; `lg` em modais e toasts. Nada de sombra colorida nem `hover:translateY`.

---

## 6. Componentes-chave

**Biblioteca recomendada: [shadcn/ui](https://ui.shadcn.com) (Radix UI + Tailwind) + `lucide-react` + `sonner` (toasts) + `cmdk` (busca Ctrl K).**

Justificativa:
- **Encaixa no stack atual sem troca de paradigma:** Next 14 App Router + Tailwind 3.4 + React 18. O projeto já usa `lucide-react`, `react-hook-form` e `zod`, que são exatamente as dependências que o `Form` do shadcn usa.
- **O código fica no repositório** (`src/components/ui/*`): não é uma dependência fechada. Os componentes já leem os mesmos tokens (`--primary`, `--border`, `--ring`...) definidos aqui, então o tema é aplicado sem "brigar" com a lib.
- **Radix resolve a acessibilidade difícil** que hoje é feita à mão em `Modal.jsx`/`Toast.jsx`: trap de foco, ESC, `aria-modal`, navegação por teclado em menus, selects e tabs.
- **Adoção incremental:** cada componente é adicionado sob demanda (`npx shadcn@latest add dialog`), convivendo com os componentes atuais.
- Alternativas avaliadas: MUI/Chakra/Mantine (CSS-in-JS próprio, conflito com Tailwind e bundle maior); Headless UI (menos componentes, sem `Form`/`Command`).

> Observação: a CLI recente do shadcn gera por padrão para Tailwind v4. Como o projeto está em Tailwind 3.4, use a documentação/registry compatível com v3 ou ajuste os componentes gerados (as classes são as mesmas; muda só o `globals.css`). Ver `PLANO_MIGRACAO.md`.

### 6.1 Sidebar
- 248px, fundo `--sidebar`, borda direita de 1px. Topo: logo + nome da clínica + plano (vira seletor de clínica no futuro multi-tenant).
- Itens **agrupados** com overline: *(sem título)* Início, Agenda, Pacientes, Prontuários · **Clínico** Frequência, Modelos de evolução, Relatórios · **Financeiro** Mensalidades, Pacotes · **Administração** Salas e serviços, Usuários, LGPD, Configurações.
- Item: `h-8`, ícone 16px, `text-sm font-medium`. Ativo = superfície branca + borda 1px + ícone em primária (`aria-current="page"`). Contadores à direita (Agenda: sessões do dia; Mensalidades: vencidas em `warning`).
- Rodapé: avatar + nome + papel + botão Sair.
- Mobile (< 1024px): off-canvas com overlay `overlay/50` + blur leve, fecha com ESC, clique fora ou navegação; trava o scroll do body.

### 6.2 Topbar
- 56px, `sticky`, fundo `background/70` com `backdrop-blur`, borda inferior.
- Trilha (clínica › página), busca global com hint `Ctrl K` (cmdk), alternância de tema, notificações com ponto `danger`.

### 6.3 Cards de KPI
- Label `text-sm muted` + ícone 16px `subtle` à direita; número `text-3xl bold tabular` (unidades `R$`, `%`, `mil` menores e em `muted`); linha de contexto com **chip de variação** (`success-soft` ↑ / `danger-soft` ↓) + comparação em texto.
- Quando há composição (ex.: atendimentos do dia), usar barra empilhada fina (6px) com 2px de respiro entre segmentos e legenda textual abaixo.
- KPI acionável (ex.: "5 mensalidades vencidas") vira link para a lista filtrada.

### 6.4 Tabelas
- Container `rounded-lg border bg-surface shadow-xs`; header `bg-surface-2/70 text-xs font-semibold muted`; linhas `py-2.5` com `divide-y` e hover `surface-2`.
- Primeira coluna = entidade (avatar + nome + metadado). Números e datas `tabular`. Ações de linha em menu "⋯" que aparece mais forte no hover (sempre focável).
- Colunas secundárias somem por breakpoint (`hidden lg:table-cell`); **abaixo de `md` a tabela vira lista de cards** (substitui o `ResponsiveTable` atual).
- Rodapé com contagem e paginação.

### 6.5 Formulários
- Label acima (`text-sm font-medium`), campo `h-9/h-10 rounded-md border-input bg-surface`, foco = `border-primary` + `ring 3px ring/25`. Helper `text-xs subtle`; erro `text-xs danger` + `aria-invalid` + borda `danger`.
- Agrupar em seções com título (`text-lg`) e descrição; em telas largas, grid de 2 colunas.
- Escolhas mutuamente exclusivas com impacto (ex.: "Como começar a evolução") usam **radio cards**.
- Texto clínico longo: `textarea` com `text-md leading-relaxed`, autosize, contador e indicador de rascunho salvo.

### 6.6 Badges de status
- Pill `text-2xs font-semibold`, `px-2 py-0.5`, marcador de 6px à esquerda (ver 3.4). Sem uppercase.
- Badges de registro: **Rascunho** (índigo, ícone lápis) · **Finalizada** (neutro, ícone cadeado) · **Nota confidencial** (warning, ícone olho riscado) · **Vinculada ao agendamento** (primary-soft, ícone link).

### 6.7 Modal / Dialog
- Radix `Dialog`. `max-w-lg`, `rounded-xl`, `shadow-lg`, overlay `overlay/50` + blur 2px.
- Estrutura: header (título + descrição + fechar) · corpo · footer `bg-surface-2/60` com ações à direita (secundária, primária).
- Mobile: vira **bottom sheet** (`items-end`, `rounded-t-xl`). Formulários longos (evolução) usam tela cheia em `< sm`.
- Para confirmação destrutiva ou irreversível ("Finalizar evolução"): `AlertDialog` com texto explicando a consequência.

### 6.8 Toasts
- `sonner`, canto inferior direito (inferior centralizado no mobile), `shadow-lg`, ícone em círculo `success-soft`/`danger-soft`/`info-soft`, texto em `foreground`, botão de fechar, 4–5s. `aria-live="polite"`. Erros persistem até serem fechados.

### 6.9 Empty states
- Container `border-dashed rounded-lg bg-surface`, ícone 20–24px em quadrado `primary-soft` (ou `surface-3` para "sem resultados"), título curto `font-semibold`, uma frase de contexto, **uma** ação.
- Diferenciar *vazio inicial* ("Nenhum documento anexado" + Adicionar) de *sem resultados* ("Nada encontrado" + sugestão de limpar filtros).

### 6.10 Outros
- **Segmented control** (`Ativos | Inativos | Todos`, `Dia | Semana | Mês`): trilho `surface-3`, item ativo `surface` + `shadow-xs`, `aria-pressed`.
- **Tabs**: sublinhado de 2px em primária, `role="tablist"`.
- **Avatar**: iniciais sobre tom suave derivado do nome (determinístico); paciente usa tons variados, usuário logado usa `accent-soft`.
- **Skeleton**: `surface-3` com shimmer suave (desligado com reduced-motion).

---

## 7. Padrões de layout por tela

### Dashboard (Início)
1. Saudação + data à esquerda; ações (Ver agenda, **Nova evolução**) à direita.
2. Linha de 4 KPIs (2×2 no mobile): Atendimentos hoje (barra por status), Taxa de presença, Receita do mês, A receber (com alerta de vencidas).
3. Grid `1fr + 360px`: **Agenda de hoje** (lista com hora, avatar, paciente, tipo · profissional · sala, badge e ação contextual: *Evolução* se concluída, *Lembrar* se futura; sessão em atendimento destacada) e, à direita, **Receita recebida** (barras de 6 meses com tooltip) + **Pendências** (rascunhos, vencidas, pacotes terminando).
4. **Pacientes recentes** em faixa horizontal.

### Agenda
- Toolbar: navegação (‹ Hoje ›), período, segmented `Dia/Semana/Mês`, filtro de profissional, **Agendar**.
- Legenda de status logo abaixo.
- **Semana (≥ md):** colunas Seg–Sáb, 07h–20h, 48px/hora, linhas por hora; dia atual com coluna levemente tingida e número em círculo primário; **linha do "agora"** em `danger`. Eventos: fundo `-soft` do status + borda esquerda 3px, nome + hora · profissional; sobreposição divide a coluna. Clique abre o painel do agendamento (com "Registrar evolução").
- **Mobile:** seletor de dia (chips) + lista do dia com borda esquerda na cor do status. Sem rolagem horizontal.

### Pacientes (lista)
- Header com contagem (ativos/inativos), Exportar, **Novo paciente**.
- Filtros numa linha: busca (nome, responsável, telefone), segmented de situação, filtros adicionais em "chips tracejados" (+ Profissional).
- Tabela: Paciente (avatar, nome, idade) · Responsável (nome + telefone) · Profissional · Próxima sessão (destaque se hoje) · Pacote (barra + n/total; `warning` quando faltam ≤ 2) · Financeiro (ícone + rótulo) · ⋯.
- Mobile: cards com nome, idade, profissional, próxima sessão e situação financeira.

### Paciente (detalhe) + Prontuário/Evoluções
- **Cabeçalho do paciente** num card: avatar, nome, status, idade · nº do prontuário · desde; tags (hipótese, convênio/particular, **alergias em warning**); ações PDF, Agendar, **Nova evolução**. Faixa inferior com 4 fatos (Responsável, Contato, Profissional, Próxima sessão).
- **Tabs:** Evoluções · Agendamentos · Financeiro · Documentos.
- **Coluna principal: timeline de evoluções** (mais recente primeiro), com eixo vertical e marcador numerado por sessão (sólido = finalizada; tracejado índigo = rascunho). Eventos não clínicos entram na mesma linha do tempo como itens compactos (falta registrada, relatório gerado). Cada evolução: data · sessão · autor, badge de estado, título, chips de humor/comportamento/vínculo com agendamento/nota confidencial (só indicador, nunca o conteúdo), texto com *clamp* de 3 linhas e **Ver mais** inline (leitura sem abrir modal), e ações (Editar/Finalizar) apenas em rascunho. Finalizadas mostram "Imutável desde a finalização".
- Busca e filtro "Só finalizadas" acima da timeline.
- **Coluna lateral (320px):** Resumo clínico (queixa, hipótese, objetivo atual), Pacote atual (progresso), Frequência 90 dias (mini-grade de presenças/faltas), aviso LGPD (consentimento e auditoria de acesso).
- **Nova evolução:** antes do editor, um dialog com radio cards *Começar em branco* / *Só metadados da última* / *Usar a última como rascunho* (resolve o risco de duplicação apontado em `docs/ANALISE_EVOLUCOES_UI_UX.md`, §4.2 e P0-1). Vindo da agenda, a evolução já nasce vinculada ao `agendamento_id`.

### Financeiro (Mensalidades e Pacotes)
- Mesmo cabeçalho de página. Faixa de 3–4 KPIs: Recebido no mês, A receber, Vencido (danger), Ticket médio.
- Filtros: período (mês), status (Pago, A vencer, Vencido), forma de pagamento, profissional.
- Tabela: Paciente · Referência (mês ou pacote) · Vencimento · Valor (alinhado à direita, `tabular`) · Status (ícone + rótulo: success/info/danger) · Ações (Registrar pagamento, Enviar lembrete, Recibo PDF).
- Pacotes: cards ou tabela com barra de uso (n/total), validade e alerta quando terminando/expirando.
- Seleção múltipla com barra de ações em lote (enviar lembretes, exportar).

### Login
- Split 50/50 no desktop: painel de marca (teal escuro com gradientes radiais e textura de pontos, proposta de valor e 3 benefícios) + formulário centralizado (max 384px). Mobile: só o formulário com logo.
- E-mail, senha com mostrar/ocultar, "Esqueci minha senha" ao lado do label, "Manter conectado", botão primário de largura total, aviso de Termos/Privacidade (LGPD).

---

## 8. Acessibilidade (checklist)

- Contraste AA verificado para texto principal, secundário, sutil, primário e todos os pares de status, nos dois temas.
- `:focus-visible` com outline 2px `--ring` + offset 2px em todo elemento interativo; nunca `outline: none` sem substituto.
- Status nunca só por cor: marcador de forma + rótulo; em eventos cancelados, texto riscado.
- Dialogs com `aria-modal`, foco inicial, trap de foco, ESC e retorno do foco (Radix faz isso).
- Gráficos com `role="img"`/`aria-label` por barra, foco por teclado mostrando tooltip, e tabela equivalente para leitores de tela.
- Alvos de toque ≥ 36px (≥ 40px em mobile); layout sem scroll horizontal a 375px.
- `prefers-reduced-motion` desliga animações (pulse, shimmer, slide).
- `lang="pt-BR"`, link "Pular para o conteúdo".
