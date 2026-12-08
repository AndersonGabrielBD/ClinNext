# Análise da funcionalidade de evoluções clínicas — UI/UX e produto

**Data:** 11/05/2026  
**Escopo:** fluxo atual no SaaSClínico (frontend Next.js + API Flask + Supabase) e propostas para tornar o sistema um facilitador no dia a dia do profissional.

---

## 1. Resumo executivo

A evolução clínica hoje está **bem encaminhada em termos de governança** (imutabilidade após finalizar, soft delete, segregação por profissional na listagem, modelos pessoais e cópia da última evolução). O maior ganho de produto está em **reduzir atrito no momento da consulta**: menos cliques entre agenda e prontuário, escrita mais rápida com estrutura clara, segurança contra erros (duplicação, perda de rascunho) e leitura rápida do histórico sem abrir vários modais.

Este documento descreve o **estado atual**, **pontos fortes**, **lacunas percebidas** e um **backlog sugerido** em camadas (rápido / médio / ambicioso).

---

## 2. Como funciona hoje (visão técnica resumida)

### 2.1 Dados e API

- **Entidade:** `evolucoes` ligada a `prontuario_id`, `clinica_id`, `criado_por`; campos como `conteudo`, `titulo_resumo`, `observacoes`, `observacoes_confidenciais`, `humor`, `comportamento`, `data_sessao`, `imutavel`, `agendamento_id` (aceito na API), soft delete (`deletado_em` em migrações posteriores).
- **Endpoints principais:** listar, criar, atualizar, excluir (soft), finalizar (torna imutável), e `GET .../evolucoes/ultima` para pré-preenchimento da última evolução **do usuário logado** naquele prontuário.
- **Permissões:** profissionais veem apenas **suas** evoluções na lista; admin vê todas na clínica. Só o autor (ou admin) altera/exclui/finaliza evoluções não finalizadas.

### 2.2 Interface

- **Local:** detalhe do prontuário (`/prontuarios/[id]`), seção “Evoluções” com lista cronológica (mais recente primeiro), modal para criar/editar.
- **Formulário (`EvolucaoForm`):** humor e comportamento (listas fixas), data da sessão, título/resumo, conteúdo obrigatório, observações e observações confidenciais; em **nova** evolução há seleção de **modelo** (templates por profissional) e botão **“Copiar evolução anterior”**.
- **Pré-preenchimento ao abrir “Nova evolução”:** a página busca a última evolução do usuário e injeta **valores padrão no formulário** (incluindo texto completo do conteúdo anterior, se existir).
- **Modelos:** página dedicada em Configurações — modelos **por profissional**, não compartilhados entre colegas.

### 2.3 PDF

- Evoluções entram na exportação do prontuário em PDF (incluindo metadados como humor/comportamento quando preenchidos).

---

## 3. Pontos fortes (manter e comunicar ao usuário)

| Aspecto | Por que importa |
|--------|------------------|
| **Finalizar = imutável** | Alinha com boa prática de registro clínico e auditoria; modal de confirmação é claro. |
| **Observações confidenciais** | Separa o que é nota clínica geral do que é uso interno; útil em equipes e para futura política de compartilhamento. |
| **Modelos de evolução** | Reduz tempo de digitação em protocolos repetitivos (fonoaudiologia, psicologia, etc.). |
| **Copiar última evolução + última via API** | Bom para continuidade entre sessões. |
| **Humor / comportamento estruturados** | Facilita padronização e leitura rápida na lista. |
| **Soft delete** | Permite recuperação/auditoria conforme evolução do produto. |

---

## 4. Lacunas e riscos de UX (oportunidades)

### 4.1 Fluxo “agenda → evolução”

- A evolução é criada **dentro do prontuário**. O profissional que acabou de atender na agenda precisa **navegar até o prontuário** e localizar o paciente.  
- O backend já aceita `agendamento_id`, mas **não há fluxo visível** ligando “este atendimento” à evolução (atalho, pré-vínculo, lembrete pós-consulta).

### 4.2 Pré-preenchimento com cópia total do texto anterior

- Ao abrir “Nova evolução”, os defaults podem trazer **o mesmo conteúdo longo** da sessão anterior.  
- **Risco:** salvar sem perceber e gerar **duplicação** no prontuário ou texto desatualizado.  
- **Oportunidade:** oferecer modo “estrutura vazia + só campos repetíveis” vs “copiar texto completo”, ou cópia seletiva (só humor/comportamento/título).

### 4.3 Lista de evoluções na página do prontuário

- **Observações** e **observações confidenciais** não aparecem no cartão resumido; só parte do `conteudo` (com `line-clamp`). Para revisar notas auxiliares é preciso **editar** ou confiar na memória.  
- Não há **busca/filtro** por período, palavra-chave ou “só finalizadas”.  
- Não há **expansão in-line** (“ver mais”) sem abrir modal de edição.

### 4.4 Escrita durante a consulta

- Modal de tamanho fixo com textarea pode ser **apertado em tablet** ou com teclado virtual.  
- Sem **autosave / rascunho local**: fechar sem querer ou queda de rede pode frustrar.  
- Sem **atalhos** (ex.: inserir carimbo de data/hora, lista de checkboxes para “presença de responsável”, etc.).

### 4.5 Modelos

- Modelos são **apenas por usuário**; em clínica com padrão institucional, cada profissional recria o mesmo modelo.  
- Na tela de modelos, humor/comportamento são **texto livre**; no formulário de evolução são **select** — pequena inconsistência que pode confundir.

