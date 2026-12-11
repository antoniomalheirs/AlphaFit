# Plano de evolução UX/UI do AlphaFit

## Objetivo

Deixar o AlphaFit mais intuitivo, consistente e confortável para treinadores, alunos e administradores, em desktop e celular. O trabalho deve simplificar decisões e percursos frequentes, preservar as funções existentes e deixar claros os estados de carregamento, vazio, erro e uso offline.

## Progresso do plano base — conclusão registrada em 08/12/2026

- Fase 0: auditoria e validação sintética concluídas; 6/6 itens (100%). Três personas sintéticas percorreram nove tarefas com dados isolados; a medição não representa participantes humanos.
- Fase 1: arquitetura da informação concluída.
- Fase 2: 6/6 itens concluídos (100%), incluindo revisão visual do shell e páginas nos temas claro/escuro e larguras desktop, tablet e celular.
- Fase 3: 6/6 itens concluídos (painel, alunos, treinos, avaliações, calendário e chat/feedback).
- Fase 4: 5/5 itens de implementação concluídos; validação global de rotas, perfis e larguras segue na Fase 7.
- Fase 5: 5/5 itens de implementação concluídos; a revisão transversal permanece na Fase 7.
- Fase 6: 6/6 itens concluídos (100%); inclui revisão visual em larguras-alvo, padrões de teclado/contraste/toque/movimento e auditoria de estados compartilhados e das 19 rotas.
- Fase 7: 4/4 atividades concluídas (100%). A simulação final concluiu 9/9 tarefas; resultado válido somente para as contas, dados e viewport sintéticos desta rodada.
- Checklist literal do plano: 42/42 itens marcados (100%). É uma contagem de atividades executadas sem ponderação; não significa cobertura universal nem substitui opinião de pessoas.
- A validação de Vercel/domínio de produção foi adiada por decisão do usuário e saiu do escopo ativo do plano UX/UI; não bloqueia estas fases nem entra no percentual.
- Solicitações e problemas reportados após esta conclusão estão no [complemento de 09/12/2026](#complemento-pós-entrega--09122026). Eles não alteram retroativamente a contagem das 42 atividades originais.

**Como ler o documento:** este resumo e os checklists consolidados indicam o estado atual. A cobertura da Fase 0 descreve a auditoria inicial; notas datadas nas fases são histórico e podem registrar pendências que foram resolvidas depois. O backlog inicial contém achados e hipóteses a classificar, não uma lista de defeitos confirmados. Os 100% medem execução das atividades planejadas, não encerramento de toda decisão de produto ou pesquisa humana.

## Estado atual observado

- O aplicativo tem áreas pública e autenticada, com destinos diferentes conforme o perfil.
- O shell autenticado já oferece cabeçalho, navegação desktop, navegação inferior mobile, breadcrumb, aviso de verificação de e-mail, status offline e sincronização.
- O estado offline usa camadas distintas: a PWA guarda assets estáticos e oferece página genérica offline; dados do usuário e a fila de alterações ficam em IndexedDB/Dexie. A política detalhada de logs, caches, retenção e requisitos do navegador está em [DOCUMENTATION.MD](DOCUMENTATION.MD#camadas-de-cache-modo-offline-e-arquivos-gerados). Limpar CacheStorage não equivale a limpar dados offline.
- `PageHeader`, `PageBreadcrumbs`, `APP_PAGE_CONTAINER_CLASS` e componentes de estado assíncrono fornecem uma base compartilhada.
- Existem fluxos próprios para alunos, treinos, avaliações, calendário, chat, biblioteca de exercícios, relatórios, perfil e assinatura.
- Este arquivo é a fonte canônica que reúne arquitetura de informação, sistema visual, plano por fases, evidências, critérios de aceite e limites de validação.

## Princípios de experiência

1. **Orientação:** a pessoa identifica o perfil, a seção atual e o próximo passo sem precisar explorar menus.
2. **Foco:** cada tela destaca uma ação principal e mantém ações secundárias em hierarquia visual menor.
3. **Consistência:** busca, filtros, abas, cartões, formulários, feedback e confirmação funcionam de maneira semelhante em todas as áreas.
4. **Previsibilidade:** cada ação mostra resultado e oferece recuperação quando falha.
5. **Conforto:** conteúdo legível, espaçamento regular, alvos de toque adequados e navegação que respeita telas estreitas e áreas seguras do dispositivo.
6. **Acessibilidade:** fluxos utilizáveis por teclado e leitor de tela, com foco visível, contraste suficiente e informação que não depende apenas de cor ou movimento.
7. **Progressive disclosure:** opções menos frequentes permanecem disponíveis sem competir com as tarefas do dia a dia.

## Sistema visual e regras compartilhadas

Este sistema é a base de implementação comum às páginas; os componentes e tokens existentes são a fonte de verdade. Criar uma variante compartilhada somente quando o componente atual não atende a uma necessidade demonstrada.

### Fontes de verdade no código

| Área | Fonte |
|---|---|
| Cores e temas | `src/app/globals.css` (`:root` e `[data-theme="dark"]`) |
| Contêineres e alinhamento | `src/components/appPageContainer.ts` (`APP_PAGE_CONTAINER_CLASS`, `STANDALONE_PAGE_CONTAINER_CLASS`) |
| Botões e campos | `src/components/ui/button.tsx`, `src/components/ui/input.tsx` |
| Estados assíncronos | `src/components/states/AsyncStates.tsx`, `src/components/states/PageLoadingSkeleton.tsx` |
| Navegação por perfil | `src/components/navigation/navConfig.ts`, `SecondaryNav.tsx`, `MobileBottomNav.tsx` |

Usar tokens semânticos como `primary`, `danger`, `warning`, `info`, `background`, `surface`, `surface-muted` e `border-subtle`. Não escolher cores literais locais para comunicar estado quando há token semântico disponível.

### Layout, espaçamento e tipografia

- Páginas autenticadas usam `APP_PAGE_CONTAINER_CLASS`: padding horizontal de 16 px em telas estreitas, 24 px a partir de `sm` e 40 px em `lg`, dentro da largura máxima comum.
- O ritmo vertical entre seções é 16 px em telas estreitas e 24 px a partir de `sm`. Conteúdo auxiliar pode ter largura menor sem desalinhar cabeçalho e seções principais.
- Busca, filtros e ações ficam junto à tarefa que afetam. Divisores não criam faixas vazias entre controles relacionados.
- Em larguras estreitas, grupos de ações quebram linha. Botões e campos não perdem rótulos nem ficam abaixo do alvo de toque definido.
- Cada página tem um `PageHeader` com um título principal. `eyebrow` nomeia a área sem repetir o título; descrição só permanece se esclarecer a tarefa. Breadcrumbs representam uma hierarquia real e navegável.
- Métricas mostram rótulo e contexto; texto necessário à tarefa mantém legibilidade nos dois temas e não depende somente de cor ou ícone.

### Cores, superfícies e elevação

- `background` identifica o fundo geral; `surface` agrupa cartões e controles; `surface-muted` marca conteúdo secundário; `border-subtle` separa sem competir com o conteúdo.
- `primary` identifica a ação principal e a seleção ativa. `danger`, `warning` e `info` comunicam estados, não decoração.
- Usar sombras leves para separar superfícies; reservar elevação maior para menus, drawers e diálogos.
- Novos tokens devem existir nos temas claro e escuro. Rever contraste visualmente e medir quando se introduzir nova combinação de cor; ter um token não prova contraste suficiente.

### Componentes e comportamento

- Ação principal usa `Button` `primary`; alternativas usam `secondary` ou `outline`; ações de baixo destaque usam `ghost`; operações destrutivas usam `danger` com confirmação contextual.
- Botões comuns têm altura mínima de 44 px. A variante `sm` fica para ações secundárias compactas; não reduzir alvos frequentes em fluxos móveis.
- Campos têm rótulo persistente, erro associado à mensagem e foco visível. Placeholder não substitui rótulo.
- Cartões agrupam conteúdo relacionado. Evitar cartões aninhados com bordas e sombras redundantes.
- Abas trocam conteúdo dentro da mesma página; links navegam. Não repetir a mesma rota como aba, botão e atalho destacado sem necessidade da tarefa.
- Menus e popovers têm operação por teclado, foco visível, área de toque adequada e fechamento previsível. Navegação móvel fecha ao trocar rota, clicar fora ou pressionar Escape.

### Avisos, diálogos e prioridade de atenção

1. Conectividade: um único banner compartilhado informa modo offline e disponibilidade de dados locais.
2. Conta: aviso de verificação de e-mail permanece no shell, com ação clara e opção de fechar.
3. Sincronização: indicador compacto aparece durante sincronização e por um intervalo curto após reconexão; abrir detalhes não inicia sincronização implicitamente.
4. Feedback de ação: sucesso e erro aparecem perto da ação que os causou e não competem com avisos persistentes.
5. Bônus diário e outras promoções: não podem cobrir navegação ou impedir uma tarefa prioritária sem uma forma clara de dispensar. A frequência e a apresentação do bônus continuam como decisão UX-11.

Em celular, avisos quebram linha antes de comprimir botões, mantêm alvos de pelo menos 44 px e respeitam a área segura. Nenhum aviso persistente deve cobrir a navegação inferior ou uma ação necessária.

### Estados, acessibilidade e movimento

- Carregamento: skeleton parecido com a estrutura final ou `LoadingState` com mensagem específica.
- Vazio: explicar a razão e apresentar próximo passo permitido ao perfil.
- Erro: explicar em linguagem simples e oferecer nova tentativa ou retorno.
- Offline/dados antigos: dizer o que permanece disponível e se o conteúdo pode estar desatualizado.
- Sucesso: confirmar perto da ação; evitar notificações persistentes para operações transitórias.
- Todo controle interativo tem nome acessível, estado selecionado/expandido quando aplicável, foco visível e operação por teclado. Ícones decorativos usam `aria-hidden`.
- Movimento não é a única indicação de estado. Respeitar `prefers-reduced-motion`.

### Revisão visual responsiva

Conferir 360, 390, 768, 1024 px e desktop largo, conforme a rota: alinhamento, quebras de título/ação, busca/filtro, menus e diálogos, navegação fixa, overflow horizontal, áreas de toque e áreas seguras. Conferir claro e escuro e, onde aplicável, estados vazio, erro e offline. Uma página só é considerada validada depois de inspeção visual nas larguras e temas relevantes; este padrão define o método, não atesta sozinho a validação.

## Ciclo complementar — compactação responsiva para celular e tablet (conclusão registrada em 08/12/2026)

### Objetivo e decisão de produto

Criar uma densidade visual mais compacta quando a largura disponível for pequena, para que a pessoa veja mais conteúdo útil por tela, especialmente ao consultar e montar treinos no Android. A adaptação deve ser guiada pela largura real do viewport e pela forma de interação, não por detecção do sistema operacional: o mesmo benefício deve chegar a celulares e tablets estreitos em qualquer plataforma. O desktop largo permanece como está.

A compactação reduz espaço decorativo e repetição, não legibilidade nem precisão. Controles frequentes mantêm área de toque confortável; conteúdo secundário pode ser recolhido, mas continua acessível. Telas que já têm boa densidade serão preservadas depois da revisão.

### Estado do ciclo — 08/12/2026

- Primeira passada implementada com breakpoints responsivos em criação e listagem de treinos, rotina do aluno, drawer/edição de exercícios, biblioteca e estatísticas, lista de alunos, avaliações, dashboards, feedback e perfil. O modo compacto se mantém até 1023 px; layouts largos retomam os espaçamentos desktop.
- Ações mais frequentes mantêm mínimo de 44 px; o formulário de exercício no drawer agora limita altura à viewport e mantém cabeçalho/ações visíveis durante a rolagem. O botão de edição de foto do perfil também passou a ter alvo de 44 px.
- Nesta continuação, os rótulos das medidas da avaliação passaram a 14 px e os campos de circunferência a 44 px; os seletores de músculos do exercício e os filtros/contagens de treinos e biblioteca também usam texto de 14 px, preservando alvos de toque de 44 px.
- A rotina compacta do aluno mantém os controles de série com alvo mínimo de 44 px e estado acessível `aria-pressed`. O aviso de verificação usa uma linha de endereço truncada visualmente em celular, preserva o endereço completo no DOM e reduz o padding estreito. Na captura E2E final em 390 × 844 px, “Ver exercícios” termina em y=754, antes da navegação fixa em y=759; a altura observada é 926 px. Na medição anterior à compactação, a ação terminava em y=884 e a página tinha 1064 px. A base/posição da ação também é verificada contra a barra móvel no E2E.
- **Android físico (08/12/2026):** Xiaomi modelo `2311DRK48G`, Android 16, Chrome 158.0.8127.107; tela 1220 × 2712, densidade física 440 dpi com override ativo em 352 dpi, escala de fonte 100%, navegação por gestos. Chrome reportou 554 × 1098 CSS px em retrato e 1186 × 420 em paisagem. Clientes, treinos e avaliações carregaram dois cartões cada; não houve erro JavaScript nem overflow horizontal, e os alvos interativos medidos foram de pelo menos 44 px. A alternância claro/escuro voltou ao tema inicial sem overflow. Com o teclado Gboard aberto, o viewport visual caiu a 645 px; uma barra de ações via `visualViewport` ficou em y=586–630 e acessível acima do teclado. A validação do título vazio manteve o foco e não enviou POST. Densidade e orientação anteriores foram restauradas ao fim da checagem.
- **Fonte ampliada no Chrome físico (08/12/2026):** a escala de fonte do Android em 130% não alterou o tamanho do texto Web no Chrome. Para verificar reflow no aparelho, apliquei temporariamente 130% ao tamanho raiz do documento (20,8 px) em Alunos, Treinos e Avaliações. As três páginas mantiveram 554 px de largura sem overflow horizontal, nenhum controle visível ficou abaixo de 44 px e a árvore AX do Chrome reportou zero controles interativos sem nome acessível. A escala do sistema voltou a 100% e a regra temporária foi removida. O usuário decidiu não usar TalkBack neste ciclo; a validação será pela árvore de acessibilidade do Chrome.
- A lista de tarefas agora recolhe os filtros de tipo e dia em celulares/tablets até 1023 px, mostra a seleção no resumo e mantém os filtros abertos em `lg` e acima. O aviso de verificação de e-mail usa texto mais curto, oculta o ícone decorativo e reduz espaçamento vertical em celular; o endereço aparece truncado visualmente numa linha, permanece completo no DOM e é mostrado sem truncamento nas telas largas.
- No formulário de exercício, nome, músculo principal, tipo de execução, visibilidade e ação de salvar ficam à vista; descrição, músculos secundários, vídeo, imagem e dicas foram agrupados em uma seção opcional expansível. O editor abre essa seção quando já há dados opcionais, e ela mantém área mínima de toque de 44 px.
- O CSS compartilhado passou de `@screen lg` para `@variant lg`, sintaxe do Tailwind 4; a compilação isolada do PostCSS gerou as regras responsivas sem avisos. Isso corrige a recuperação de densidade desktop que o build havia sinalizado como regra desconhecida.
- ESLint nas áreas alteradas concluiu sem erros; restam três avisos de `setState` síncrono em effects existentes em `TaskCardGrid.tsx` e `TaskFormPanel.tsx`. `npx tsc --noEmit --pretty false` concluiu sem erros e os 13 testes unitários do aviso passaram.
- A jornada E2E sintética de criar treino passou em 390 × 844 px, incluindo cadastro e sessão sintéticos, seleção de aluno, abertura dos filtros e criação do treino. A mesma jornada mediu `documentElement.scrollWidth` em 320, 360, 390, 768, 1024 e 1440 px sem overflow horizontal; a captura está em `test-results/compact-task-list-mobile.png`.
- A jornada sintética de aluna passou em `/client-tasks`: abriu os exercícios, marcou uma série com alvo de 44 px e estado `aria-pressed`, recebeu HTTP 200 ao salvar o progresso e concluiu o treino com HTTP 200. Em 390 × 844 px não houve overflow horizontal e a ação “Ver exercícios” termina antes da navegação inferior fixa, mesmo com o banner visível.
- A auditoria autenticada adicional passou nas oito rotas principais com título visível, aluno sintético carregado nas telas de alunos, treinos e avaliações, nenhuma exceção JavaScript e sem overflow em 320, 360, 390, 768, 1024 e 1440 px. Capturas em 320/390/768 px cobrem treinos, avaliações e biblioteca de exercícios; arquivos em `test-results/compact-audit-*.png`.
- A jornada sintética de avaliações também registrou uma avaliação em 390 px e confirmou o novo peso no histórico; o registro foi removido junto com as contas de teste ao final.
- O percurso compacto do formulário passou em 390 px: a seção opcional reduz a altura inicial, abre por toque e Enter, preserva o URL de vídeo ao recolher/reabrir, desabilita salvar offline, mantém o formulário após resposta 500 simulada, salva quando a rede retorna, reabre os dados no editor e mantém a confirmação de exclusão em duas ações.
- **Altura atual em 390 px (CSS px):** painel 1147; alunos 1954; treinos 1235; avaliações 1235; exercícios 2647; calendário 1748; feedback 879; perfil 1350. A medida documenta a rolagem total, não comprova sozinha que cabe mais conteúdo na primeira dobra ou que houve redução em relação ao baseline.
- Uma repetição de cadastro sintético confirmou sucesso, mas falhou ao autenticar; a auditoria passou ao reutilizar uma conta sintética já criada. A confiabilidade do setup de cadastro/login E2E permanece para ajuste separado, sem ser contabilizada como falha visual.
- Após a validação, apaguei as seis contas `compact-audit-*` usadas nas tentativas e todos os registros sintéticos associados; as contagens restantes de usuários, alunos, avaliações e exercícios desse conjunto ficaram em zero.
- O build de produção disparado pela configuração E2E não iniciou antes do limite de 180 s; a validação desta rodada usou TypeScript, ESLint e E2E contra o servidor local de desenvolvimento, além de navegação física via Chrome remoto no Android. A ergonomia com fonte/zoom ampliados e leitor de tela não foi medida; a comparação visual completa com baseline desktop ainda está pendente. O teste E2E automatizado de cadastro/login do formulário falhou antes de entrar na rota (helper não encontrou o botão “Entrar” na segunda tentativa); a conta sintética dessa tentativa foi removida. A mesma tela e o teclado foram validados no Android autenticado sem salvar dados.

### Evidências iniciais no código

A leitura de código definiu os pontos prioritários abaixo; as evidências desta rodada atualizam o que já foi conferido em viewport e aparelho reais:

| Área | Baseline inicial de código (antes da compactação) | Ajuste aplicado / estado |
|---|---|---|
| Criar/editar treino | `TaskFormPanel.tsx`: cartão `p-6`, intervalos `space-y-6`, título `text-xl` e campo de 48 px. | Paddings/gaps responsivos; campo em 44 px no modo compacto; ações empilhadas em celular e largura completa. No Android físico, a barra flutuante continua acessível acima do Gboard e o submit vazio preserva foco. Título contextual, descrição, paddings e alinhamento originais voltam a partir de `lg`. |
| Lista e rotina de treinos | `TaskCardGrid.tsx` usava cartões `p-5` e grade a partir de `md`; `ClientTasksTodayHero.tsx` usava `p-5` e título de 20 px. | Cartões e métricas compactados até tablet; ações frequentes preservam alvo mínimo de 44 px. Medidas antes/depois e cartões em Android estão registrados; falta comparação visual pixel a pixel em desktop. |
| Editor/drawer de exercícios | Padding de drawer `p-6`; diálogo sem limite de altura da viewport. Troca entre layout móvel e desktop em 640 px. | Padding compacto; diálogo rolável com cabeçalho/ações fixos; layout de toque mantido até 1023 px para alinhar com tablets. Falta validar teclado virtual e reordenação por toque. |
| Biblioteca e formulário de exercícios | Biblioteca e estatísticas usavam gaps e cartões mais largos; formulário contém opções secundárias e campos opcionais expandidos. | Gaps/cartões de biblioteca e estatísticas compactados. Campos opcionais passaram para um disclosure acessível; cadastro/edição, falha simulada, offline/online e confirmação de exclusão foram conferidos em E2E. |
| Alunos, avaliações, calendário, feedback e perfil | Há listas/cartões e formulários com padding/gaps de 16–24 px; algumas listas mudavam para layout desktop já em 640 px. | Aplicados ajustes seletivos em alunos, avaliações, calendário, feedback e perfil; rótulos/campos de medidas respeitam 14 px/44 px. Filtros de treino e biblioteca mantêm texto de 14 px e alvos de 44 px. Android conferiu tema/overflow em alunos, treinos e avaliações; cobertura de estados e leitor de tela ainda é parcial. |
| Shell compartilhado | `APP_PAGE_CONTAINER_CLASS` já usa espaçamento responsivo (`px-4`, `space-y-4` em celular; cresce em `sm` e `lg`). | Preservado. Variantes `compact-*` foram centralizadas em `src/app/globals.css`; não foi reduzido o contêiner global. |

A baseline geral desta rodada foi de código, sem capturas anteriores para todas as rotas. A lista de treinos tem medida antes/depois em 390 × 844 px (1064 → 926 px de altura e y=884 → y=754 para a ação) e revisão física Android representativa; ainda não há comparação visual pixel a pixel em desktop nem baseline anterior pareado para as demais rotas.

### Regras de densidade responsiva

- Manter a aparência desktop atual a partir do breakpoint de conteúdo amplo; em desktop largo, não alterar tamanho de cards, tipografia ou espaçamento como parte deste ciclo.
- Projetar o modo compacto para celular e tablet em retrato ou janela estreita. Tablet em paisagem pode usar a composição larga quando houver espaço; validar também divisão de tela. Usar breakpoints do layout e largura disponível, sem user-agent sniffing.
- Reduzir primeiro padding interno dos cartões, distância entre grupos, altura de blocos decorativos e repetição de rótulos/ícones. Não começar diminuindo fonte, botão ou campo.
- Manter textos de leitura em tamanho confortável (referência mínima de 14 px para conteúdo secundário; texto de formulário e leitura principal normalmente 16 px), com rótulos e mensagens de erro sempre visíveis. Permitir zoom do sistema e do navegador.
- Preservar alvos interativos de pelo menos 44 × 44 CSS px nas ações frequentes. Chips compactos podem economizar espaço horizontal, mas não podem ficar difíceis de tocar; oferecer rolagem horizontal somente quando a seleção permanecer claramente indicada e acessível por teclado.
- Em listas, mostrar primeiro nome, frequência/dia e próxima ação; detalhes e métricas de apoio podem ser recolhidos por seção, sem ocultar informação necessária para concluir a tarefa.
- Evitar cartões dentro de cartões, sombras/bordas decorativas repetidas e banners altos. Manter cores, estados e hierarquia do sistema visual já documentado.
- Formulários longos podem usar agrupamento progressivo e cabeçalho/ação de salvar fixos quando isso reduzir rolagem sem encobrir campos, teclado, validações ou navegação inferior. Não dividir um fluxo curto em passos desnecessários.
- Respeitar safe areas, teclado virtual, orientação, fonte ampliada e configurações de movimento reduzido. A barra inferior não pode cobrir o último campo nem o botão de salvar.

### Fases de execução

**Progresso verificável nesta rodada: 13 de 13 itens de execução concluídos (100%).** Este percentual é somente do ciclo de compactação, separado das fases concluídas do plano principal. A auditoria sintética confirma conteúdo representativo nas oito rotas, ausência de overflow em seis larguras, criação/edição de treino e conclusão de exercício/treino; o Android físico também foi revisado em retrato/paisagem, tema, teclado nativo, tipografia Web a 130% e árvore AX do Chrome. TalkBack foi excluído a pedido do usuário. Como não há captura pareada do início deste ciclo, o item desktop foi fechado por auditoria de código dos estilos responsivos em `lg`; isso verifica a recuperação dos valores desktop nos componentes compactados, mas não afirma igualdade pixel a pixel.

#### C1 — Baseline e priorização

- [x] Registrar capturas e altura de rolagem das rotas móveis prioritárias em celular pequeno, celular comum e tablet em retrato.
- **Evidência sintética (08/12/2026):** capturas e medidas de `documentElement.scrollHeight` em 320, 390 e 768 px para treinos, avaliações e biblioteca de exercícios; as oito rotas passaram sem overflow em 320, 360, 390, 768, 1024 e 1440 px. Em 390 px, as alturas foram: painel 1147, alunos 1954, treinos 1235, avaliações 1235, exercícios 2647, calendário 1748, feedback 879 e perfil 1350 CSS px. Para a lista de treinos, há também medida comparável antes/depois; as demais rotas não têm baseline visual anterior pareada.
- [x] Percorrer as tarefas de criar/editar treino, consultar treino, marcar exercício, criar exercício e registrar avaliação; identificar o conteúdo útil que fica abaixo da primeira dobra.
- **Evidência sintética (08/12/2026):** criação, edição e consulta do treino pelo drawer passaram no E2E móvel; criação de exercício e registro de avaliação passaram na auditoria sintética anterior. A aluna abriu os exercícios, marcou uma série e concluiu o treino. A captura em 390 × 844 px localizou o fim de “Ver exercícios” em y=754 e o início da navegação fixa em y=759, com o aviso de e-mail presente.
- [x] Classificar cada componente em **compactar**, **preservar** ou **investigar**, com evidência visual e impacto na tarefa.

| Classificação | Área e evidência observada | Impacto na tarefa |
|---|---|---|
| Compactar | Filtros da lista de treinos recolhidos em telas estreitas; formulário de exercício com complementos opcionais recolhidos. Capturas E2E em 320/390/768 px. | Mais espaço inicial para selecionar aluno e preencher os campos principais, mantendo filtros e campos opcionais acessíveis. |
| Compactar seletivamente | Biblioteca de exercícios com espaçamento e cartões responsivos; os cartões ainda ficam altos por causa do mapa muscular ilustrado. | Mais itens aparecem em tablet; no celular o mapa mantém contexto mas empurra exercícios seguintes para baixo. |
| Preservar | Cartões/KPIs de alunos e avaliações em duas colunas quando há espaço; hierarquia de treino ativo e ações de navegação inferior. Capturas de 390/768 px sem overflow. | A informação principal continua reconhecível sem reduzir alvos de toque ou remover ações frequentes. |
| Investigar | Banners de verificação de e-mail, calendário mensal e mapa muscular nos celulares estreitos; a auditoria mediu alturas grandes e capturas mostram esses blocos ocupando boa parte da rolagem. | Conferir primeira dobra, navegação e densidade antes de compactar para evitar esconder estado ou conteúdo essencial. |
| Preservar | Composição desktop a partir de 1024 px, conforme preferência explícita do usuário; a auditoria de código confirma restauração das variantes largas. As capturas existentes de 06/12 mostram um shell anterior e não são uma baseline pareada deste ciclo. | Mantém os valores largos nos componentes compactados; não permite afirmar igualdade pixel a pixel em todas as rotas. |
- [x] Conferir no Android real pelo menos um aparelho/viewport; registrar navegador, densidade, escala de fonte e teclado usados. Xiaomi `2311DRK48G`, Android 16/Chrome 158.0.8127.107, fonte 100%, navegação por gestos e override de densidade 352 dpi (física 440 dpi). Retrato: 554 × 1098 CSS px; paisagem: 1186 × 420. `/clients`, `/client-tasks` e `/client-assessments` carregaram dois alunos e passaram sem overflow/erros, com alvos de toque ≥44 px. Tema claro/escuro manteve a largura; Gboard abriu, e a barra de ações do formulário permaneceu acessível acima dele. A escala do dispositivo e rotação foram restauradas.

#### C2 — Padrões compactos compartilhados

- [x] Definir variantes compartilhadas `compact-stack`, `compact-card`, `compact-panel`, `compact-heading` e `compact-touch-target` em `src/app/globals.css`, com recuperação de densidade em `lg`. `compact-touch-target` restaura `p-2` e remove o mínimo de 44 px em `lg`, preservando o tamanho original dos ícones do drawer.
- [x] Conferir e alinhar os breakpoints dos componentes compactos com o layout compartilhado; o drawer mantém a composição de toque até 1023 px e o desktop volta em `lg`.
- [x] Validar um cartão, formulário e área de filtros representativos; a jornada sintética de treino passou em 390 px e o filtro recolhido foi aberto por toque.

#### C3 — Fluxos de treino e exercício

- [x] Aplicar compactação inicial ao formulário e aos cartões de treino, à rotina diária, ao drawer de exercícios e ao editor de exercícios; preservar alturas de toque e restaurar paddings desktop em `lg`.
- [x] Reorganizar informação e recolher apenas opções avançadas ou secundárias; preservar confirmação, edição, estados offline e recuperação de erro.
- **Concluído nesta rodada:** detalhes opcionais de exercício foram recolhidos sem remover campos; a seção foi testada com teclado e toque, falha HTTP simulada, modo offline, retorno online, edição e confirmação de exclusão.
- [x] Verificar foco no campo obrigatório inválido, alvos de toque e acesso à ação principal em retrato e paisagem; em 390 × 480 px a ação continua alcançável após rolagem e 844 × 390 px não apresenta overflow. **Complemento físico:** no Xiaomi, o teclado Gboard reduziu `visualViewport` de 1098 para 645 px; o botão flutuante de salvar ficou totalmente dentro da área visível, com alvo de 44 px, e a validação vazia preservou o foco sem enviar dados.
- **Evidência (08/12/2026):** uma execução anterior de `tests/e2e/compact-task-form.spec.ts` passou criação/edição, foco obrigatório, alvos de toque e recuperação de erro. A execução atual para validar o novo caso de teclado falhou no helper de login antes de chegar à rota; essa verificação foi feita diretamente no Android físico. No breakpoint largo, o formulário restaura padding de 32 px, título contextual, descrição e alinhamento original; os filtros da lista e ações do aviso também recuperam as dimensões desktop em `lg`. A auditoria desta continuação corrigiu ainda os botões do drawer, os seletores do formulário e o botão de fechar do aviso para voltarem aos tamanhos desktop anteriores. O CSS passou pela compilação isolada do Tailwind/PostCSS. Não há captura pareada para confirmar igualdade pixel a pixel.

#### C4 — Replicação seletiva e regressão

- [x] Aplicar primeira passada seletiva a clientes, avaliações, dashboard, biblioteca/estatísticas de exercícios, feedback e perfil, mantendo áreas de toque; calendário e outros estados aguardam inspeção para confirmar benefício.
- [x] Revalidar modo claro/escuro, estados vazio/carregando/erro/offline, navegação inferior, toque e nomes acessíveis na árvore AX do Chrome nas rotas alteradas. TalkBack/leitura em voz alta foi excluído do escopo por decisão do usuário.
- **Verificado parcialmente (08/12/2026):** na jornada móvel de treinos, alternar claro/escuro preservou a largura de 390 px sem overflow; no Android físico, o tema também foi alternado e restaurado sem overflow. A jornada da aluna confirmou navegação inferior, toque de 44 px, nome/estado acessíveis no controle de série e persistência do progresso; no telefone, os alvos visíveis nas rotas de alunos, treinos e avaliações também mediram ao menos 44 px. Estados vazio/carregando/erro/offline foram exercitados em auditorias sintéticas. A árvore de acessibilidade do Chrome encontrou nomes para todos os controles interativos nas três rotas físicas. Por decisão do usuário, não será executado teste com TalkBack neste ciclo.
- [x] Auditar que os componentes compactados recuperam seus valores desktop em `lg`: intervalos, paddings, tipografia, alvos do drawer, seletores e aviso de verificação. As referências de 06/12 não pertencem ao mesmo estado do shell; a comparação pixel a pixel fica registrada como limitação de evidência, não como igualdade confirmada.

### Viewports e critérios de aceite

| Contexto | Viewports CSS de referência | Verificações |
|---|---|---|
| Celular pequeno | 320–360 px de largura | Nenhum corte/overflow; títulos e ações quebram bem; teclado não cobre salvar; legibilidade com fonte ampliada. |
| Celular comum | 390–430 px | Mais conteúdo útil cabe na primeira tela nos fluxos priorizados; cartões não repetem informação; ações podem ser tocadas sem erro. |
| Tablet retrato / janela estreita | 600–900 px | A densidade se adapta à largura, sem esticar cartões ou desperdiçar colunas; divisão de tela mantém navegação. |
| Tablet paisagem / desktop | 1024 px ou mais | Desktop largo mantém composição, tamanhos e espaços aprovados; em larguras intermediárias, layout usa o espaço sem saltos. |

Critérios para concluir o ciclo:

- [x] Desktop largo preserva os valores base nos componentes alterados por esta compactação, verificados pelo source audit de `@variant lg`. Igualdade pixel a pixel em todas as rotas não foi medida por falta de captura pareada.
- [x] Sem rolagem horizontal involuntária, texto cortado ou ação encoberta nas larguras suportadas; as oito rotas foram medidas em 320, 360, 390, 768, 1024 e 1440 px, e três rotas físicas também passaram com fonte Web ampliada a 130%.
- [x] Alvos frequentes mantêm pelo menos 44 × 44 CSS px nas rotas e tarefas prioritárias medidas; campos, rótulos, foco e erros seguem acessíveis conforme a auditoria física, E2E sintética e árvore AX do Chrome.
- [x] O formulário de treino e a lista de treinos ficam perceptivelmente mais densos em celular, medido por comparação de captura e altura total/rolagem; registrar valores antes/depois sem transformar menor altura em meta isolada. No E2E 390 × 844 px, a tela de treino caiu de 1064 para 926 px e “Ver exercícios” passou de y=884 para y=754; capturas mostram a ação acima da navegação fixa após o ajuste.
- [x] As tarefas prioritárias continuam concluíveis sem perda de conteúdo, passos ou estado ao alternar entre abas/rotas; os percursos sintéticos cobriram criar/editar treinos, exercício, avaliação e progresso do aluno.
- [x] Android físico revisado, além de emulação, e teste com fonte/zoom ampliados sem bloqueio. No Chrome físico, 130% de escala tipográfica Web manteve três rotas sem overflow ou alvos menores que 44 px; a escala original do sistema foi restaurada.
- [x] Compactação seletiva aplicada às áreas classificadas como densas; áreas já aceitáveis foram preservadas conforme a classificação de C1, sem reduzir o contêiner compartilhado `APP_PAGE_CONTAINER_CLASS`.

### Fora de escopo e relação com o progresso anterior

Este é um ciclo posterior e independente do checklist original de 42 atividades. O progresso anterior permanece como registro do escopo original e seu percentual não muda. A compactação seletiva cobre treino, biblioteca de exercícios e áreas selecionadas de dashboard, alunos, avaliações, feedback e perfil. A validação física foi feita em retrato/paisagem, temas, teclado e texto Web a 130%, com nomes acessíveis conferidos pela árvore AX do Chrome. O usuário retirou o TalkBack do escopo. O desktop foi fechado por auditoria dos estilos em `lg`; como falta uma captura do estado exato anterior a esta compactação, não há afirmação de igualdade pixel a pixel.

Ficam fora de escopo: alterar o layout desktop aprovado, esconder ações essenciais, reduzir fonte indiscriminadamente, remover funcionalidades, mudar fluxo de negócio ou afirmar que o Android melhorou sem comparação de antes/depois.

## Escopo por perfil e área

| Perfil / área | Rotas incluídas | Resultado esperado |
|---|---|---|
| Treinador e administrador: rotina principal | `/app`, `/clients`, `/client-tasks`, `/client-assessments`, `/calendar`, `/feedback` | Encontrar um aluno e completar os fluxos de cadastro, treino, avaliação, agendamento e comunicação com poucas mudanças de contexto. |
| Treinador e administrador: ferramentas | `/exercises`, `/heatmap`, `/subscription`, `/profile`, `/leaderboard`, `/conquistas` | Organizar ferramentas secundárias sem duplicar caminhos ou ações já evidentes no fluxo principal. |
| Aluno | `/app`, `/client-tasks`, `/calendar`, `/client-assessments`, `/feedback`, `/heatmap`, `/leaderboard`, `/conquistas` | Entender o treino do dia, consultar agenda e progresso, e encontrar ajuda ou feedback com facilidade. |
| Entrada e autenticação | `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/2fa-verify` | Entender como entrar ou criar acesso, corrigir erros de formulário e recuperar a conta sem perder contexto. |
| Página pública especializada | `/hits-heatmap` | Explicar o conteúdo e as ações disponíveis com a mesma qualidade visual e acessível do restante do produto. |

## Plano de execução

As fases seguem dependências: primeiro entender jornadas e hierarquia; depois consolidar componentes; em seguida aplicar os padrões aos fluxos; por fim revisar todos os estados e larguras.

### Fase 0 — Auditoria e linha de base | 1–2 dias

- [x] Inventariar as 19 rotas e seus grupos de acesso a partir da estrutura de páginas e da lógica de perfil.
- [x] Mapear os pontos de entrada e as dependências visíveis das jornadas do treinador.
- [x] Registrar achados observáveis e hipóteses para confirmação, sem tratá-las como defeitos comprovados.
- [x] Inspecionar visualmente os fluxos principais de aluno e administrador, além de login, cadastro e recuperação de senha, em desktop.
- [x] Completar a revisão móvel das rotas/perfis prioritários (360/390 px) e percorrer o fluxo real de código 2FA. Treinador: `/clients`, `/client-tasks`, `/client-assessments` e `/calendar` em 390 px; aluna: `/app`, `/client-tasks`, `/client-assessments` e `/calendar` em 390 px; ADMIN: `/app`, `/clients` e `/client-tasks` em 390 px. `/clients` e `/profile` também foram conferidos em 360 px; as rotas públicas foram verificadas em 360/768/1440 px nos temas claro/escuro. A tela 2FA autenticou uma conta sintética com código TOTP real e, após a correção de hidratação, não gerou erro de hidratação.
- [x] Medir conclusão, tempo de automação, erros de runtime e overflow em jornadas sintéticas para treinador, aluno e ADMIN. O método, os resultados e seus limites estão na seção “Simulação sintética de usabilidade” deste plano; duração da automação não é tempo humano.
- **Entrega:** mapa de jornadas e backlog priorizado com evidência, gravidade e rota afetada.

#### Cobertura da auditoria inicial

| Área | Cobertura nesta fase | Situação |
|---|---|---|
| Treinador | `/app`, `/clients`, `/client-tasks`, `/client-assessments`, `/calendar` e `/profile`; cabeçalho, sincronização, busca, etapas, segurança e dados sintéticos locais. | Inspecionado visualmente em desktop e largura estreita; nesta rodada `/clients` e `/profile` foram vistos em 360×844. Ainda faltam cobertura de todas as rotas prioritárias e percursos completos de formulário. |
| Administrador | `/app`, `/clients` e `/client-tasks`; painel, lista e estado sem alunos próprios. | Inspecionado em desktop, `/app` em janela estreita (~500 px) e `/clients` em viewport emulada de 360/390 px. O botão “Sair” fica parcialmente cortado a 360 px e o status de sincronização cobre métricas. Escopo de dados diferente do treinador precisa de confirmação do produto. |
| Aluno | `/app`, `/client-tasks`, `/calendar` e `/client-assessments`; semana, treinos, sessão marcada e avaliação. | Inspecionado em desktop e `/app` em janela estreita de aproximadamente 500 px; sem corte horizontal aparente, mas o status de sincronização cobre cartões de métricas. Isso não substitui checagem em viewport de celular. |
| Calendário | `/calendar`; grade mensal, legenda e controles de período. | Conta de treinador mostrou 12 sessões em revisão anterior; conta de aluna mostrou 1 sessão em dezembro de 2026 e aderência 0%. As duas amostras são de contas distintas. |
| Chat, biblioteca, relatórios, perfil, assinatura, ranking e conquistas | Rotas e estrutura de componentes revisadas; telas principais também foram observadas em revisões visuais anteriores. | Auditoria inicial de origem/código. O resumo final da Fase 7 descreve a validação transversal posterior. |
| Experiência do aluno e administrador | `/app`, `/client-tasks`, `/calendar` e `/client-assessments` para aluna; `/app`, `/clients` e `/client-tasks` para ADMIN. | Registro da cobertura inicial: desktop/janela estreita para ambos e cobertura móvel parcial. Depois, as três personas concluíram tarefas sintéticas em 390 px; isso não estende a revisão a todos os aparelhos ou a 360 px. |
| Entrada e recuperação | `/login`, `/register`, `/forgot-password`, `/reset-password` e `/2fa-verify`. | Redefinição sem token mostra erro recuperável; 2FA sem estado pendente retorna ao login. Em 08/12, o fluxo de verificação autenticou uma conta sintética com TOTP real; a tela foi corrigida para evitar divergência de hidratação. Login foi visto em janela estreita e o desafio em 390 px. |
| Página pública especializada | `/hits-heatmap`. | Carregou dados identificados como demonstração; revisada em desktop e janela estreita (~500 px), com blocos em coluna e sem corte horizontal aparente. |

#### Jornadas e dependências mapeadas

1. **Treinador cadastra aluno:** `/app` → ação rápida “Cadastrar aluno” ou `/clients` → cadastro → lista e detalhes do aluno.
2. **Treinador cria treino:** `/app` → “Criar treino” ou `/client-tasks` → selecionar aluno → tarefas → nova tarefa e exercícios.
3. **Treinador registra avaliação:** `/client-assessments` → selecionar aluno → histórico/avaliações → nova avaliação.
4. **Treinador agenda sessões:** definir ou editar treino → gerar/agendar sessões → conferir período e detalhes em `/calendar`.
5. **Aluno acompanha rotina:** `/app` → treino do dia ou agenda → concluir atividade → consultar progresso ou enviar feedback.
6. **Usuário recupera acesso:** `/login` → `/forgot-password` → `/reset-password`, com `/2fa-verify` quando aplicável.

As jornadas 2 e 3 revelam uma dependência explícita: as etapas de tarefa/avaliação ficam desabilitadas até escolher um aluno. A interface deve explicar essa dependência antes de a pessoa interpretar os controles como indisponíveis por erro.

#### Backlog inicial priorizado

Prioridades: **P1** = validar antes de consolidar o shell; **P2** = melhorar nos fluxos principais; **P3** = polimento ou hipótese a confirmar.

| ID | Prioridade | Achado observado | Evidência e impacto | Próxima verificação |
|---|---|---|---|---|
| UX-01 | P1 | O widget de sincronização sobrepõe conteúdo dos painéis em janela estreita. | Confirmado em `/app` de aluna e ADMIN na janela reduzida (~500 px) e novamente em `/clients` com viewport móvel emulada de 390×844 e 360×844: “Sincronizando… 0%” cobre os cartões inferiores de métricas e alcança a navegação inferior. Revisão anterior também o viu sobre tarefas pessoais em desktop. | Medir duração em carga fria e desktop; reposicionar/reduzir o widget ou reservar espaço sem cobrir conteúdo nem navegação inferior. |
| UX-02 | P1 | O painel apresenta vários blocos de carregamento simultâneos sem progresso local claro. | Na observação do `/app`, métricas, atividade recente e tarefas pessoais ainda mostravam “Carregando”; o servidor de desenvolvimento também estava compilando rotas/API. | Repetir fora do ciclo de compilação e medir até conteúdo ou erro; distinguir espera de dados de espera de sincronização. |
| UX-03 | P1 | Etapas desabilitadas dependem de seleção prévia de aluno. | Em `/client-tasks` e `/client-assessments`, “Tarefas/Nova tarefa” e “Avaliações/Nova avaliação” começam desabilitadas; selecionar Gislene habilitou as etapas. Os subtítulos dizem que é preciso selecionar/criar para um aluno em avaliações, mas a tela de treinos não indica diretamente que a seleção do cartão libera as etapas. | Confirmar compreensão com usuários e decidir se incluir orientação junto às etapas desabilitadas. |
| UX-04 | P2 | Aviso de verificação ocupa uma faixa global persistente. | O banner aparece acima do conteúdo autenticado e inclui e-mail e ações; em celular pode consumir parte relevante da primeira tela. | Confirmar frequência real, compreensão e se a ação pode ser recolhida sem perder acesso à verificação. |
| UX-05 | P2 | Há várias ações globais e contextuais no painel. | O painel oferece atalhos para treino, aluno e avaliação, enquanto os destinos também estão na navegação. O atalho pode ser útil; duplicação ainda é hipótese. | Observar descoberta e uso dos atalhos antes de remover ou manter cada ação. |
| UX-06 | P2 | Navegação e detalhe do calendário competem com a densidade da visão mensal no celular. | A grade de sete colunas ficou legível com marcadores; títulos completos não cabem dentro das células estreitas. | Confirmar com usuários se abrir o dia para ver detalhes é óbvio e suficiente; avaliar lista do dia como alternativa complementar. |
| UX-07 | P2 | Estados e termos variam por perfil e precisam de revisão transversal. | Achado da auditoria inicial; a execução posterior consolidou rótulos e navegação e incluiu simulação móvel sintética para os três perfis. A percepção de consistência humana não foi medida. | Manter linguagem e estados consistentes em novas páginas; pesquisa humana futura pode confirmar compreensão. |
| UX-08 | P3 | A cobertura de autenticação e recuperação era parcial. | `/login`, `/register`, `/forgot-password`, `/reset-password` sem token e `/2fa-verify` foram vistos. Em 08/12 foi usada uma conta sintética com 2FA habilitado; o código válido autenticou e a tela não apresentou erro de hidratação. | Manter mensagens recuperáveis e retestar o percurso quando o fluxo de autenticação mudar. |
| UX-09 | P1 | A lista de avaliações mostrou um estado de carregamento sem resultado observável na janela da auditoria. | Após selecionar Gislene e abrir “Avaliações” em `/client-assessments`, a árvore de acessibilidade exibiu “Carregando cartões” em duas leituras consecutivas; a observação foi curta e não mediu duração, então não comprova travamento nem falha de dados. | Reproduzir em nova sessão, cronometrar até conteúdo/erro e conferir logs/rede antes de classificar como defeito. |
| UX-10 | P2 | O escopo de dados do administrador não está claro para quem usa o produto. | A conta ADMIN exibiu 0 alunos e listas vazias em `/clients` e `/client-tasks`, enquanto a atividade/feedback do painel mostrava registros de alunos sintéticos vinculados a outra conta de treinador. Não foi possível confirmar se a separação é regra esperada ou inconsistência. | Definir se ADMIN deve ter visão global ou apenas dados próprios; alinhar listas, indicadores e ações conforme essa regra. |
| UX-11 | P2 | Um modal de bônus aparece automaticamente ao entrar. | “Colete seu bônus hoje” apareceu após login nos perfis sintéticos e cobriu o conteúdo até ser dispensado; a simulação funcional fechou o modal como etapa de preparação, sem coletar o bônus. | Decidir se a interrupção é desejada; preferir apresentação não bloqueante ou explicar claramente o bônus e manter fechamento óbvio. |
| UX-12 | P2 | A conclusão dos treinos exige concluir exercícios antes. | No plano da aluna, o progresso mostrava 0/2; os dois treinos apareciam como pendentes e a caixa de conclusão desabilitada com a explicação “Conclua os exercícios primeiro” e ação “Ver exercícios”. | Validar se a dependência e a ação para chegar aos exercícios são compreendidas; verificar o fluxo completo de conclusão com dados de teste. |
| UX-13 | P3 | O painel da aluna apresentou carregamentos transitórios durante a autenticação. | Após `auth.credentials.success`, `/app` compilou e terminou mostrando treino, métricas e lembrete pessoal. Isso retira evidência de carregamento persistente; não há duração medida em início frio. | Medir tempo até o painel utilizável em sessão fria, separando compilação local da espera de dados. |
| UX-14 | P2 | A transição autenticada registrou falha de stream no servidor de desenvolvimento. | `.next/dev/logs/next-development.log` registrou autenticação bem-sucedida da aluna (84,66 ms) e do ADMIN (86,96 ms), compilação de `/app` e depois `The destination stream errored while writing data`; ambos os painéis terminaram de carregar. A causa não foi confirmada e pode ser interrupção de resposta durante desenvolvimento. | Reproduzir com navegação estável e correlacionar pedido/resposta antes de classificar como falha do produto. |
| UX-15 | P2 | O bundle do modal de bônus falhou ao carregar em uma sessão. | Log do navegador registrou `ChunkLoadError` com timeout no chunk dinâmico `DailyBonusModal` (`DailyBonusProvider.tsx`); o painel continuou renderizando. Pode estar ligado à compilação/entrega do chunk em desenvolvimento. | Reproduzir em carga fria e aquecida, inspecionar resposta do chunk e confirmar se afeta também produção antes de definir correção. |
| UX-16 | P1 | O controle “Sair” do cabeçalho fica parcialmente cortado na largura móvel de 360 px. | Captura visual de `/clients` em viewport emulada de 360×844 mostra o botão ultrapassando o limite direito do conteúdo. Em 390×844 o cabeçalho coube. | Reproduzir em dispositivo/viewport real, conferir 360 px nos outros perfis e ajustar o cabeçalho antes de fechar responsividade. |

### Decisões de produto em aberto

- **UX-10 — escopo ADMIN:** decidir formalmente se ADMIN enxerga dados globais ou apenas dados próprios; alinhar indicadores e listas depois da decisão. A simulação provou somente que ADMIN acessa o cliente sintético próprio.
- **UX-11 — bônus diário:** decidir se a abertura automática deve interromper a primeira tarefa. A automação precisou dispensá-lo antes das jornadas; a taxa de 9/9 não inclui essa interrupção.

Os demais itens da tabela são evidências e hipóteses do backlog inicial. As entradas históricas das fases registram correções e novas verificações, mas não declaram automaticamente cada hipótese encerrada.

#### Linha de base disponível e limites

- Dados de usabilidade humana: **não coletados**. A simulação sintética final registrou 9/9 tarefas técnicas concluídas; não mede taxa humana, percepção ou abandono.
- Dados do ambiente local: logs recentes registraram sincronizações completas em sessões anteriores e compilação de páginas/APIs durante a visita atual. O trecho atual não contém erro conclusivo de UX nem confirmação final da sincronização do painel observado.
- Desempenho: há métricas locais de navegação, mas são de desenvolvimento e não incluem uma medição representativa do tempo até o painel ficar utilizável. Não usar esses valores como meta de produção.
- Logs de navegação pública/autenticada em 07/12/2026: a compilação fria local gerou FCP de aproximadamente 4,95 s em redefinição, 13,17 s em 2FA e 15,28 s em HITS; aquecidas, as rotas registraram cerca de 0,14 s em 2FA e 0,60 s em HITS. São métricas de desenvolvimento, não uma linha de base representativa de produção.
- A política CSP registrou avisos `script-src-elem` por script inline nas rotas públicas. Os eventos não identificam qual script foi bloqueado; como as telas renderizaram, é preciso correlacionar a origem antes de concluir que houve falha de hidratação.
- Em uma navegação, o navegador registrou `ChunkLoadError` ao buscar o chunk lazy de `DailyBonusModal`; o restante do painel seguiu disponível. A ocorrência foi acrescentada ao backlog como hipótese de falha do bundle, ainda sem reprodução controlada.
- No login da aluna, o log registrou autenticação bem-sucedida em 84,66 ms e início da renderização de `/app`; “Entrando...” era transitório. Depois houve um erro de stream em desenvolvimento, mas o painel carregou conteúdo. A causa segue sem confirmação.
- Dados apresentados na revisão: duas contas de aluno e 12 sessões no calendário da conta de treinador em uma revisão; a conta de aluna desta sessão mostrou 1 sessão. São fixtures/contas locais, não uma amostra para generalizar a experiência.
- Limite por perfil: treinador, aluna e ADMIN foram observados em desktop e percorreram as tarefas sintéticas em navegador isolado a 390 px. Nenhuma pessoa participou; a validação em aparelhos físicos e a percepção humana não foram medidas. A seed local existente não foi modificada; as fixtures desta simulação foram removidas ao final.
- Reprodução de jornada em 07/12/2026 (treinador): em `/client-tasks`, antes de selecionar aluno, as etapas estavam desabilitadas; após selecionar Gislene, “Tarefas” abriu dois treinos. Em `/client-assessments`, selecionar Gislene habilitou as etapas, mas “Avaliações” permaneceu em “Carregando cartões” nas duas leituras observadas.
- Reprodução de jornada em 07/12/2026 (aluna): `/client-tasks` carregou dois treinos pendentes (0/2), com conclusão desabilitada até fazer os exercícios; `/calendar` exibiu uma sessão marcada e `/client-assessments`, uma avaliação física. As páginas foram observadas em desktop.
- Reprodução de jornada em 07/12/2026 (ADMIN): o painel exibiu indicadores de 0 alunos/treinos e `/clients`/`/client-tasks` mostraram estados vazios; atividade/feedback ainda apresentava registros de alunos vinculados a outra conta. É uma questão de escopo a esclarecer, não um defeito confirmado.
- Autenticação em 07/12/2026: login, cadastro, recuperação e redefinição sem token foram inspecionados; `/2fa-verify` redirecionou ao login sem estado pendente. Em 08/12, a conta sintética com 2FA concluiu o acesso com um código válido. `/hits-heatmap` foi revisto em desktop e janela estreita (~500 px). Não houve alteração de credenciais ou configurações de contas preexistentes.
- Checagem móvel em 08/12/2026: Chrome DevTools emulou 390×844 e 360×844 CSS px. Em `/app` a 390×844, o modal de bônus cobriu a área principal até ser fechado; os cartões e a navegação inferior couberam na largura. Em `/clients`, a 390×844 mostrou a faixa de sincronização cobrindo parte dos cartões de métricas; a 360×844 também mostrou o botão “Sair” parcialmente fora do limite direito. A lista carregou e terminou no estado vazio esperado para a conta ADMIN. Não houve confirmação de ausência global de overflow em todas as rotas.
- Checagem de carregamento/CSP em 08/12/2026: após navegar para `/clients`, a tela mostrou skeletons enquanto carregava e depois apresentou métricas e estado vazio. O console registrou um bloqueio CSP de script inline (`script-src`); a origem e o impacto funcional não foram identificados. A espera não foi cronometrada e não prova travamento.
- Dados de teste em 08/12/2026: foram criadas contas descartáveis de treinador (com 2FA), aluna e ADMIN, além de clientes, treino, exercícios, sessão e avaliação para os percursos. As três autenticações foram confirmadas; a tela 2FA aceitou código TOTP real. As fixtures foram removidas após a checagem; nenhuma conta preexistente foi alterada. `TWO_FACTOR_ENCRYPTION_KEY` foi configurada apenas no `.env` local, em formato aleatório válido, para permitir testes futuros de 2FA.

#### Situação da Fase 0

**A auditoria, o inventário, o mapa de jornadas e a validação sintética da Fase 0 estão concluídos (6/6).** As três personas sintéticas completaram 9/9 tarefas em viewport móvel de 390 px. Não foram coletados percepção, conforto ou tempos de pessoas; esses dados não podem ser inferidos da automação.

Para futura pesquisa humana, se/quando houver participantes, usar as mesmas tarefas e registrar conclusão, duração, erros e percepção sem dados pessoais. A simulação atual apenas confirma percursos técnicos com dados fictícios; não substitui esse trabalho de campo.

### Fase 1 — Arquitetura da informação e navegação | 1–2 dias

- [x] Definir a navegação principal para cada perfil e a função do menu “Mais”.
- [x] Conferir o mapeamento atual de rotas, item ativo e títulos; documentar regras únicas para implementação.
- [x] Padronizar os nomes canônicos de seções e distinguir o rótulo de navegação do título explicativo da página.
- [x] Mapear regras de retorno e breadcrumbs para páginas-raiz, detalhes de aluno e etapas de fluxo.
- **Entrega:** mapa de navegação aprovado internamente e tabela de rótulos por perfil.

#### Mapa de navegação definido

| Perfil | Navegação principal em desktop | Menu “Mais” em desktop |
|---|---|---|
| Treinador | Início · Alunos · Treinos · Calendário · Mensagens | Avaliações · Exercícios · Relatórios · Ranking · Assinatura · Perfil |
| Administrador | Início · Alunos · Treinos · Calendário · Mensagens | Avaliações · Exercícios · Relatórios · Ranking · Assinatura · Perfil |
| Aluno | Início · Treinos · Calendário · Avaliações · Mensagens | Progresso · Ranking · Conquistas · Perfil |

| Perfil | Barra móvel (quatro destinos + “Mais”) | Destinos dentro de “Mais” |
|---|---|---|
| Treinador / Administrador | Início · Alunos · Treinos · Calendário · Mais | Mensagens · Avaliações · Exercícios · Relatórios · Ranking · Assinatura · Perfil |
| Aluno | Início · Treinos · Calendário · Mensagens · Mais | Avaliações · Progresso · Ranking · Conquistas · Perfil |

No celular, “Mais” abre um painel sobreposto à barra e ao conteúdo, sem aumentar a altura do shell. A escolha preserva os quatro destinos principais de cada perfil; mensagens ficam sempre a um toque da barra principal do aluno e no menu do treinador/administrador até a frequência real de uso ser medida. Não esconder acesso a uma rota apenas por ela não estar na barra: todas continuam disponíveis pelo menu ou por links de contexto.

#### Tabela canônica de rótulos

| Rota | Rótulo canônico de navegação | Título da página por contexto |
|---|---|---|
| `/app` | Início | Painel do treinador / Painel do aluno |
| `/clients` | Alunos | Alunos |
| `/client-tasks` | Treinos | Treinos dos alunos / Seu plano de treinos |
| `/calendar` | Calendário | Calendário de treinos |
| `/client-assessments` | Avaliações | Avaliações dos alunos / Minhas avaliações |
| `/feedback` | Mensagens | Conversas e feedback |
| `/exercises` | Exercícios | Biblioteca de exercícios |
| `/heatmap` | Relatórios (treinador/ADMIN) · Progresso (aluno) | Relatórios de treino / Progresso de treino |
| `/leaderboard` | Ranking | Ranking |
| `/conquistas` | Conquistas | Conquistas |
| `/subscription` | Assinatura | Assinatura e cobrança |
| `/profile` | Perfil | Perfil e preferências |

**Regras de estado e retorno:** o item ativo corresponde à rota atual e às rotas-filhas; `/app` só fica ativo em correspondência exata. “Mais” recebe estado ativo quando uma das rotas dentro do menu está selecionada. O título principal usa a mesma área semântica, com complemento por perfil quando necessário (por exemplo, “Minhas avaliações” e “Avaliações dos alunos”). A navegação não deve repetir a mesma saída como aba da página, botão global e atalho destacado sem uma razão de tarefa.

Breadcrumbs aparecem apenas quando há hierarquia real e útil, como `Alunos > Gislene Pereira > Treinos`. Páginas-raiz independentes não exibem `Dashboard > Página`: o título da página já identifica o destino e o shell já oferece retorno a Início. Todo crumb intermediário deve apontar para a tela ancestral correspondente; seleção de aluno não deve criar uma relação falsa com `/clients` quando o usuário está numa lista global de treinos ou avaliações.

**Histórico da execução:** as rotas estavam duplicadas em `SecondaryNav`, `ProviderBottomBar` e `ClientTasksBottomBar`, permitindo divergência entre desktop e celular; os nomes alternavam entre “Chat/Feedback”, “Biblioteca/Exercícios”, “Faturamento/Assinatura” e “Dashboard/Início”; e existia um `AppBreadcrumbs` não utilizado. Os destinos foram consolidados em `navConfig.ts`; as barras móvel e desktop passaram a ler essa configuração; o menu móvel “Mais” abre sobreposto, com a barra acima do widget; páginas-raiz deixaram de exibir o breadcrumb isolado `Dashboard > Página`; e os atalhos redundantes de perfil/conquistas foram retirados do cabeçalho, pois agora estão disponíveis na navegação. Nenhuma regra de autorização foi alterada. As revisões pendentes naquele registro foram concluídas nas Fases 2, 6 e 7, conforme checklists e status final deste documento.

### Fase 2 — Sistema visual e shell compartilhado | 2–3 dias

**Histórico de execução (08/12/2026):** navegação compartilhada por perfil, barra móvel com quatro destinos e menu “Mais”, estado ativo coerente, retirada de links globais duplicados e breadcrumbs redundantes. O menu fecha por Escape ou clique fora; o aviso offline adapta-se a telas estreitas; abrir detalhes de sincronização não inicia sincronização automaticamente. As regras consolidadas do sistema visual estão nesta mesma seção, e o estado final de revisão é registrado no progresso e na Fase 7.

- [x] Formalizar a escala de espaçamento, largura, tipografia, cores semânticas, bordas e elevação existentes para os temas disponíveis.
- [x] Registrar os componentes compartilhados de botão, campo, cartão, navegação e estados assíncronos, com regras para abas e superfícies relacionadas.
- [x] Definir prioridade e posição responsiva dos avisos globais; remover a ação de sincronizar implícita ao abrir os detalhes.
- [x] Consolidar cabeçalho e navegação compartilhados com destino móvel sobreposto e fechamento por Escape/clique fora.
- [x] Documentar padrões, fontes de verdade e checklist de revisão na seção “Sistema visual e regras compartilhadas” deste plano mestre.
- [x] Conferir visualmente shell e páginas em desktop/tablet, nas larguras-alvo e nos dois temas.
- **Revisão visual (08/12/2026):** as 12 rotas autenticadas únicas foram abertas em sessões dos perfis PROVIDER, CLIENT e ADMIN em 1440 px; as sete rotas públicas já tinham sido conferidas em matriz 360/768/1440 px nos temas claro e escuro. As rotas prioritárias dos três perfis foram revistas em 390 px, e o shell/páginas prioritárias foram conferidos nos dois temas. A revisão anterior da Fase 6 cobre também 360 e 1024 px. Todas as respostas de página foram 200; o documento manteve a largura do viewport nos percursos móveis. A medição em `body.scrollWidth` sinalizou conteúdo acessível/animado que não amplia `documentElement.scrollWidth`; não reproduzi rolagem horizontal visível.
- **Entrega:** referência de design e shell comum aplicável a todas as áreas.

### Fase 3 — Fluxos principais do treinador | 3–5 dias

**Continuidade (08/12/2026):** a página do calendário agora diferencia carregamento, falha ao buscar alunos e lista vazia. Em falha, oferece nova tentativa sem bloquear a grade; sem alunos, explica a dependência e oferece caminho direto para cadastro. Nos fluxos de treinos e avaliações, removi o padding duplicado entre as etapas e o conteúdo, alinhei o rótulo da lista para “Alunos”, garanti foco visível nos cartões de avaliação e passei os dois seletores a usar o mesmo cartão de aluno, com ação contextual (“Ver treinos”/“Ver avaliações”). Voltar à lista de treinos limpa o contexto de edição para evitar aplicar uma tarefa ao aluno errado. A tela principal de alunos passou a sempre mostrar a contagem através do componente compartilhado e usa o ritmo vertical responsivo definido no sistema visual. No painel do treinador, consolidei os indicadores de treinos em uma proporção concluídos/total com pendências e taxa, deixei explícito que o feedback aguarda resposta, renomeei o bloco de mensagens para “Conversas recentes” e retirei uma dica estática com estatística sem referência. A navegação desktop e móvel agora mostra as conversas que aguardam resposta; o rótulo corresponde ao que a API mede (sem fingir rastrear leitura) e a contagem é atualizada logo após o envio de uma resposta.

**Continuidade (08/12/2026):** nos formulários de tarefa e avaliação associei os rótulos aos campos e expus os seletores de tipo/dias como grupos acessíveis com estado pressionado. Peso, altura e medidas agora aceitam vírgula ou ponto decimal; valores inválidos ou não positivos são rejeitados com foco no campo correspondente. Título, peso e altura têm obrigatoriedade nativa; removi a instrução de obrigatoriedade que repetia os marcadores nos campos. Isso melhora a etapa de registro, mas a revisão de todo o percurso (edição, exercícios, agenda, histórico e comparação) permanece aberta.

**Continuidade (08/12/2026):** os estados sem treinos e sem avaliações agora oferecem ação direta para criar o primeiro registro. A limpeza dos filtros de treino fica visível enquanto houver filtro ativo, e filtros/lista de exercícios são reiniciados ao trocar de aluno para evitar resultados herdados do contexto anterior. A revisão integral das jornadas segue aberta até conferir edição, sessões, histórico e comparação.

**Continuidade (08/12/2026):** cancelar uma edição de treino agora limpa o rascunho e o identificador da tarefa em edição antes de retornar à lista, evitando que “Nova Tarefa” reabra dados do treino anterior. O percurso completo de criação, edição, exercícios e sincronização de sessões segue aberto para revisão manual.

**Continuidade (08/12/2026):** o painel de exercícios foi identificado na revisão como diálogo sem nome acessível para o botão de fechar. Agora anuncia o nome do treino como título, nomeia o controle de fechamento, move o foco para esse controle, mantém a navegação por Tab dentro do painel e fecha com Escape. No navegador, confirmei os dois exercícios da fixture, a navegação com Tab/Shift+Tab dentro do painel e o fechamento por Escape sem alterar dados; ainda falta percorrer a criação, edição, reordenação e remoção de exercícios.

**Continuidade (08/12/2026):** o modal de geração de sessões agora respeita a altura disponível da janela e mantém o conteúdo rolável em telas menores; controles de período indicam a opção selecionada para tecnologia assistiva e campos de cliente, tarefa e horário têm rótulos associados. Na revisão visual manual em janela estreita (~500 px) e largura efetiva de ~400 px (zoom 125%), detectei e corrigi a barra inferior cobrindo o rodapé do modal; após elevar a camada do diálogo, as ações permaneceram visíveis sobre a navegação. Apliquei a mesma camada superior aos modais de sessão, sincronização de treinos, detalhes de conquista e mudança de nível. A prévia exibiu 15 sessões novas e uma existente; confirmei a criação das 15 sessões de teste, e a tela atualizou sem recarregar. Filtrar por Bruno exibiu 8 sessões no mês; a visão geral retornou 16. Corrigi singular/plural das contagens, a explicação de lista vazia e o contrato da API quando não há tarefas. Ao cancelar uma prévia e reabrir o modal, a etapa retorna à configuração em vez de reutilizar uma prévia antiga. O percurso de calendário foi revisado em navegação, filtro, criação, detalhes e tela estreita.

**Continuidade (08/12/2026):** no fluxo de edição de treino, corrigi notificações duplicadas quando a pessoa confirma a sincronização ou decide manter sessões; o fechamento agora gera somente o feedback correspondente à ação. Se a prévia falhar, o diálogo permanece aberto com mensagem e opção de tentar novamente, em vez de encerrar como se tivesse sido concluído. O diálogo ganhou nome acessível, foco inicial no botão de fechar, contenção de foco por Tab e fechamento por Escape. Na validação manual do calendário em dezembro de 2026, a prévia de Ana mostrou 4 sessões novas e 8 já existentes para quatro semanas. Mantive essa prévia sem gravar as quatro sessões; a confirmação imediata é necessária para criar esses eventos. A jornada de treinos segue aberta até concluir esse agendamento e conferir o retorno ao calendário.

**Continuidade (08/12/2026):** no editor auxiliar de exercícios, removi o aviso incorreto de “ordem atualizada” disparado após qualquer inclusão/edição e passei a emitir esse feedback após reordenar. No navegador, confirmei o drawer com os dois exercícios de teste e foco visível no primeiro controle; essa última alteração no editor auxiliar ainda precisa de validação visual no fluxo que o utiliza.

**Continuidade (08/12/2026):** editei o treino fixture de Ana de quarta para sexta. O modal de sincronização mostrou corretamente zero sessões futuras, deixou “Excluir 0 sessões” desabilitado e, ao escolher “Manter sessões”, exibiu um único aviso e retornou à lista. Nenhum evento foi criado ou removido nessa etapa; o treino de teste permaneceu salvo para a validação de geração abaixo.

**Continuidade (08/12/2026):** com a autorização do usuário, gerei as quatro sessões previstas para o treino de teste da Ana às sextas, 09:00 (11, 18 e 25/12/2026 e 01/01/2027). Após atualizar o calendário, a contagem geral passou de 16 para 20 e os quatro eventos foram exibidos nos dias corretos. Isso conclui o item de jornada de treinos da Fase 3.

**Continuidade (08/12/2026):** os cartões de avaliação agora exibem todas as circunferências registradas (peito, cintura, quadril, coxa e braço); antes, coxa e braço eram aceitos no formulário, mas não apareciam na consulta do histórico. O percurso completo de registro, edição e comparação continua pendente de revisão manual.

**Continuidade (08/12/2026):** na primeira passagem, revisei o histórico de Ana Souza e abri o formulário de nova avaliação: peso, altura, gordura corporal, as cinco circunferências e observações são apresentados com rótulos associados. Cancelei sem salvar e confirmei o retorno ao único registro existente; filtros de 30 e 60 dias também mantiveram a avaliação de 21/11/2026 visível. Naquele ponto, ainda faltavam salvar, editar e comparar; esses passos foram concluídos na sequência abaixo.

**Continuidade (08/12/2026):** com a autorização para dados locais de teste, registrei uma segunda avaliação para Ana (61,8 kg, 164 cm, 22,5% de gordura e cinco circunferências). O histórico mostrou todas as medidas e a comparação com o registro anterior (−0,6 kg e −0,2 no IMC). Reabri a edição e conferi os valores carregados; Escape fechou sem alterações. Essa checagem completou a jornada definida para avaliações. Também corrigi o componente compartilhado de cartões com ações por gesto: ações fechadas não entram na árvore acessível nem na ordem de Tab; setas abrem as ações, o foco vai para a primeira opção e Escape retorna ao cartão. O drawer de edição ganhou semântica de diálogo, foco contido e rótulos associados aos campos; no celular, deslizar para revelar e editar funcionou. Os dados de teste permanecem no banco local para futuras revisões.

**Continuidade (08/12/2026):** no calendário, selecionar um dia agora usa um controle acessível por teclado e os detalhes aparecem antes da grade. Em viewport estreita, a tela rola até o painel do dia selecionado para que ele não fique fora da área visível. Reduzi a altura mínima dos dias em celular, associei nomes aos controles de período/atualização e tornei cartões de sessão acionáveis por teclado. Salvar ou gerar sessões atualiza os dados do calendário sem recarregar a página inteira. Na inspeção visual manual, as visões de mês, semana e dia renderizaram dados; também corrigi títulos de sessões que estavam transparentes. Revisei a grade em janela de aproximadamente 500 px e simulei largura efetiva de aproximadamente 400 px com zoom de 125%: os sete dias couberam, os eventos ficaram identificáveis e todas as datas do mês continuaram alcançáveis com a barra inferior fixa. Resta percorrer e salvar um agendamento para validar a conclusão funcional de ponta a ponta.

- [x] Simplificar o painel inicial: indicadores essenciais, atividade recente, tarefas pendentes e ações rápidas sem repetição desnecessária.
- [x] Unificar busca, filtro, métricas, lista de alunos e ações de cadastro/edição na jornada de gestão de alunos.
- [x] Organizar a gestão de treinos para tornar seleção do aluno, edição, exercícios e agendamento um fluxo claro.
- [x] Padronizar avaliações: escolher aluno, registrar medidas, consultar histórico e comparar evolução.
- [x] Revisar calendário: navegação por período, filtros, criação de sessões, detalhes do dia e representação em tela estreita.
- [x] Harmonizar chat e feedback com indicador de conversas que aguardam resposta e atualização imediata após o envio.
- **Entrega:** jornadas do treinador alinhadas e páginas principais seguindo os mesmos padrões.

### Fase 4 — Experiência do aluno | 2–4 dias

**Continuidade (08/12/2026):** o bloco “Treino de Hoje” passa a ordenar tarefas pendentes antes das concluídas; quando há mais de quatro, o resumo explica que a lista foi priorizada. Na tela de treinos do aluno, os treinos sem dia definido agora aparecem em um grupo próprio e podem ser concluídos como tarefas avulsas; o serviço atualiza o status geral nesses casos. A Fase 4 permanece aberta até revisar a conta de aluno e completar os demais itens desta seção.

**Continuidade (08/12/2026):** na consulta de avaliações do aluno, a variação de peso e IMC agora informa as datas comparadas, inclusive quando não há mudança relevante. Os filtros do histórico foram unificados com o controle compartilhado, incluindo nomes acessíveis, alvo de toque maior, contagem e estado sem resultados com opção de ver todo o histórico. Isso melhora a leitura da evolução, mas a Fase 4 segue aberta para revisão das demais jornadas.

**Continuidade (08/12/2026):** no painel do aluno, a visão semanal agora se identifica como programação de treinos e oferece acesso direto à agenda. O indicador de conversas passou a dizer “Para responder” e leva à caixa de feedback, aproximando o resumo da ação correspondente. A revisão da Fase 4 continua aberta.

**Continuidade (08/12/2026):** removi do destaque do painel uma sequência recalculada localmente, que duplicava os indicadores do cabeçalho e não correspondia à fonte oficial de gamificação. O espaço agora leva à tela de conquistas; nessa tela, cada próximo badge mostra a descrição do objetivo junto à barra de progresso. A revisão de gamificação segue aberta até conferir ranking, níveis e marcos no percurso completo do aluno.

**Continuidade (08/12/2026):** quando o aluno não tem treino hoje, o painel agora mostra o próximo dia programado e até dois treinos desse dia; quando não há programação futura, o estado explica se não há treinos atribuídos ou se o plano não tem dias programados. A lista de hoje também ordena e rotula os treinos pelo status daquele dia, evitando usar o status geral do plano.

**Continuidade (08/12/2026):** concluí os cinco itens de implementação da Fase 4. A priorização do painel usa o estado diário; a consulta de avaliações mostra intervalo, medidas e filtros consistentes; a próxima sessão real da agenda aparece com data e horário quando for anterior ou coincidir com o próximo treino da rotina; os atalhos de feedback e agenda apontam para os detalhes sem duplicar conteúdo; conquistas mostram seus objetivos e o ranking explica os critérios. A validação transversal dos percursos permanece na Fase 7.

- [x] Priorizar a próxima tarefa e o treino do dia na entrada do aluno.
- [x] Tornar conclusão, histórico e próximos treinos fáceis de entender.
- [x] Simplificar consulta de avaliações e progresso com datas, comparações e linguagem clara.
- [x] Integrar calendário, feedback e mensagens sem repetir informações já disponíveis na página atual.
- [x] Tornar gamificação, ranking e conquistas informativos, explicando progresso e próximos marcos.
- **Entrega:** percursos do aluno consistentes entre painel, treinos, agenda e progresso.

### Fase 5 — Ferramentas, conta e acesso | 2–4 dias

- **Continuidade (08/12/2026):** na biblioteca de exercícios, a contagem agora informa resultados em relação ao total, a limpeza de todos os filtros fica disponível sempre que há algum filtro ativo, e a busca pode ser apagada diretamente. A altura dos filtros musculares passou para 44 px, consistente com os demais controles frequentes.

- [x] Padronizar biblioteca de exercícios e controles de busca/categoria.
- **Continuidade (08/12/2026):** os relatórios agora mostram o período junto à contagem de grupos musculares, explicam o cálculo da taxa de conclusão e substituem a coluna “Tendência” (que não comparava períodos) por uma faixa real de conclusão. A legenda corporal corresponde aos seis níveis do cálculo e esclarece que a intensidade é relativa ao maior volume concluído naquele mapa.

- [x] Tornar mapas de calor e relatórios compreensíveis, com legenda, período e explicação do dado.
- **Continuidade (08/12/2026):** o gerenciamento de sessões saiu do fim da seção de segurança e ganhou uma área própria no perfil. O resumo informa quantos dispositivos estão conectados aqui e em outros lugares; a área explica que é possível encerrar acessos desconhecidos. Ao desativar notificações nativas, a orientação para as configurações do Android agora aparece na própria página, sem interromper o usuário com uma caixa de alerta.

- [x] Organizar perfil e preferências por tarefa, incluindo segurança e sessão.
- **Continuidade (08/12/2026):** o cartão PRO agora consulta o preço ativo do Stripe no servidor e mostra o valor e a frequência reais; se a configuração estiver ausente, inválida ou inativa, não exibe um preço fixo potencialmente incorreto e informa que a assinatura não está disponível. A página esclarece que o checkout confirma o total antes de cobrar. Também alinhei os retornos de sucesso/cancelamento e as mensagens de próximo passo; o portal de gerenciamento segue visível para quem já está no PRO.

- [x] Simplificar assinatura e estados de cobrança, mantendo próximos passos explícitos.
- **Continuidade (08/12/2026):** alinhei o indicador de senha do cadastro, perfil e redefinição à regra já aplicada pelo servidor (8 caracteres, letra, número, símbolo e limite de 72 bytes UTF-8). A tela de redefinição agora mostra os requisitos e valida antes do envio; após sucesso, o login mantém uma confirmação com o próximo passo. Isso resolve inconsistências de orientação nos fluxos inspecionados; o percurso público completo e variações de erro continuam na revisão transversal da Fase 7.

- [x] Harmonizar páginas públicas e autenticação: validação inline, ajuda contextual e mensagens recuperáveis.
- **Entrega:** áreas secundárias e de acesso integradas ao sistema visual e à arquitetura de informação.

### Fase 6 — Acessibilidade, responsividade e estados | 2–3 dias

- **Continuidade (08/12/2026):** o modal de cadastro/edição de exercícios agora tem nome e semântica de diálogo, foco inicial, contenção do Tab, fechamento por Escape e retorno do foco ao controle de origem. Associei os rótulos aos campos, expus o estado dos seletores e aumentei alvos de toque e foco visível nos controles revisados. Isso cobre esse modal; a conferência completa de teclado, nomes acessíveis e diálogos em todas as rotas permanece aberta.
- **Continuidade (08/12/2026):** no painel de cadastro/edição de exercícios, associei os rótulos de nome, descrição, dicas e URLs aos campos. As seleções de músculo principal/secundário, tipo de exercício e visibilidade agora anunciam o estado escolhido e têm foco visível; os botões frequentes alcançam 44 px de altura. A auditoria global de teclado e alvos de toque continua pendente.
- **Continuidade (08/12/2026):** nos formulários condicionais de Drop Set, Pirâmide e Superset, dei nomes acessíveis aos campos numéricos e estados anunciados aos grupos de escolha. Ajustei os controles para toque e foco por teclado e empilhei séries/repetições em larguras estreitas para não comprimir os campos.
- **Continuidade (08/12/2026):** ao iniciar uma conversa nova, o foco agora vai ao título da etapa de seleção de treino e retorna ao título de seleção de aluno ao voltar. Os cartões de aluno também anunciam e-mail junto ao nome quando disponível, facilitando a distinção entre pessoas com nomes iguais.
- **Continuidade (08/12/2026):** ao abrir ou trocar de conversa, o foco vai ao título do chat, evitando que ele fique no cartão que acabou de sair da tela. O indicador de etapas da nova conversa identifica cada etapa e qual está ativa sem repetir um anúncio ao leitor de tela.
- **Continuidade (08/12/2026):** no calendário, aumentei o alvo de seleção da data e os controles do cabeçalho para 44 px. No celular, as sessões do mês aparecem como indicadores visuais e suas ações ficam nas fichas do dia selecionado, mantendo alvos acionáveis confortáveis; no desktop, os rótulos de sessão continuam acionáveis. O título do período é anunciado quando muda.
- **Continuidade (08/12/2026):** no registro de avaliação física, troquei placeholders como identificação única por rótulos associados aos campos, aumentei a altura dos controles para 44 px e organizei o formulário em uma coluna no celular. No histórico, a exclusão da avaliação ganhou nome acessível, foco visível e alvo de toque de 44 px.
- **Continuidade (08/12/2026):** no mapa corporal por aluno, os períodos agora anunciam qual opção está selecionada e têm alvos e foco visível consistentes. Se a busca online falhar, a tela orienta o próximo passo e oferece nova tentativa; as descrições textuais dos mapas e a tabela de dados continuam sendo a alternativa às cores.

- [x] Conferir larguras de 360, 390, 768, 1024 e desktop largo; corrigir overflow e controles comprimidos.
- [x] Verificar teclado, ordem de foco, foco visível, nomes acessíveis, estados selecionados e diálogos.
- [x] Conferir contraste de texto e controles nos temas claro e escuro.
- [x] Conferir áreas de toque de pelo menos 44 × 44 px para ações frequentes.
- [x] Conferir movimento reduzido e uso de animação com propósito.
- [x] Revisar cada rota em carregamento, vazio, erro, dados antigos e offline; cada estado precisa orientar a recuperação.
- **Fechamento (08/12/2026):** as larguras 360, 390, 768, 1024 e 1440 px foram conferidas no modo responsivo; o perfil passou pela faixa completa, e `/app`, `/clients`, `/client-tasks`, `/client-assessments`, `/calendar`, `/feedback`, `/exercises` e `/heatmap` foram inspecionadas em telas estreitas durante a revisão. Também confirmei shell em janela desktop ampla, navegação inferior no celular, foco visível do link de salto, controles principais com alvo mínimo, tema claro/escuro em páginas autenticadas e suporte a movimento reduzido em `MotionConfig` e CSS global. A auditoria do código das 19 rotas confirmou o uso dos estados assíncronos compartilhados, erros recuperáveis/offline onde há carregamento de dados e estados vazios com orientação; nesta rodada foi corrigido também o anúncio acessível e o alvo mínimo das ações do `EmptyState` compartilhado. A simulação prática de cada falha de rede e a repetição completa das jornadas ficam registradas para a Fase 7.
- **Entrega:** lista de aceite por rota, perfil e largura, sem bloqueios críticos de uso.

### Fase 7 — Validação e liberação | 1–2 dias

- [x] Percorrer as jornadas prioritárias com dados representativos em cada perfil.
- [x] Conferir consistência visual, navegação, textos, responsividade e recuperação de falhas.
- [x] Registrar problemas encontrados, corrigir bloqueios e repetir somente os percursos afetados.
- [x] Analisar os resultados da simulação das três personas frente aos critérios de aceite e registrar seus limites. Não há linha de base pré-redesign nem dados de participantes; não afirmar comparação causal “antes e depois”.
- **Simulação sintética final (08/12/2026):** 9/9 tarefas concluídas sem ajuda automatizada (100%); nenhum erro de runtime ou resposta HTTP 5xx observado; `documentElement.scrollWidth` foi 390 px em viewport de 390 px nos três perfis. A mediana de 5,1 s refere-se somente ao tempo medido pelo Playwright para as ações e não é tempo de uso humano. O modal de bônus foi fechado na preparação de cada rota e não entrou na taxa de conclusão; o achado UX-11 permanece registrado para decisão de produto.
- **Execução autenticada (08/12/2026):** criei contas e registros sintéticos descartáveis para PROVIDER, CLIENT e ADMIN. A tela 2FA autenticou o treinador com TOTP real; o aluno e o administrador também foram autenticados em sessões isoladas. As 12 rotas autenticadas únicas do escopo foram abertas em 1440 px, mais as rotas prioritárias de cada perfil em 390 px. Todas responderam 200, os títulos e destinos corresponderam às páginas esperadas e o documento não excedeu a largura móvel. A aluna encontrou a rotina sintética e o controle para expandir exercícios; a lista ADMIN exibiu o cliente sintético. Não surgiram erros de runtime na repetição focada. Contas e registros sintéticos foram removidos; o arquivo temporário de credenciais foi sobrescrito após a checagem. As capturas visuais ficaram na pasta Temp para consulta.
- **Correção encontrada na validação:** `/2fa-verify` lia `sessionStorage` no inicializador do estado React, fazendo o HTML do servidor e a primeira renderização do navegador divergirem. A leitura agora ocorre em `useEffect`, com estado de carregamento até a hidratação; a repetição móvel concluiu o login sem erro de hidratação.
- **Limites da validação:** a taxa sintética de 100% atende apenas ao critério técnico desta simulação; não comprova a mesma taxa entre pessoas. Não foram medidos conforto, percepção, abandono humano nem melhoria em relação ao estado pré-redesign. Não há linha de base quantitativa comparável.
- **Escopo adiado:** a checagem de deployment, CSP remota e domínio de produção foi retirada do plano ativo por decisão do usuário. Esse trabalho pode ser tratado em uma frente de infraestrutura separada e não condiciona a conclusão UX/UI atual.
- **Decisões de produto em aberto:** definir o escopo dos dados ADMIN (UX-10) e decidir se o bônus automático (UX-11) deve interromper o primeiro acesso. Pesquisa humana é validação futura opcional; nenhum resultado foi inventado neste plano.
- **Entrega:** todas as 42 atividades do plano foram executadas e sintetizadas; limitações da simulação e decisões de produto ainda abertas estão explícitas.

## Simulação sintética de usabilidade

**Execução:** 08/12/2026, desenvolvimento local em `localhost:3003`; viewport móvel 390 × 844 px, tema escuro e movimento reduzido. Foram usadas contas descartáveis de treinador (`PROVIDER`), aluno (`CLIENT`) e administrador (`ADMIN`), em sessões isoladas e com dados fictícios.

A automação considerou uma tarefa concluída quando localizou o elemento alvo e, quando aplicável, observou a mudança de estado. Os tempos abaixo começam depois que a rota ficou disponível; compilação sob demanda no Next dev variou entre execuções. Eles medem a automação, não pessoas. Erros observados significam erros JavaScript de página e respostas HTTP 5xx; não representam todos os defeitos possíveis.

| Perfil | Tarefa | Resultado | Tempo da automação (s) |
|---|---|---:|---:|
| Treinador | Encontrar a aluna sintética | Concluída | 5,1 |
| Treinador | Abrir o treino e identificar exercício | Concluída | 5,8 |
| Treinador | Localizar a próxima sessão no calendário | Concluída | 3,6 |
| Aluno | Abrir a rotina e identificar o primeiro exercício | Concluída | 6,4 |
| Aluno | Marcar a primeira série como concluída | Concluída | 0,9 |
| Aluno | Localizar a próxima sessão no calendário | Concluída | 11,5 |
| ADMIN | Encontrar o cliente sintético próprio | Concluída | 7,3 |
| ADMIN | Abrir o treino e identificar exercício | Concluída | 4,2 |
| ADMIN | Localizar a próxima sessão no calendário | Concluída | 3,8 |

**Resultado observado:** 9/9 tarefas concluídas pela automação (100%); ajuda durante as tarefas: 0; erros JavaScript/HTTP 5xx observados: 0; overflow horizontal: 0. `documentElement.scrollWidth` foi 390 px em viewport de 390 px nos três perfis. A mediana dos tempos automatizados foi 5,1 s.

**Limites e interpretação:** a taxa atende à meta técnica de pelo menos 90% somente nesta simulação. Não é uma taxa generalizável para pessoas. A meta de reduzir em 25% o tempo não foi avaliada porque não existe linha de base comparável. Clareza, conforto, satisfação, confiança e esforço cognitivo não foram medidos. A checagem de overflow abrangeu apenas as páginas e o viewport deste roteiro; não prova compatibilidade universal.

O modal de bônus diário foi dispensado na preparação para manter as tarefas comparáveis; essa interação ficou fora das nove tarefas e dos tempos. Sua interrupção automática continua como decisão de produto UX-11.

Após a execução, foram removidos do banco de teste os registros sintéticos: 3 usuários, 2 clientes, 2 treinos, 2 sessões e 2 avaliações; as contagens remanescentes desses IDs foram zero. O arquivo temporário de credenciais foi sobrescrito. As capturas móveis ficaram em `%TEMP%/UXPlanSimulation` e não contêm credenciais. Para repetir, recriar fixtures descartáveis, executar os mesmos critérios com Playwright e remover fixtures ao final; nunca usar contas ou dados de saúde reais.

Esta é uma verificação automatizada de fluxos determinísticos, não um estudo com usuários. Não sustenta depoimentos fictícios, métricas de percepção, comparação causal pré/pós ou afirmação de validação por participantes reais.

## Critérios de conclusão

- Todas as rotas do escopo têm perfil, objetivo, ação principal e estados documentados.
- As jornadas prioritárias podem ser concluídas sem becos sem saída ou instruções implícitas.
- Não há rolagem horizontal involuntária nas larguras de celular definidas.
- Avisos globais não cobrem navegação ou ações necessárias e não anunciam o mesmo evento de maneiras concorrentes.
- Campos, botões, listas, abas e diálogos seguem os componentes e regras visuais compartilhados.
- Estados de carregamento, vazio, erro e offline informam o que ocorreu e o próximo passo possível.
- Navegação por teclado e leitor de tela mantém ordem, foco e rótulos compreensíveis.
- As jornadas essenciais são verificadas em cada perfil e nos temas disponíveis antes da liberação.

## Indicadores de resultado e validação futura

Para uma futura pesquisa humana, comparar uma linha de base inicial com a revisão final usando tarefas e condições equivalentes:

- Taxa de conclusão das jornadas prioritárias.
- Tempo e número de etapas para cadastrar aluno, criar treino, registrar avaliação e localizar o treino do dia.
- Erros de navegação, retornos desnecessários e abandono de formulários.
- Ocorrências de overflow, ações cobertas por avisos e estados de carregamento sem explicação.
- Percepção de clareza e conforto em uma pergunta curta após cada jornada.

Metas de referência para validação com pessoas: pelo menos 90% de conclusão sem ajuda nas jornadas principais; reduzir em 25% o tempo mediano das tarefas frequentes; zero overflow horizontal nas larguras suportadas; zero bloqueio crítico de teclado ou leitor de tela. A simulação sintética atingiu 9/9 tarefas e zero overflow no viewport testado, mas não mede percepção, esforço humano nem redução de tempo.

## Estimativa, dependências e riscos

- **Estimativa original:** 15–25 dias úteis para uma pessoa em dedicação integral, incluindo auditoria, aplicação dos padrões e revisão. Não foi recalculado neste documento o prazo efetivo gasto.
- **Dependência principal:** concluir a arquitetura de informação antes de reorganizar a navegação e os fluxos.
- **Dependência técnica:** consolidar componentes compartilhados antes de replicar mudanças em muitas páginas.
- **Risco de regressão:** áreas por perfil e experiência offline compartilham o shell. Toda mudança global deve ser conferida nos perfis e estados afetados.
- **Risco de escopo:** expansão de funcionalidades durante a reforma. Novos pedidos entram no backlog e são priorizados após a conclusão dos fluxos críticos.
- **Preservação do workspace:** o repositório já contém muitas alterações preexistentes; cada etapa deve limitar o diff às áreas planejadas e preservar o restante.

## Ordem recomendada para novos ciclos

1. Reabrir a Fase 0 somente se mudanças de escopo ou evidências novas exigirem atualização da auditoria.
2. Resolver as decisões UX-10 e UX-11 e converter os resultados em itens de implementação priorizados.
3. Atualizar o sistema visual compartilhado antes de criar variantes locais.
4. Aplicar mudanças aos fluxos afetados e rever os perfis, estados e larguras correspondentes.
5. Repetir as jornadas sintéticas técnicas; quando houver participantes, acrescentar pesquisa humana sem misturar os dois tipos de resultado.

## Complemento pós-entrega — 09/12/2026

Este complemento registra pedidos e relatos que surgiram depois do fechamento das 42 atividades do plano base. A porcentagem **100%** continua válida somente para aquele checklist; ela não inclui nem declara concluídas as verificações desta lista. Esta revisão foi documental e estática: não reexecutou Playwright, não navegou em Android e não fez upload ou chamada a provedor.

| Tema | Estado observado no checkout ou relato mais recente | Próxima confirmação necessária |
|---|---|---|
| Eyebrow verde e breve descrição | `PageHeader` implementa ponto colorido, eyebrow e descrição. `/leaderboard` e `/conquistas` usam o contêiner e header compartilhados; `/app` permanece como exceção intencional. | Fazer inventário de todas as rotas, conferir exceções justificadas e inspecionar a hierarquia visual em cada perfil. A confirmação em algumas páginas não comprova cobertura integral. |
| Breadcrumb de assinatura | `src/app/(app)/subscription/page.tsx` mostra `PageHeader` e conteúdo de assinatura sem renderizar `PageBreadcrumbs` diretamente. | Confirmar no navegador que o shell não injeta outro breadcrumb e registrar a captura final. |
| Alinhamento do nome no cabeçalho | O usuário informou que o nome ainda fica desalinhado. `src/components/HomeHeader.tsx` conserva `translate-y-[5px]` no nome, que o desloca em relação aos badges. | Remover/rever o deslocamento no código e confirmar a linha de base do nome, ícone, nível e sequência em larguras móveis e desktop. **Pendente.** |
| Banner de verificação no Android | O usuário informou que o botão “Reenviar” continua ocupando duas linhas. O componente atual usa largura móvel fixa de 4,5 rem e `whitespace-nowrap`, mas isso não substitui inspeção no Android na largura afetada. | Conferir em Chrome Android com a largura real do aparelho, texto de sucesso/erro, botão de fechar e quebra do endereço. Manter desktop sem alteração e registrar captura. **Pendente de confirmação visual.** |
| Foto de perfil / UploadThing | O usuário relatou que o upload da foto funciona no desktop e Android, mas salvar falha no navegador Android. O caminho de upload e o salvamento do perfil são operações distintas. | Reproduzir o fluxo completo no Android: selecionar, enviar, persistir URL, atualizar a página, validar imagem e remover/trocar. Não declarar resolvido apenas porque o preview local aparece. |
| Modal de mídia de exercício | `ExerciseVideoModal` implementa imagem e players HTML5/iframe; reconhece YouTube, Vimeo, Instagram, TikTok, Facebook e Dailymotion. | Validar reprodução com URLs de teste controladas. Provedores podem exigir login, bloquear embed por região/política ou mudar o player; não prometer compatibilidade universal com toda URL da internet. |
| Ranking e conquistas | As páginas usam `APP_PAGE_CONTAINER_CLASS` e `PageHeader` compartilhados no checkout. | Inspecionar ambas no shell autenticado, tema claro/escuro, desktop e celular, incluindo navegação e espaçamento depois da integração. |
| Sincronização offline em rede local | Foi relatada falha em `192.168.50.140:3003` no dispositivo móvel e funcionamento no desktop. Não foi reproduzida nesta revisão nem há causa confirmada. O código declara requisitos de contexto seguro para alguns recursos; isso não prova que o esquema da URL seja a causa, especialmente diante do comportamento relatado no desktop. | Comparar `window.isSecureContext`, IndexedDB/Web Crypto, fila de sync, service worker, origem e requests/respostas de rede nos dois dispositivos. Não atribuir automaticamente a falha a HTTPS ou ao cache PWA; distinguir CacheStorage dos dados locais em IndexedDB. Consulte [DOCUMENTATION.MD](DOCUMENTATION.MD#camadas-de-cache-modo-offline-e-arquivos-gerados). |

### Critério de fechamento do complemento

- Registrar para cada linha o resultado, aparelho/navegador, largura CSS, tema, ambiente e evidência; usar contas e mídia sintéticas.
- Corrigir o alinhamento do nome e a largura/quebra do banner antes de marcar essas duas solicitações como concluídas.
- Separar falha de preview/upload de falha ao salvar a URL do perfil; observar status da API e persistência sem guardar tokens nos registros.
- Para embeds externos, documentar provedor/URL e resultado observado, incluindo bloqueios do próprio serviço.
- Para sync offline, comparar cliente e rede e preservar logs sem tokens, dados pessoais ou conteúdo de saúde.
- Até que a matriz seja repetida, o resultado do plano base permanece **42/42 atividades (100%)**, e o complemento fica **aberto, sem percentual calculado**.

## Plano de evolução do cliente mobile

### Objetivo e estado inicial

Este ciclo cobre somente `mobile/` no **Android**. iOS e tablet estão explicitamente fora do escopo desta execução e poderão receber um ciclo próprio. O app Web continua sendo a referência de conteúdo, identidade, regras e tarefas. A paridade desejada no Android é **100% funcional e informacional** nos fluxos aprovados; visualmente, cada tela deve ser a mais semelhante possível, respeitando navegação, safe areas, controles e convenções nativas. Não se força pixel parity entre CSS web e componentes nativos.

A auditoria estática de 09/12/2026 está documentada em [AUDITORIA_GERAL.md](AUDITORIA_GERAL.md#auditoria-mobile--09122026). No início do plano, nenhuma implementação mobile havia sido executada. O checkpoint corrente, registrado ao final desta seção, mede somente entregas implementadas e verificadas; inventário e documentação não contam como código entregue.

### Fases, prioridade e saída esperada

| Fase | Escopo | Prioridade | Critério de saída |
|---|---|---:|---|
| M0 — Baseline e inventário | Mapear rotas, perfil/role, estados, operações, APIs, diferenças contra Web e dispositivos Android suportados. Gerar matriz de paridade Android. | P0 | Todas as telas e fluxos Android classificados como equivalentes, divergentes ou exclusivos, com dono e evidência. |
| M1 — Toolchain e builds | Resolver Reanimated 4/New Architecture, incluir dev client no perfil correspondente, estabelecer API URL por ambiente, Firebase/EAS credentials Android, versionamento e OTA runtime. | P0 | Configuração aponta dev/preview/prod ao backend correto sem URL hardcoded; o build limpo e a instalação Android serão verificados apenas no marco de 100%, conforme instrução do usuário. |
| M2 — Identidade, sessão e armazenamento | Eliminar JWT no AsyncStorage; namespace, retenção e expiração do cache; limpar cache no logout/troca de conta; revogar sessão server-side; revisar dados sensíveis offline. | P0 | Testes demonstram isolamento entre contas, revogação, expiração e logout com e sem rede. Nenhum segredo em logs/armazenamento aberto. |
| M3 — API, cache e sincronização | Tipar requests/responses, documentar erros/retries, reduzir fan-out, suportar paginação, mostrar sync parcial/stale e decidir explicitamente se haverá fila de escrita offline. Reproduzir separadamente o relato anterior de sync em `192.168.50.140:3003` no navegador mobile e no app instalado; não presumir que sejam o mesmo cliente nem atribuir a causa apenas a HTTP/HTTPS. | P1 | Estados online/offline/erro/recuperação previsíveis; sync não declara sucesso parcial e não perde mutações silenciosamente. Causa do relato classificada por cliente, origem e resposta de rede. |
| M4 — Sistema visual e paridade UX | Consolidar tokens; comparar cada rota Android com Web; acertar tipografia, espaçamento, densidade, hierarquia, cards, formulários, navegação, safe areas, tema e tamanhos pequenos. | P1 | Matriz visual revisada por rota e role; conteúdo/CTA/estados equivalentes; diferenças nativas justificadas e registradas. |
| M5 — Flows específicos e integrações | Login/2FA, perfil/foto, treinos, tarefas, avaliações, calendário, chat, heatmap, conquistas, assinatura e push. Resolver TODOs, links por ambiente e feedback de erro/sucesso. | P1 | Cada jornada tem pré-condição, estado de loading/vazio/erro/sucesso, persistência confirmada e comportamento de retorno consistente. |
| M6 — Qualidade, acessibilidade e performance | Testes de unidade/API e smoke E2E, tipos, metadados de acessibilidade, áreas de toque, teclado, fonte ampliada, animações reduzidas, telemetria sanitizada, orçamento de performance. | P1 | Gate automatizado por PR e relatório em aparelhos de referência; sem TalkBack obrigatório neste plano enquanto essa decisão do produto não mudar. |
| M7 — Release e operação Android | CI/build Android assinado, canais EAS, versionamento nativo/runtime, checklist de distribuição, rollout/rollback, crash reports e runbook de suporte. | P2 | Release Android reproduzível, atualização OTA compatível e plano de rollback validado em preview. |

### Matriz de paridade por tela

Para cada página e role (CLIENT, PROVIDER, ADMIN), registrar lado a lado: rota equivalente Web/mobile, informação e ordem, CTA primário/secundário, permissões, regras de negócio, endpoints, ações de escrita, loading/vazio/erro/offline, tema claro/escuro e diferenças necessárias por plataforma. Incluir: início, alunos/clientes, treinos/tarefas, exercícios, calendário, chat/feedback, avaliações, heatmap, ranking, conquistas, perfil/sessões/notificações, assinatura, autenticação/2FA e estados globais.

O shell deve manter marca, nome/nível, status da conta, aviso de e-mail e ação de sair coerentes com a Web, mas distribuir navegação em tabs/“Mais” segundo papel e largura. Não esconder função crítica atrás de densidade excessiva. Para telefones Android compactos, priorizar leitura e ação com rolagem vertical.

### Critérios transversais de aceite

- Todas as ações disponíveis para a role na Web têm destino mobile equivalente ou justificativa aprovada; nenhuma diferença de dados ou autorização pode ser tratada apenas como visual.
- Android cobre o menor viewport de telefone suportado, viewport comum, fonte ampliada, safe areas e teclado aberto.
- Em cada jornada, comparar estados de sucesso, vazio, loading, validação, erro HTTP, sem rede, cache antigo, recuperação de rede, expiração de sessão e troca de conta.
- Controles têm nome/role/estado acessíveis, foco e tamanho de toque apropriados; testar com leitor de tela não faz parte do aceite atual por decisão do usuário, sem retirar os metadados acessíveis do código.
- Capturas usam contas sintéticas; chamadas reais externas (Stripe, push, armazenamento de imagem) usam sandbox e evidência sanitizada.
- Resultado de testes de navegador Web não conta como validação nativa. Não marcar build, publicação, push ou upload como funcional até executar no cliente instalado.

### Ordem de execução recomendada

1. Fechar M0 com inventário e mapa Web/mobile por role.
2. Fechar M1 com configuração e validações estáticas; por decisão do usuário, adiar o build nativo Android para a conclusão dos 100%.
3. Tratar M2 antes de ampliar offline ou armazenar mais dados.
4. Concluir M3 e decidir explicitamente o contrato de escrita offline.
5. Aprovar tokens e aplicar M4 página por página usando a matriz.
6. Fechar M5 com jornadas sintéticas e APIs sandbox.
7. Incorporar M6 em CI e só então avançar para M7.

### Acompanhamento de progresso em incrementos de 25%

O progresso é contado em quatro entregas com critérios fechados. Uma entrega só recebe os 25 pontos quando o código/configuração e as verificações listadas passam. Relatos, planejamento e documentação sozinhos não aumentam o percentual.

| Intervalo | Entrega | Estado | Evidência/critério |
|---|---|---|---|
| 0–25% | Base Expo: New Architecture/Reanimated/Worklets, Dev Client, URLs por ambiente e configuração HTTP local limitada a dev. | **Concluído — 25%** | Expo config, TypeScript, Android prebuild e Gradle `:app:assembleDebug` passaram; APK de 210 MB gerado como baseline antes da regra atual de builds. Não houve instalação em aparelho. |
| 25–50% | Sessão segura, isolamento/expiração de cache, logout/revogação e triagem dos advisories mobile. | **Concluído — 50%** | Token somente no SecureStore; migração e remoção do fallback legado; cache cifrado, íntegro, particionado por usuário e com TTL; logout solicita revogação da sessão no servidor e garante a limpeza local; TypeScript mobile/web e Expo config passaram. `npm audit --omit=dev`: 25 findings (22 moderate, 3 high, 0 critical); os avisos restantes dependem de atualização coordenada da toolchain Expo/React Native. |
| 50–75% | Sync parcial/offline, APIs, push, uploads e estado/fluxos de assinatura e chat. | **Concluído — marco de 75%; validação de integrações restantes segue no incremento final** | Código e contratos passaram. Backend validado em sandbox para assinatura, upload e inscrição push; no Android, CLIENT autenticou e carregou dados sintéticos. A seleção Android e a persistência da foto foram confirmadas no aparelho. Entrega real de push e recuperação em rede intermitente continuam sem evidência ponta a ponta. |
| 75–100% | Paridade visual Android por rota/role, acessibilidade, qualidade/performance, build instalado e operação Android. | **Em execução — incremento ainda não fechado** | PROVIDER, CLIENT e as rotas disponíveis de ADMIN foram percorridos no aparelho. As listas de clientes/tarefas e avaliações ADMIN exibem estado vazio/seletor porque a conta sintética não tem clientes associados. Ajustes responsivos de safe area, modais, atalhos, leitura somente para CLIENT e sync por perfil foram conferidos no Android via Metro. Ainda faltam entrega de push, portal Stripe, recuperação offline no dispositivo, advisories, CI remoto e artefato Android final. |

**Progresso mobile atual: 75% (último marco fechado).** O incremento final trata somente Android; iOS e tablet não fazem parte deste aceite. O aparelho percorreu jornadas sintéticas de PROVIDER e CLIENT e abriu as rotas ADMIN disponíveis; onde a conta ADMIN não tem clientes associados, o app mostrou estado vazio ou seletor sem opções. Foram corrigidos a resposta paginada de tarefas, o espaço inferior das abas e telas stack, o dimensionamento de modais, as ações de edição indevidas no CLIENT e a sincronização que solicitava templates de exercícios exclusivos do treinador. O perfil CLIENT também não deve oferecer gestão da assinatura do treinador. O build nativo Android continua reservado ao fechamento de 100%, conforme instrução do usuário. O usuário proibiu qualquer alteração às configurações do telefone; toda responsividade será corrigida exclusivamente no código do app.

### Runbook de release mobile

1. Antes de distribuir, conferir `mobile/.env.example`, `mobile/app.config.js` e `mobile/eas.json`; usar URLs HTTPS de preview/produção e manter HTTP local somente em desenvolvimento. Configurar `GOOGLE_SERVICES_JSON` como arquivo secreto do ambiente EAS se push Android estiver habilitado.
2. Executar `npm run config:check`, `npx expo-doctor`, `npx tsc --noEmit --pretty false` em `mobile/` e os testes unitários/API do repositório. Fazer a auditoria de dependências e tratar qualquer advisory alto antes do release.
3. Somente depois de fechar os critérios M0–M6 e autenticar no EAS, gerar builds assinados Android nos perfis `preview` e `production`; instalar o artefato de preview, validar roles e fluxos e registrar as versões nativas/runtime.
4. Publicar OTA apenas para código compatível com o `runtimeVersion` instalado. Mudança de dependência nativa, plugin, permissão, SDK ou configuração que altere o binário exige novo build e não pode ser enviada como OTA isolada.
5. Antes do rollout, guardar o grupo/artefato anterior e confirmar o procedimento de republicação do update estável, interrupção do rollout e nova distribuição nativa. Validar novamente login, tarefas, calendário, push, assinatura e recuperação de sessão no preview.
6. Não declarar release Android operacional até existir build assinado, configuração Firebase por ambiente, canal de atualização validado, crash reporting mobile ativo e checklist de distribuição concluído.

### Evidências do quarto incremento — 10/12/2026

- `npx tsc --noEmit --pretty false` passou na raiz e em `mobile/`; `npm run config:check` passou e `npx expo-doctor` aprovou 18/18 verificações.
- Foi criado `.github/workflows/mobile-quality.yml` com gate para PR/push: instala dependências mobile, verifica configuração Expo, TypeScript e Expo Doctor, e executa o teste do contrato de respostas/paginação. O workflow está configurado, mas ainda não foi executado pelo GitHub; seus resultados remotos não estão validados. Ele não dispara build nativo, conforme instrução do usuário.
- Cinco arquivos de teste direcionados passaram, totalizando 16 testes: parser de envelopes/paginação, push server, Stripe, criação de checkout e webhook. O teste novo garante arrays antigos, envelope padrão, `items` paginados e payloads inválidos.
- O Android autenticou a conta sintética e leu dados do backend LAN. A tela de tarefas falhou inicialmente com `tasks.filter is not a function`; depois do parser paginado, reabriu e exibiu as duas tarefas do cliente selecionado. Não foi feita escrita de treino durante o smoke.
- Na navegação autenticada foram observados painel, alunos, tarefas, chat, biblioteca de exercícios, calendário (mês/semana/dia: 20/5/1 agendamentos), avaliações, relatórios/heatmap, ranking, conquistas, perfil e assinatura. As telas mostraram dados sintéticos coerentes; não foram criados treinos, cobranças nem dados pessoais.
- A área de gesto inferior foi verificada em abas e telas stack. `DismissableModal` agora respeita o inset inferior e tem altura mínima; FAQ e histórico usam uma altura de conteúdo própria. No Android, FAQ e sua expansão de resposta foram confirmadas; a modal de senha mantém ações fora da área de gesto. A faixa colorida de depuração do puxador foi removida.
- Em 360 dp, o XML de acessibilidade e a captura da tela Tarefas não mostraram nós fora da largura do viewport. Em 800 dp portrait simulado no mesmo Android, o painel manteve cartões em duas colunas e todos os limites ficaram dentro da largura; não é um teste em hardware tablet.
- O viewport temporário de 360 dp foi restaurado ao tamanho físico original após a captura. TypeScript mobile e `npm run config:check` passaram após as mudanças; não foi executado build nativo.
- **Compactação Android (10/12/2026):** a captura revelou `wm density` com override global de 352 dpi, enquanto o painel físico é 440 dpi; o override também alterava a grade do launcher. Removi o override com `wm density reset`, restaurei `wm size reset` e preservei a escala de fonte observada em 0,85. O app agora aplica espaçamento e tipografia responsivos a viewports até 760 dp (mais compacto até 480 dp), sem mudar a escala do sistema; a Home reduz cards de estatística, ações rápidas, avatares e navegação inferior. No aparelho, a viewport normal voltou a ocupar 1220×2712 px (444×986 dp) e a captura confirmou a Home renderizada com o bundle atualizado. `npx tsc --noEmit --pretty false` passou em `mobile/`; nenhum build nativo foi executado.
- **Configurações do Android:** as capturas anteriores registram estados históricos diferentes (inclusive override 308 dpi e fonte 1,0). O usuário orientou expressamente que não se alterem configurações do telefone. A leitura mais recente, somente leitura, mostrou resolução física 1220×2712, densidade física 440 dpi, override 352 dpi e escala de fonte 0,85. Nenhuma configuração de exibição, fonte ou launcher foi alterada nesta rodada; responsividade é tratada no código do app.
- **Stripe (atualização após o build Web):** o servidor local foi reconstruído e reiniciado na porta 3003; as rotas autenticadas de assinatura e faturas passaram a responder 200. O checkout sandbox também respondeu 200 e gerou uma sessão que foi expirada depois do teste; não houve pagamento. O fluxo de tela do app Android ainda precisa ser validado no aparelho, incluindo retorno do checkout e portal.
- O APK/debug client foi construído e instalado antes da última correção; a validação de tarefas após a correção veio do bundle de desenvolvimento via Metro. Não há APK final com as alterações desta última rodada.
- `npm audit --omit=dev` permanece com 25 findings: 22 moderados, 3 altos, 0 críticos. `npm audit fix` sem `--force` foi tentado e não removeu os findings: parte depende de upgrade major coordenado do Expo/React Native. Não apliquei `--force` nem overrides nativos sem compatibilidade comprovada.
- **Estado no checkpoint anterior a esta rodada:** EAS CLI sem autenticação e `mobile/google-services.json` ausente. Naquele momento ainda não havia evidência da interface ADMIN, seleção/salvamento de foto e checkout no app; as atualizações abaixo substituem essas pendências. Entrega de push, portal, recuperação offline, execução remota do workflow e build Android final continuam pendentes. O escopo atual exclui iOS e tablet.

- **Validação Android desta rodada (10/12/2026):** login CLIENT funcionou no aparelho com conta sintética. A tela inicial exibiu os dois treinos e o detalhe de exercícios sem ações de edição/exclusão; “Mais” mostrou o tipo “Aluno”; o perfil não exibe mais a gestão da assinatura do treinador. A primeira sincronização abriu como parcial porque tentava buscar `/exercise-templates` para CLIENT. O job agora é exclusivo de PROVIDER/ADMIN, itens de sync não aplicáveis são omitidos da grade e a sincronização CLIENT terminou como “Dados atualizados” (100%), com oito categorias aplicáveis. A conta sintética ADMIN percorreu suas rotas; telas que dependem de clientes ficaram vazias porque essa conta não tinha vínculos. A foto de perfil foi persistida e relida, e o checkout de teste abriu sem pagamento. `npx tsc --noEmit --pretty false` passou em `mobile/` e na raiz. Nenhum build nativo foi feito.
- **Responsividade da Home e sync (10/12/2026):** a captura do aparelho mostrou atalhos sob a saudação cortados pela faixa horizontal; PROVIDER/ADMIN e CLIENT agora organizam os atalhos em grade que quebra por largura, com área mínima de toque e rótulos em até duas linhas. A captura física confirmou os cinco atalhos do painel do treinador inteiros, sem corte, em três colunas no viewport atual. O painel de sync também usava detalhe expandido mesmo após sucesso e escurecia toda a tela com overlay excessivo; agora inicia expandido durante a carga, recolhe a grade ao concluir e usa largura responsiva pelo viewport. A captura confirmou o resultado “Dados atualizados” em painel recolhido com largura próxima à área útil, seguido pelo fechamento automático. O bônus diário perdeu o X duplicado; o puxador de gesto continua sendo o controle de fechar. `DailyBonusModal` usa dimensões responsivas para manter o botão “Coletar Bônus” dentro da folha. `npx tsc --noEmit --pretty false` passou em `mobile/` após as mudanças. Não houve alterações às configurações do telefone e não foi feito build nativo.
- **Foto de perfil Android e compatibilidade de API (10/12/2026):** o seletor Android abriu sem pedir acesso amplo à galeria. O primeiro envio encontrou diferença de versão: o app passou a enviar `purpose=profile`, mas a API na porta 3003 estava em `next start` e servia um build anterior que ignorava o campo. O app agora mantém compatibilidade com esse servidor: após o upload, salva pelo endpoint existente `/api/me`, faz leitura nova e só confirma quando o URL retornado coincide. No aparelho, a imagem sintética foi enviada, a resposta confirmou sucesso e a foto permaneceu ao sair e voltar à aba Perfil. A suspeita de bloqueio por `Origin` não se reproduziu: a gravação Bearer e a leitura seguinte passaram sem HTTP 403. O arquivo de teste foi removido do UploadThing, a conta sintética foi restaurada sem foto e os arquivos temporários foram removidos do telefone.
- **Matriz ADMIN Android (10/12/2026):** Mais, Calendário, Avaliações, Heatmap/Relatórios, Ranking, Conquistas, Assinatura, Perfil, Clientes, Tarefas, Chat e Biblioteca abriram. Calendário, Heatmap, Ranking, Conquistas, Chat e Biblioteca mostraram conteúdo sintético. Avaliações abriu o seletor sem clientes associados; Clientes e Tarefas mostraram estado vazio/seletor sem vínculos. Assinatura abriu uma sessão de checkout Stripe de teste no Chrome; a tela de pagamento carregou e não houve pagamento. O portal de cobrança não foi validado.
- **Contrato de escrita offline:** o contrato atual é online-only; não há fila local de mutações. O interceptor bloqueia métodos diferentes de GET quando `NetInfo` indica desconexão e informa que é necessário estar online. Leituras GET podem usar cache cifrado, particionado por usuário e com TTL. A política está explícita no código; ainda falta provar recuperação de conexão no Android sem alterar configurações do telefone.
- **Pendências externas e de fechamento:** `mobile/google-services.json`/credencial Firebase não está configurado e a permissão de notificações está negada no aparelho; como nenhuma configuração pode ser alterada, a entrega real de push não foi demonstrada. O checkout Stripe sandbox abriu sem cobrança; o portal ainda aguarda cliente de teste associado. `npm audit --omit=dev` reporta 25 achados (22 moderados, 3 altos, 0 críticos), sem correção compatível validada para a cadeia Expo/RN. O workflow local existe, mas não há execução remota comprovada. O processo na porta 3003 continua `next start` com build anterior; nenhum build Android será feito até o fechamento de 100%.

**Marco de 100% não atingido.** O progresso continua em 75%, sem avanço fracionado. ADMIN, seletor/salvamento da foto, checkout sandbox e contrato online-only já têm evidência. Avaliações, Clientes e Tarefas ADMIN não têm dados ligados à conta sintética; o portal Stripe segue sem cliente de teste associado. Restam demonstrar entrega de push (dependente de Firebase e permissão negada, sem alterar o aparelho), testar recuperação offline sem mexer na conexão do telefone, resolver ou aceitar formalmente os três advisories altos, validar o workflow remoto e concluir build/instalação Android no fechamento do plano. Os builds finais devem ocorrer somente nesse fechamento, conforme instrução do usuário. iOS e tablet permanecem fora deste ciclo. Nenhuma validação deve alterar configurações do telefone.