### 4.6 Colaboração e visão administrativa

- Profissional não vê evoluções de colegas no mesmo prontuário (por desenho). Para **multidisciplinar**, pode faltar visão unificada (com permissões) ou ao menos indicador “existem X evoluções de outros profissionais” para admin.

---

## 5. Propostas de melhoria (priorizadas)

Legenda: **P0** = alto impacto / relativamente contido; **P1** = médio prazo; **P2** = diferenciação forte.

### 5.1 P0 — Quick wins de UX (baixa complexidade, alto alívio)

1. **Escolha explícita ao abrir nova evolução**  
   - Botões: “Começar em branco” | “Usar última como rascunho (texto completo)” | “Só metadados da última (humor, data, título)”.  
   - Reduz erro de duplicação e educa o fluxo.

2. **“Ver evolução completa” em leitura**  
   - Drawer ou modal **somente leitura** com todo o texto (incluindo observações e confidenciais com destaque visual), sem risco de edição acidental.  
   - Botão “Editar” separado quando permitido.

3. **Expandir/recolher** na lista  
   - `Ver mais` / `Ver menos` no `conteudo`; ícones para presença de observações confidenciais (sem exibir o texto no cartão).

4. **Atalho desde a agenda**  
   - Na linha do agendamento concluído/em andamento: “Registrar evolução” → abre prontuário com query `?novaEvolucao=1&agendamentoId=...` e já preenche **data da sessão** e vínculo `agendamento_id` no payload.

5. **Feedback pós-salvar**  
   - Opção “Salvar e finalizar” em um único passo (com confirmação leve) para quem já escreve definitivo na hora — menos ida e volta.

6. **Acessibilidade e mobile**  
   - Modal em tela cheia em `sm` breakpoint; foco no primeiro campo; labels associados (já há base; revisar ordem de tab).

### 5.2 P1 — Funcionalidade que “segura” o dia a dia

1. **Rascunhos automáticos**  
   - `localStorage` ou autosave a cada N segundos com chave `prontuarioId + userId`, restaurar ao reabrir o modal. Limpar após sucesso no submit.

2. **Snippets / frases rápidas**  
   - Além do modelo longo, blocos curtos inseríveis no cursor (“paciente colaborativo”, “evolução conforme esperado”, etc.) — configuráveis como os modelos ou lista fixa inicial.

3. **Modelos da clínica (read-only ou editável)**  
   - Admin publica “Padrão institucional”; profissional duplica para o seu espaço ou usa read-only. Reduz onboarding de novos profissionais.

4. **Filtros na lista**  
   - Por intervalo de datas, finalizada/sim rascunho, busca full-text no `conteudo`/`titulo_resumo` (API + índice adequado no banco).

5. **Resumo clínico lateral**  
   - No modal de evolução: mini painel com última queixa, alergias, medicações do prontuário (leitura) — evita trocar de aba.

6. **Ligação formal ao agendamento**  
   - Ao criar a partir da agenda, gravar `agendamento_id`; na lista da evolução mostrar “Sessão vinculada ao agendamento de DD/MM”. Útil para faturamento e relatório de produtividade.

### 5.3 P2 — Diferenciação e suporte à decisão (com cuidado)

1. **Checklist de sessão configurável**  
   - Ex.: presença, participação da família, materiais usados — vira texto estruturado no `conteudo` ou JSON + renderização.

2. **Timeline visual**  
   - Eixo temporal com evoluções + eventos (agendamentos, relatórios) para visão longitudinal.

3. **Assistente de redação (IA) opcional**  
   - Sugestão de frase a partir de bullets; **sempre** com revisão humana, log de uso e opt-in da clínica (LGPD e responsabilidade profissional).

4. **Comparação entre duas evoluções**  
   - Para relatórios de progresso (diff lado a lado), com foco em pesquisa e supervisão.

---

## 6. Métricas sugeridas (para validar se “facilita”)

- Tempo médio do clique “Nova evolução” até “Salvar” (segmentado por dispositivo).  
- Taxa de evoluções finalizadas vs. só salvas.  
- Taxa de edições após primeiro save (indica rascunho vs. retrabalho).  
- Uso de modelos e de “copiar anterior”.  
- Abandono do modal (fechou sem salvar) — se alto, investir em autosave e UX de tamanho.

---

## 7. Notas de conformidade (breve)

- **Confidencialidade:** manter indicadores visuais claros do que entra em PDF compartilhado vs. interno; revisar `pdf_service` sempre que novos campos forem adicionados.  
- **Imutabilidade:** comunicar no onboarding que “finalizar” espelha prática de prontuário em papel assinado.  
- **IA (se P2):** política de dados, consentimento e rastreabilidade de quem editou o texto final.

---

## 8. Conclusão

O núcleo da funcionalidade (**criar → editar → finalizar**, templates, campos estruturados e confidenciais) já atende bem uma primeira fase madura. Para posicionar o sistema como **facilitador real**, o maior retorno vem de: **(1)** integrar agenda e evolução com `agendamento_id`, **(2)** separar claramente “nova sessão em branco” vs. “continuar do último texto”, **(3)** leitura expandida sem editar, e **(4)** proteção contra perda de texto (rascunho). Esses itens atacam dores concretas entre uma consulta e outra, sem depender de features caras.

---

*Documento gerado com base na análise do código em `frontend-next` (página de prontuário, `EvolucaoForm`, modelos) e `backend` (`prontuario_routes`, payloads de evolução).*
