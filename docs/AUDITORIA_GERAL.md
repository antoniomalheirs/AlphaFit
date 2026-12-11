# Auditoria estática do aplicativo

**Data:** 04/12/2026
**Escopo:** aplicação web, APIs, serviços, autenticação, persistência, configuração, dependências, documentação, scripts e estrutura de testes. Código e artefatos exclusivos de mobile foram excluídos.
**Método:** inventário e varredura estática do checkout atual, revisão manual de áreas de segurança/dados/performance, buscas por padrões de risco e execução do ESLint. Não foram executados testes unitários, E2E, build ou chamadas ao banco/serviços externos; arquivos `.env` não foram lidos.

> **Como interpretar este arquivo:** é um histórico de auditorias e revalidações datadas. Achados, recomendações e estados valem para o escopo e o checkout descritos em cada seção; uma anotação antiga não descreve automaticamente o estado atual. A última reauditoria geral de código registrada é de 04/12, a revisão de dependências é de 08/12 e a seção de 09/12 acima apenas consolida lacunas/evidências — não é uma nova auditoria completa. Valide código e ambiente antes de tratar qualquer item como aberto ou corrigido.

## Resumo executivo

A auditoria e as reauditorias anteriores registraram correções de segurança, bugs e limites de dados; os status e evidências ficam no histórico deste documento. Na reauditoria geral de código de 04/12, continuavam abertos gargalos condicionais no sync offline e em paginações por offset sem teto. A migração das sementes TOTP antigas ainda precisa de confirmação no ambiente real.

Naquela varredura de 04/12/2026, o checkout tinha **359 caminhos modificados ou não rastreados**, com **611 arquivos de projeto fora de mobile, dependências, builds e código gerado**, **76 handlers de API** e **380 arquivos TS/TSX de aplicação**. A varredura excluiu `mobile/` e rotas/código exclusivamente mobile; o estado preexistente foi preservado. Esses totais são um snapshot histórico, não um inventário atualizado.

## Estado consolidado e lacunas documentais — 09/12/2026

Esta atualização organiza evidências já obtidas e confirma alguns pontos por leitura estática de código. **Não é uma nova auditoria integral**: nesta revisão documental não executei testes, build, Prisma CLI, carga, chamadas SMTP/Stripe/UploadThing/FCM/Web Push nem validação física no Android. Os relatórios abaixo continuam datados e limitados aos respectivos ambientes.

| Assunto | Evidência mais recente registrada | Estado/limite |
|---|---|---|
| Migrations | Em 05/12, o banco local `alphafit_test` foi comparado ao baseline e atualizado conforme o registro da época. Há uma migration adicional de índices datada de 08/12. | A evidência local de 05/12 não cobre a migration posterior nem outros bancos; consultar `migrate status` individualmente. |
| Migrations TOTP | A conversão de segredos legados não foi feita no banco de teste, pois a chave de criptografia não estava configurada. | Pendente de backup, chave estável e confirmação do ambiente antes de executar. |
| Sync offline | Auditorias de 04/12 descrevem limites aplicados e riscos condicionais ainda pendentes em sincronização/paginação. | Regressão de integração não foi reexecutada nesta revisão. Um caso reportado em `192.168.50.140:3003` falhava no dispositivo móvel enquanto o desktop funcionava; causa não confirmada. |
| Cabeçalho de usuário | Leitura atual de `src/components/HomeHeader.tsx` encontra `translate-y-[5px]` no nome, apesar do relato do usuário de desalinhamento persistente. | Gap observável no código; requer correção e verificação visual nas larguras afetadas. |
| Banner de e-mail em Android | O usuário informou que “Reenviar” ainda quebra em duas linhas. O código atual aplica largura móvel fixa e `whitespace-nowrap`. | A regra pretende manter uma linha, mas o resultado precisa ser confirmado no Chrome Android com viewport real e estados de mensagem. |
| UploadThing / foto de perfil | Relato mais recente: upload/preview funciona em desktop e Android, mas salvar a foto falha no navegador Android. `DOCUMENTATION.MD` também registra que `.env.example` não descreve a credencial do provedor. | Upload e persistência da URL são etapas distintas; erro de salvamento e credencial/configuração devem ser diagnosticados com resposta da API. Não foi testado aqui. |
| Modal de mídia | O código reconhece YouTube, Vimeo, Instagram, TikTok, Facebook, Dailymotion, imagem e mídia HTML5 direta. | Não comprova reprodução para todas as URLs; cookies, login, região e políticas de embed podem bloquear conteúdo. |
| Stripe | O handler verifica assinatura e reconhece `checkout.session.completed`, `customer.subscription.updated` e `customer.subscription.deleted`; há ledger idempotente. | O código não revela quais eventos estão inscritos em endpoints externos atuais. Não foi feita compra ou entrega de webhook nesta atualização; cada endpoint precisa dos três eventos e de segredo correspondente. |
| Push | Verificação sintética anterior encontrou subscriptions de fixture `.test` que não são endpoints Web Push válidos. Chamada FCM com token propositalmente inválido retornou erro de token/formato, sem entrega a aparelho. | Não há confirmação registrada de token de dispositivo válido nem de push recebido em aparelho real. Expo, FCM e Web Push são canais distintos. |
| SMTP | SMTP usa variáveis locais e o usuário informou ter atualizado a senha e pedido reinício do app. | Reinício/configuração não é prova de entrega; não há confirmação nesta revisão de mensagem recebida em caixa controlada. Nunca registrar a senha. |
| Logs, métricas e caches | Revisão estática de `logger.ts`, configurações Sentry/metrics, `next.config.ts`, worker, Redis, Prisma e serviços offline em 09/12. O logger central mascara campos conhecidos; chamadas diretas a `console.*` não passam por esse filtro. Cache PWA mantém APIs/rotas autenticadas em rede e separa dados Dexie em IndexedDB; Redis/Next/Accelerate são camadas distintas. | Evidência de código, sem coleta runtime nesta revisão. A ativação do worker apaga `image-cache`, embora a configuração PWA também use esse nome. `.codex-*.log`, `.next/` e `test-results/` são artefatos locais ignorados; o inventário encontrou 17 logs `.codex-*.log`, sem ler conteúdo. JSONs de performance são versionados e scripts atuais podem sobrescrever quatro deles. Nenhum log/cache foi apagado nesta revisão. |
| Cron e deploy | `vercel.json` lista quatro agendas. As rotas usam segredo cron. | O arquivo não demonstra cron ativo no ambiente; não houve validação do deploy, domínio, segredo ou execução agendada. |
| Dependências e execução | A reauditoria de 08/12 relata cinco avisos moderados na árvore de desenvolvimento ligados a Next PWA/Workbox, sem avisos na árvore de produção daquele relatório; também diz que não fez build/testes. | É evidência histórica de 08/12, não auditoria atualizada do registry nem resultado de build. Reavaliar antes de release. |

Os achados técnicos detalhados e sua severidade permanecem no histórico, junto das evidências específicas. O índice, setup, variáveis, limites das integrações e comandos foram ampliados em [DOCUMENTATION.MD](DOCUMENTATION.MD), [DATABASE_MIGRATIONS.md](DATABASE_MIGRATIONS.md), [PERFORMANCE.md](PERFORMANCE.md) e [UX_UI_REDESIGN_PLAN.md](UX_UI_REDESIGN_PLAN.md). Não inferir que uma pendência foi corrigida porque aparece em um plano ou em um componente: revalidar no código e no ambiente correspondente.

## Achados priorizados

### P1 — Cache PWA pode guardar respostas autenticadas de APIs

`next.config.ts` aplica `NetworkFirst` e cache de até 24 horas a `/api/*` em geral. Só algumas rotas são explicitamente `NetworkOnly`; APIs de dados pessoais fora dessas exceções podem ser armazenadas no Cache Storage. Como a regra não exige resposta pública nem separa usuário/sessão, dados servidos a uma conta podem persistir no navegador e reaparecer após troca de conta ou em cenários offline.

**Evidência:** `next.config.ts:108-136`.

**Ação recomendada:** usar `NetworkOnly` como regra geral para APIs autenticadas e habilitar cache apenas em endpoints públicos com política explícita. Revisar também invalidação de caches no logout e mudança de conta.

**Status:** Corrigido na configuração PWA e no service worker gerado. O service worker remove o cache legado `api-cache` ao ativar a nova versão.

### P1 — Limpeza de uploads pode apagar arquivos recém-enviados

A rotina identifica arquivos ausentes do snapshot do banco como órfãos e os exclui. A proteção comentada para não apagar uploads com menos de 24 horas está desativada (`cleanup/route.ts:72-73`). Um upload ainda em formulário ou em processo de persistência pode não aparecer no banco no instante da varredura e ser removido. A rotina também carrega todas as referências encontradas no banco antes de comparar com até 500 arquivos do provedor, o que pode crescer em memória e latência.

**Evidência:** `src/app/api/cron/cleanup/route.ts:31-75`.

**Ação recomendada:** reativar e testar uma idade mínima; processar com paginação/lotes; registrar candidatos antes de excluir e oferecer modo de simulação/observabilidade.

**Status:** Corrigido com janela de proteção de 24 horas baseada em `uploadedAt`.

### P2 — Job de limpeza de sessões fica público se o segredo de cron faltar

`runJob` só verifica o cabeçalho quando `CRON_SECRET` tem valor. Se `Crontab_TOKEN` não estiver configurada, a condição é falsa e qualquer chamada pode executar o job. A rota de limpeza de uploads, em contraste, retorna 503 sem segredo, mostrando comportamento inconsistente entre rotas de cron.

**Evidência:** `src/lib/cron-utils.ts:4-10, 21-28`; uso em `src/app/api/cron/cleanup-sessions/route.ts:8-10`; contraste em `src/app/api/cron/cleanup/route.ts:20-28`.

**Ação recomendada:** falhar fechado quando o segredo estiver ausente e compartilhar uma única função de autenticação de cron entre rotas.

**Status:** Corrigido: segredo ausente retorna 503 e credencial inválida retorna 401.

### P2 — Verificação de 2FA não tem limitação de tentativas própria

O endpoint público recebe e-mail, senha e código TOTP, consulta o usuário, verifica a senha e então aceita/rejeita o código. Não há `checkRateLimit` nessa rota. Um invasor que já possua a senha pode testar códigos TOTP repetidamente sem o limitador da autenticação NextAuth, pois esta é uma rota independente.

**Evidência:** `src/app/api/auth/2fa/verify/route.ts:12-27, 29-58`.

**Ação recomendada:** limitar tentativas por conta e IP, aplicar atraso/bloqueio progressivo e monitorar falhas sem registrar credenciais ou códigos.

**Status:** Corrigido com limites separados por hash de conta e por IP; o endpoint público de descoberta de 2FA também foi limitado.

### P2 — Fallback do Prisma não alcança as consultas que importam o cliente padrão

`getPrismaClient`, `withFallback` e a ativação do fallback existem em `src/lib/prisma.ts`, mas a busca no código não móvel encontrou usos apenas dentro desse próprio arquivo. A maior parte da aplicação importa `prisma`, exportado como `acceleratedClient` fixo. Assim, ativar o fallback global não troca esse export para o cliente direto; consultas existentes continuam usando o cliente Accelerate.

**Evidência:** `src/lib/prisma.ts:205-227, 234-285`; a busca por usos de `getPrismaClient()`/`withFallback()` não encontrou consumidores fora do módulo.

**Ação recomendada:** escolher um caminho consistente: migrar consumidores para um getter/fachada com fallback real ou remover a promessa de fallback automático. Cobrir com verificação direcionada quando a estratégia for implementada.

**Status:** Corrigido para conexões Accelerate: erros de quota ativam o cliente direto, leituras são repetidas pelo fallback e operações posteriores passam a usar a conexão direta. `DIRECT_URL` agora é necessária para o fallback.

### P2 — Rate limit perde consistência entre instâncias quando Redis falha

Quando Redis não está configurado ou uma operação Redis falha, `checkRateLimit` usa um `Map` em memória. Esse estado é local ao processo; em implantação com várias instâncias, cada uma mantém contadores próprios e um cliente pode distribuir tentativas entre elas. O código em produção apenas registra aviso.

**Evidência:** `src/lib/rateLimit.ts:55-76, 101-145, 177-215`.

**Ação recomendada:** definir política explícita para falha do Redis em rotas sensíveis (por exemplo, limitar globalmente ou negar temporariamente), alertar com métrica e manter backend compartilhado disponível. A operação Redis de incremento/TTL também pode ser consolidada em script atômico para reduzir round-trips.

**Status:** Corrigido para produção: sem Redis ou com erro Redis, endpoints que usam rate limit falham fechados e informam `backend=unavailable`. Memória segue habilitada somente fora de produção.

### P2 — Processo de evolução do banco não está versionado de forma visível

`prisma/` contém `schema.prisma` e `seed.ts`, mas não há diretório `prisma/migrations`; os scripts do `package.json` geram o cliente e fazem build, sem comandos de migração/deploy do schema. Isso dificulta reproduzir, revisar e reverter alterações de banco entre ambientes. Pode haver um processo externo, mas ele não está documentado na estrutura examinada.

**Evidência:** inventário de `prisma/` e scripts de `package.json`.

**Ação recomendada:** versionar migrations ou documentar o mecanismo externo, incluindo ordem de deploy, compatibilidade retroativa e rollback.

**Status:** Estruturado: baseline inicial, scripts de desenvolvimento/deploy/status e procedimento para bancos novos e existentes adicionados. O baseline de um banco existente ainda exige confirmação do ambiente e comparação do schema; nenhum banco foi alterado.

### P3 — Documentação de versão, testes e cobertura está desatualizada

`docs/DOCUMENTATION.MD` declara Next.js 14 e estatísticas de testes atualizadas em dezembro de 2024; o `package.json` usa Next.js 16.1.1. O README anuncia 126 E2E e 668 unitários, enquanto a estrutura atual contém 144 arquivos de teste (arquivos não equivalem a casos). As métricas de cobertura e aprovação não têm evidência atual anexada e não foram verificadas nesta auditoria.

**Evidência:** `docs/DOCUMENTATION.MD:3-5, 11-25`; `docs/PERFORMANCE.md:1-6`; `README.md:5-14, 22-27`; `package.json`.

**Ação recomendada:** remover números sem fonte atual ou gerar as estatísticas a partir do CI; revisar instruções de build, ambiente e deploy para a versão instalada.

**Status:** Corrigido: contagens sem validação atual foram removidas; benchmarks antigos estão marcados como arquivo histórico; as versões refletem `package.json` e os comandos atuais estão documentados.

### P3 histórico — Flag do bypass de performance divergente (corrigido)

Na revisão que originou este achado, `authz.ts` documentava `PERF_TEST_ENABLED=true`, mas a condição efetiva usava somente ambiente não produtivo e `PERF_TEST_KEY`. O bypass permanecia fora de produção, mas comentário, configuração e condição não coincidiam.

**Evidência:** `src/lib/authz.ts:32-60`; `src/app/api/test/perf-check/route.ts:18-50, 126-129`.

**Ação recomendada:** alinhar comentário, configuração e condição real, deixando explícito em quais ambientes a chave pode conceder identidade de teste.

**Status atual conferido em 09/12/2026:** corrigido. O código atual exige `PERF_TEST_ENABLED=true`, `PERF_TEST_KEY` e ambiente diferente de produção tanto no bypass de autorização quanto na rota de diagnóstico; o guia de performance agora descreve esses requisitos.

## Achados novos da reauditoria

### P1 — Cache de páginas autenticadas no PWA (corrigido)

Na reauditoria, a regra antiga `pages-cache` incluía `/app`, `/clients`, `/exercises`, `/client-tasks`, `/calendar`, `/feedback`, `/profile`, `/subscription` e outras rotas autenticadas. `NetworkFirst` armazenava respostas GET por até sete dias sem separar sessão/conta. Respostas HTML/RSC personalizadas podiam persistir após logout e ser servidas em navegação lenta/offline para outra conta.

**Evidência:** regra substituída em `next.config.ts:181-214`; `worker/index.js:23-30` remove caches legados; `public/sw.js` atualizado para refletir as regras novas.

**Correção aplicada:** páginas autenticadas, URLs de redefinição de senha e a rota inicial usam apenas a rede; o cache de páginas fica restrito a login, cadastro e recuperação pública. O service worker apaga os caches legados de páginas, URL inicial e API ao ativar a política nova.

**Status:** Corrigido na configuração PWA e no service worker: páginas autenticadas, reset de senha e URL inicial usam rede; somente login/cadastro/recuperação pública mantêm cache; caches legados de páginas/API/start URL são removidos na ativação.

### P2 — Chave de criptografia offline é restaurada sem conferir a conta

`initDexieCrypto` deriva a chave a partir do ID do usuário, mas exporta a chave bruta para `localStorage`. `restoreDexieCrypto` restaura essa chave sem receber nem validar o ID da sessão atual. `InitialSync` tenta restaurá-la sempre que há usuário logado; a limpeza da chave e do IndexedDB acontece pelo botão de logout, não como parte de toda expiração/troca de sessão. Em navegador compartilhado, uma sessão posterior pode reutilizar a chave e o banco offline anterior. Como a chave está acessível ao mesmo JavaScript da origem, a cifra também não protege contra XSS.

**Evidência:** `src/lib/dexieCrypto.ts:116-141, 153-185`; `src/components/InitialSync.tsx:159-173, 267`; `src/components/LogoutButton.tsx:15-25`.

**Ação recomendada:** vincular metadados/chave à identidade autenticada e validar antes de restaurar; limpar chave e dados offline em toda transição de sessão/conta. Documentar a cifra como proteção contra leitura casual do IndexedDB, não como proteção contra script da mesma origem.

**Status:** Corrigido: a restauração exige o ID autenticado, e uma troca de conta limpa a chave e os dados offline anteriores. A chave ainda fica acessível ao JavaScript da origem; isso não é proteção contra XSS.

### P2 — Chaves de rate limit podem ser contornadas por User-Agent e cabeçalho encaminhado

`buildRateLimitKey` inclui o User-Agent na chave, que pode ser alterado livremente para criar novos buckets. `getClientIp` confia no primeiro valor de `X-Forwarded-For` vindo da requisição; se o proxy de produção não remover/normalizar valores enviados pelo cliente, também é possível trocar o IP usado pelo bucket. Isso reduz a eficácia dos limites de autenticação e outras rotas protegidas.

**Evidência:** `src/lib/rateLimit.ts:255-279, 308-315`; uso no login em `src/lib/auth.ts:94-98`.

**Ação recomendada:** obter o IP de uma fonte de proxy confiável e configurada; não usar User-Agent como dimensão que cria um bucket independente. Manter limites por conta em hash nos fluxos de autenticação.

**Status:** Corrigido: User-Agent não cria buckets; valores adicionais como conta são armazenados como hash. `X-Forwarded-For`/`X-Real-IP` só são usados quando `RATE_LIMIT_TRUSTED_IP_HEADER` está configurada e o proxy fornece um IP normalizado. Sem fonte confiável, a chave usa `unknown`; configure o proxy antes do deploy para limites por IP.

### P2 — Listas de tarefas, todos e exercícios não têm paginação

Há `findMany` sem `take`/cursor em listas que podem crescer continuamente: tarefas de um cliente, todos de um usuário e templates de exercícios. Cada chamada materializa todos os registros, aumentando latência, tráfego e memória à medida que a conta cresce. O schema de `Todo` tem índice só em `userId`, enquanto a lista também ordena por `createdAt`.

**Evidência:** `src/app/api/client-tasks/route.ts:54-57`; `src/features/todos/server/todoService.ts:8-11`; `src/features/exercises/server/exerciseService.ts:76-80`; `prisma/schema.prisma:236-247`.

**Ação recomendada:** adicionar paginação cursor-based e teto de page size nas listas de maior volume; avaliar índice composto de `Todo(userId, createdAt)` usando `EXPLAIN` com dados representativos antes de aplicar migration.

**Status:** Corrigido no código: tarefas e todos usam cursor e limite de 100; a API de templates já tinha limite e paginação por offset. Incluído índice composto para Todo em migration. A migration não foi aplicada; conferir o plano com `EXPLAIN` e dados representativos antes do deploy.

### P2 — Endpoint público de CSP aceita payloads sem limite explícito e pode gerar eventos Sentry

`POST /api/csp-report` faz `request.json()` sem validar tamanho, limite de frequência ou comprimento dos campos, depois registra o payload e pode criar eventos no Sentry. Como o endpoint é público, uma origem externa pode enviar corpo grande ou alto volume e aumentar consumo de CPU, logs e cota de observabilidade.

**Evidência:** `src/app/api/csp-report/route.ts:39-46, 57-87`.

**Ação recomendada:** impor limite de bytes antes do parse, validar/estringir os campos aceitos, limitar frequência por IP confiável e agregar eventos repetidos antes de enviar ao Sentry.

**Status:** Corrigido: corpo limitado a 16 KiB, campos limitados/validados, rate limit de 30/minuto, logs truncados e envio de eventos Sentry removido (mantido apenas breadcrumb).

### P2 — Cliente PostgreSQL desativa validação de certificado TLS

Para URLs remotas, o pool é criado com `ssl.rejectUnauthorized: false`. A conexão continua criptografada, mas o cliente não valida a cadeia/certificado do servidor, reduzindo a proteção contra interceptação ou endpoint impostor.

**Evidência:** `src/lib/prisma.ts:95`.

**Ação recomendada:** habilitar validação do certificado e configurar a CA exigida pelo provedor, se necessário. Confirmar o comportamento no ambiente PostgreSQL antes do deploy.

**Status:** Corrigido no pool remoto com `rejectUnauthorized: true`; provedores com CA privada podem fornecê-la por `DATABASE_SSL_CA`. Conexões locais mantêm o comportamento local sem TLS.

### P3 — `npm run lint` falha em testes e scripts

Na auditoria anterior, o script falhava com **705 erros e 59 avisos**, principalmente por `any` nos fixtures de testes. Após configurar exceções específicas para testes/helpers e atualizar a config do Next, a execução atual termina com **0 erros e 82 avisos**. Parte dos avisos é de regras novas do React Compiler em padrões existentes no app.

**Evidência:** execução atual de `npm run lint`; exceções em `eslint.config.mjs`.

**Ação recomendada:** corrigir tipos nos fixtures/helpers ou aplicar configuração específica para testes; manter o lint da aplicação e do restante do código como gate obrigatório.

**Status:** Corrigido como gate: `any` foi flexibilizado somente nos testes existentes; as exceções de hooks e CommonJS são limitadas aos helpers/scripts correspondentes. A atualização do `eslint-config-next` também expôs padrões React legados no app; quatro regras do React Compiler permanecem como avisos visíveis, sem bloquear o lint. Código novo deve evitar ampliar esses avisos.

### P3 — Versão do `eslint-config-next` não acompanha Next.js

O projeto declara `next: ^16.1.1`, mas fixa `eslint-config-next: 16.0.1`. A diferença pode deixar regras e verificações desalinhadas com a versão instalada do framework.

**Evidência:** `package.json:55, 100`.

**Ação recomendada:** alinhar `eslint-config-next` à mesma versão menor de Next.js e atualizar o lockfile em uma alteração dedicada de dependências.

**Status:** Corrigido: `eslint-config-next` e `@next/eslint-plugin-next` foram alinhados a Next.js 16.5.0; `package.json` e `package-lock.json` atualizados.

### P3 — Índice de `Todo` não cobre a ordenação da listagem

A listagem filtra por `userId` e ordena por `createdAt`, mas o schema só declara `@@index([userId])`. Com muitos todos por usuário, o banco pode precisar ordenar os resultados após filtrar.

**Evidência:** `src/features/todos/server/todoService.ts:8-11`; `prisma/schema.prisma:236-247`.

**Ação recomendada:** verificar o plano com `EXPLAIN` e, se confirmado nos dados reais, adicionar `@@index([userId, createdAt])` via migration.

**Status:** Corrigido no schema e em migration com índice `(userId, createdAt, id)`, que cobre o filtro e a ordenação estável da paginação. A migration ainda não foi aplicada; antes do deploy, revisar o plano com `EXPLAIN` e dados representativos.

## Achados da varredura completa — 04/12/2026

### P1 — Segredo TOTP é persistido sem criptografia

O schema declara `User.twoFactorSecret` como “Encrypted TOTP secret”, mas `/api/me/2fa/setup` grava o valor bruto em `twoFactorSecret`, e `/api/auth/2fa/verify` o lê e verifica diretamente. Uma leitura não autorizada do banco expõe as sementes TOTP de todas as contas com 2FA, permitindo gerar códigos válidos.

**Evidência:** `prisma/schema.prisma:131`; `src/app/api/me/2fa/setup/route.ts:29-45`; `src/app/api/auth/2fa/verify/route.ts:72-94`.

**Ação recomendada:** criptografar o segredo em repouso com envelope encryption e chave fora do banco (KMS/secret manager), atualizar a verificação para descriptografar no servidor e planejar re-enrolamento/rotação dos segredos atualmente armazenados em texto puro.

**Status:** Criptografia AES-256-GCM aplicada aos novos segredos; o verificador compartilhado descriptografa no servidor, incluindo o fluxo móvel sem alterar seus arquivos. A conversão de sementes já armazenadas está preparada em `scripts/encrypt-totp-secrets.ts`, mas precisa ser executada operacionalmente com backup e `DIRECT_URL`; até lá, valores antigos continuam compatíveis em texto puro.

### P2 — O limite de tamanho do corpo pode ser contornado sem `Content-Length`

`parseBody` rejeita apenas quando o cabeçalho `Content-Length` ultrapassa 64 KiB. Quando o tamanho não é informado, o helper chama `req.json()` diretamente e materializa todo o corpo antes de validar o schema. Requisições em streaming ou sem comprimento declarado podem contornar o limite pretendido e aumentar uso de memória/CPU nas rotas que dependem do helper.

**Evidência:** `src/lib/api-utils.ts:18-49`.

**Ação recomendada:** ler o stream com limite efetivo de bytes, cancelar a leitura ao exceder o limite e aplicar limites específicos maiores somente às rotas que realmente precisam deles.

**Status:** Corrigido: o helper agora conta bytes do stream, cancela a leitura ao exceder o teto e rejeita corpos maiores mesmo sem `Content-Length`.

### P2 — Rate limit de senha não impõe limite independente por conta

O login monta a chave com IP e e-mail (`buildRateLimitKey("auth", reqMeta, email)`). Como ambos compõem o mesmo bucket, a cota de 20 tentativas por 15 minutos pode ser reiniciada por outro IP. Isso enfraquece a proteção contra tentativa distribuída de senha para uma conta conhecida.

**Evidência:** `src/lib/auth.ts:94-99`; `src/lib/rateLimit.ts:313-316`.

**Ação recomendada:** aplicar limites independentes e cumulativos por hash da conta e por IP confiável, mantendo a resposta uniforme para evitar enumeração.

**Status:** Corrigido: limites cumulativos por hash de conta e hash de IP, sem User-Agent na chave e sem armazenar o e-mail em texto na chave.

### P2 — Consultas de calendário e geração de sessões não têm teto de volume

`/api/calendar` valida o formato das datas, mas não rejeita intervalos invertidos ou extensos e materializa todas as sessões no período. `/api/training-sessions/generate` limita o horizonte a 12 semanas, porém carrega todas as tarefas do prestador e cria/retorna o conjunto completo sem limite por número de tarefas, registros ou tamanho de preview. Contas grandes podem causar consultas, payloads e operações em lote demorados.

**Evidência:** `src/app/api/calendar/route.ts:53-90`; `src/app/api/training-sessions/generate/route.ts:110-149, 179-277`.

**Ação recomendada:** validar `startDate <= endDate`, impor janela máxima no calendário e limitar/paginar tarefas, preview e gravações em lotes na geração.

**Status:** Corrigido: calendário limitado a 93 dias e 5.000 sessões; geração valida o corpo, limita tarefas, sessões existentes e preview. Acima dos limites a API pede um escopo menor.

### P2 — A limpeza de mídia examina só uma página e carrega todas as referências

O cron lê todas as URLs de usuários e templates em memória e consulta `utapi.listFiles({ limit: 500 })` uma única vez. A resposta do UploadThing inclui `hasMore`, mas a rotina não percorre páginas. Assim, a memória cresce com o histórico do banco e arquivos órfãos fora da primeira página podem permanecer sem limpeza.

**Evidência:** `src/app/api/cron/cleanup/route.ts:31-64`; tipo de retorno `listFiles` em `node_modules/uploadthing/server/index.d.ts:123-145`.

**Ação recomendada:** paginar referências em lotes, percorrer todas as páginas de arquivos usando `hasMore`/`offset` e manter a janela de 24 horas antes de excluir candidatos.

**Status:** Corrigido: referências são lidas em páginas, todos os arquivos são percorridos por `offset`/`hasMore`, e exclusões são feitas em lotes após a varredura completa. A janela de proteção de 24 horas permanece aplicada. O conjunto de chaves válidas e candidatos ainda escala com os dados totais.

### P2 — Redefinir senha não revoga sessões já abertas

O fluxo de reset atualiza a senha e remove o token de recuperação dentro de uma transação, mas não revoga registros `UserSession`. A sessão NextAuth usa JWT e permanece aceita até expirar, então uma sessão previamente comprometida pode continuar acessando a conta após a recuperação da senha.

**Evidência:** `src/app/api/auth/password/reset/route.ts:82-91`; callbacks de sessão em `src/lib/auth.ts:243-266`; mecanismo disponível em `src/lib/sessionManager.ts:98-133`.

**Ação recomendada:** após redefinir a senha, revogar todas as sessões do usuário (ou incrementar uma versão de credencial validada em cada JWT) e exigir novo login.

**Status:** Corrigido: reset da senha, revogação das sessões existentes e remoção do token são executados na mesma transação.

### P2 — O CSP permite scripts inline em produção

O `script-src` inclui `'unsafe-inline'` em todos os ambientes. Isso reduz a capacidade da CSP de conter scripts injetados, especialmente se surgir uma falha de XSS. O cabeçalho também se aplica globalmente, então nonce/hash precisa ser integrado ao fluxo de renderização antes de remover a permissão.

**Evidência:** `next.config.ts:32-39, 320-330`.

**Ação recomendada:** avaliar CSP com nonce por requisição ou hashes para scripts necessários do Next.js; manter uma política compatível com o App Router e verificar os relatórios antes de endurecer em produção.

**Status:** Corrigido no proxy: nonce aleatório por requisição é encaminhado ao renderizador, e `script-src` não permite `unsafe-inline`. O CSP estático foi removido da configuração global; a política mantém `unsafe-inline` para estilos.

### P2 — A configuração E2E pode reutilizar servidor obsoleto e diverge do número de workers

O Playwright usa `reuseExistingServer: true`, portanto pode testar uma instância já ativa em `localhost:3003` em vez do processo iniciado para a execução. O config fixa `workers: 1`, mas `npm run test:e2e` passa `--workers=3`, substituindo essa configuração e potencialmente concorrendo em fluxos que compartilham contas/estado. Além disso, `webServer.env` define `DATABASE_URL` como string vazia quando não está no ambiente do shell, o que pode sombrear o valor do `.env`.

**Evidência:** `playwright.config.ts:8-25`; `package.json:20-22`.

**Ação recomendada:** separar modo local e CI para reutilização de servidor, alinhar o script ao worker esperado e carregar/verificar explicitamente as variáveis necessárias ao servidor E2E.

**Status:** Corrigido: E2E usa porta e diretório de build dedicados, inicia build/servidor próprios, não reutiliza serviço existente, carrega `.env.test` sem criar `DATABASE_URL` vazio, aguarda até 180 segundos pelo build e alinha workers em 1. A configuração não foi executada nesta rodada.

### P3 — Endpoint público revela se uma conta usa 2FA

`POST /api/auth/check-2fa` retorna `requires2FA: true` apenas para e-mails existentes com 2FA ativo. Isso permite enumerar o estado de segurança de contas, mesmo com rate limit por IP e hash do e-mail.

**Evidência:** `src/app/api/auth/check-2fa/route.ts:11-57`.

**Ação recomendada:** evitar uma resposta pública que diferencie estado de 2FA por e-mail; considerar um fluxo de autenticação que não dependa dessa descoberta antes da verificação de credenciais.

**Status:** Corrigido: o endpoint agora exige e valida e-mail/senha antes de responder se o segundo fator é necessário. Credenciais inválidas e contas sem 2FA recebem `requires2FA: false`; o hash fictício mantém custo de bcrypt para e-mails não encontrados. A tela web envia a senha no preflight protegido pelo mesmo endpoint de origem e continua usando o fluxo de 2FA existente.

### P3 — Sentry coleta 100% das transações em cliente, servidor e edge

As três inicializações definem `tracesSampleRate: 1.0`; o cliente ainda coleta replay de 10% das sessões e 100% dos erros. Em produção com volume elevado, isso pode aumentar custo de observabilidade e trabalho de instrumentação sem amostragem adaptativa.

**Evidência:** `sentry.server.config.ts:7-15`; `sentry.edge.config.ts:7-15`; `src/instrumentation-client.ts:11-35`.

**Ação recomendada:** tornar as taxas configuráveis por ambiente e usar amostragem baseada em volume/rota, preservando captura integral de erros relevantes.

**Status:** Corrigido: amostragem configurável por ambiente e rota; produção usa 10% para transações gerais, 25% para autenticação/pagamento e 0% para health/metrics. Replay usa 5% das sessões e 50% das sessões com erro por padrão. A captura de eventos de erro permanece ativa; os nomes das variáveis estão documentados no README.

## Oportunidades adicionais de melhoria

- Criar painel/alertas para fallback de rate limit, falhas de Redis, duração dos jobs e exclusões de mídia.
- O scanner encontrou 39 ocorrências combinadas de `TODO`, `FIXME`, `XXX`, `HACK`, `@ts-ignore`, `eslint-disable` ou `as any` no código não mobile. Elas precisam de triagem individual; a contagem não implica 39 bugs.
- Validar propostas de índices com `EXPLAIN` em dados representativos. Não foi feita medição real de banco nesta auditoria.

## Cobertura e validação

- Inventário não mobile: 578 arquivos-fonte e de configuração fora de `node_modules`, código gerado e resultados; 18 arquivos em `public` foram inventariados separadamente, incluindo manifest, página offline e workers; 74 rotas de API e 147 arquivos de teste.
- Nesta rodada, ESLint focal nos arquivos alterados dos P3: **0 erros, 0 avisos**. O lint completo não foi repetido nesta rodada.
- Testes unitários/E2E, build, TypeScript completo, auditoria de dependências e análise dinâmica de banco/serviços: **não executados**.
- Arquivos `.env` não foram lidos. Código gerado do Prisma foi excluído da análise manual.

## Reauditoria do checkout atual — 04/12/2026

Esta reauditoria excluiu arquivos e rotas exclusivos de mobile. O inventário estático encontrou 599 arquivos no escopo e 74 rotas de API não mobile. O checkout tinha 273 entradas modificadas, removidas ou não rastreadas; portanto, os achados descrevem o workspace compartilhado, não uma comparação limpa com `HEAD`.

### P1 — Rotas legadas de exercícios permitem escrita entre prestadores

`POST`, `PATCH` e `DELETE` em `/api/client-tasks/[id]/exercises` verificam apenas que o chamador é `PROVIDER` ou `ADMIN`. Não verificam se o prestador é dono da tarefa nem se os IDs de vínculo pertencem à tarefa da URL. Um prestador pode criar exercícios numa tarefa de outro prestador, alterar a ordem ou conteúdo de vínculos conhecidos e excluir vínculos de terceiros. A rota mais nova `/api/client-tasks/[id]/exercises/[exerciseId]` já aplica verificação de propriedade, tornando a diferença entre os endpoints explícita. Os três métodos legados também não aplicam `assertSameOrigin` nem o parser limitado `parseBody`.

**Evidência:** `src/app/api/client-tasks/[id]/exercises/route.ts:319-468`; comparação com `src/app/api/client-tasks/[id]/exercises/[exerciseId]/route.ts:40-127`.

**Ação recomendada:** aplicar verificação de propriedade no `clientTaskId` e no vínculo em cada mutação, validar a correspondência entre o ID da URL e o vínculo e exigir CSRF e corpo limitado antes de manter esses métodos disponíveis.

**Status:** Corrigido nesta rodada: as mutações exigem mesma origem, parseiam payload limitado e validam a propriedade da tarefa e o vínculo dentro da tarefa indicada. Reordenação também valida todos os vínculos e invalida o cache.

### P1 — Segredos TOTP antigos ainda podem estar em texto puro

A criptografia do código já cobre novas sementes e o verificador compartilhado; porém, o script de conversão de valores existentes ainda não foi executado contra o banco. Enquanto existirem linhas antigas, uma exposição do banco ainda pode revelar essas sementes. A execução depende de backup, `DIRECT_URL` e `TWO_FACTOR_ENCRYPTION_KEY` configurados na sequência documentada.

**Evidência:** `scripts/encrypt-totp-secrets.ts:17-40`; procedimento em `README.md:160-166`.

**Ação recomendada:** executar a conversão em janela operacional após backup verificado e conferir que nenhuma semente legada permaneceu.

**Status:** Correção de código preparada; remediação dos dados pendente.

### P2 — Sincronização de sessões lê e retorna um volume sem teto

`POST /api/training-sessions/sync` usa `req.json()` sem limite efetivo de bytes, carrega todas as sessões futuras `SCHEDULED` da tarefa em uma consulta sem `take` e, no preview, serializa todas as sessões que pretende cancelar. Tarefas com histórico futuro grande podem gerar resposta e memória excessivas. Além disso, dias recebidos não são validados: um valor que não exista em `DAY_TO_NUMBER` vira `undefined`; na confirmação, nenhuma sessão corresponde e todas as futuras podem ser excluídas.

**Evidência:** `src/app/api/training-sessions/sync/route.ts:35-46, 77-119, 122-128`.

**Ação recomendada:** validar o payload com schema e limite de bytes, validar todos os dias antes de qualquer mutação e limitar/paginar a leitura e os detalhes do preview.

**Status:** Corrigido nesta rodada: schema Zod estrito com payload de até 64 KB, IDs/ação/dias validados antes da operação e leitura limitada a 5.001 registros para detectar excesso. Acima de 5.000, a rota interrompe sem excluir dados; dentro do limite, preview e confirmação preservam o conjunto completo.

### P2 — Endpoints em lote limitam IDs-pai, mas não o volume de dados retornado

Os endpoints limitam o pedido a 100 clientes/tarefas/threads, mas não limitam os registros filhos. Histórico de avaliações por cliente, tarefas por cliente, exercícios por tarefa e mensagens por thread são retornados sem paginação ou `take`. `GET /api/my-tasks/sync` também carrega todas as tarefas do cliente numa única chamada. O custo de resposta cresce com o histórico, apesar do limite de IDs.

**Evidência:** `src/app/api/client-assessments/bulk/route.ts:10-32`; `src/app/api/client-tasks/bulk/route.ts:11-38`; `src/app/api/client-task-exercises/bulk/route.ts:44-111`; `src/app/api/feedback/messages/bulk/route.ts:9-43`; `src/app/api/my-tasks/sync/route.ts:10-35`.

**Ação recomendada:** adotar cursor/paginação ou tetos explícitos por coleção filha; para mensagens, retornar somente uma janela recente com cursor de continuação.

**Status:** Corrigido nesta rodada: avaliações, tarefas, exercícios por tarefa e mensagens agora usam páginas limitadas a 100 itens com ordenação estável; os clientes de sincronização percorrem as páginas até o fim. `/api/my-tasks/sync` também recebe `limit`/`skip` e a sincronização do cliente percorre as páginas.

### P2 — Busca de exercícios ignora a consulta e só alcança a primeira página

O cliente envia `q` e filtra resultados localmente, mas `GET /api/exercise-templates` não lê `q` e retorna até 100 itens ordenados por data. O cliente também não percorre `skip`/páginas nessa chamada. Quando há mais de 100 templates, busca e seleção não encontram itens fora da primeira página.

**Evidência:** `src/features/exercises/api.ts:25-46`; `src/features/exercises/useExercises.ts:38-61`; `src/app/api/exercise-templates/route.ts:13-57`.

**Ação recomendada:** aplicar busca no servidor e permitir navegação/paginação até os itens seguintes, preservando os filtros de propriedade e visibilidade.

**Status:** Corrigido nesta rodada: `GET /api/exercise-templates` aplica `q` em nome, descrição e dicas, preservando escopo de acesso; os parâmetros `limit`/`skip` continuam disponíveis para percorrer os resultados.

### P2 — Testes de serviços estão incompatíveis com as respostas paginadas

`npx tsc --noEmit --pretty false` falhou com 11 erros em `tests/unit/services/exerciseService.test.ts` e `tests/unit/services/todoService.test.ts`: os testes indexam/filtram os resultados como arrays, mas os serviços agora retornam `{ items, nextCursor }`. `tsconfig.json` inclui `**/*.ts` e `**/*.tsx` e não exclui `tests`; assim, o typecheck falha e pode bloquear o typecheck do build. O build não foi executado para confirmar o efeito no pipeline.

**Evidência:** `tsconfig.json:35-53`; `src/features/exercises/server/exerciseService.ts:66-91`; `src/features/todos/server/todoService.ts:7-17`; erros observados nos dois arquivos de teste citados.

**Ação recomendada:** atualizar os testes para o contrato paginado e adicionar casos de cursor/limite, ou excluir testes de unidade do typecheck de produção sem removê-los da execução Vitest.

**Status:** Corrigido nesta rodada: assertions unitárias agora usam `items`/`nextCursor`, os contratos esperados incluem `take` e ordenação estável, e o teste de integração da rota passa o contexto da rota. Testes não foram executados nesta rodada.

### Validação desta reauditoria

- `npm run lint`: **0 erros e 82 avisos**. Os avisos incluem atualizações de estado dentro de efeitos, chamadas impuras como `Date.now()` durante render e imports/variáveis não usados em testes/scripts.
- ESLint focal nos arquivos de aplicação e contratos alterados nesta rodada: **0 erros e 0 avisos**.
- `git diff --check` nos arquivos desta rodada: sem problemas de whitespace; o checkout já continha avisos em arquivos Prisma gerados fora deste escopo de edição.
- `npx tsc --noEmit --pretty false`: **passou sem erros** após as correções desta rodada.
- Testes Vitest/E2E, build, auditoria de dependências e consultas ao banco/serviços externos não foram executados. Arquivos `.env` não foram lidos.

## Auditoria completa do checkout atual — 04/12/2026

### Escopo e método

Esta passagem percorreu a estrutura e os arquivos do projeto fora de `mobile`, `node_modules`, builds, cobertura, resultados e código Prisma gerado. Incluiu as 74 rotas de API não mobile, páginas App Router, componentes, hooks, serviços, schema/migrations Prisma, configuração Next/PWA, scripts, worker web, documentação e árvore de testes. Foram usados inventário de arquivos, buscas estáticas de handlers HTTP, autenticação, CSRF, parse de corpos, consultas Prisma e marcadores de manutenção, além de revisão manual dos fluxos de recompensas, avaliações e badge de feedback. A árvore compartilhada tinha 276 entradas modificadas/removidas/não rastreadas; não foi possível atribuir as diferenças ao trabalho desta auditoria.

### P1 — Conversão das sementes TOTP antigas continua pendente

Os caminhos de criação e verificação já criptografam/descriptografam as novas sementes, mas isso não converte registros criados antes da mudança. Até a execução do script de migração sobre a base real, valores legados ainda podem permanecer em texto puro. É um risco operacional confirmado, não uma falha nova do fluxo criptográfico atual.

**Evidência:** `scripts/encrypt-totp-secrets.ts:17-40`; `src/lib/totpSecret.ts`; procedimento em `README.md:160-166`.

**Ação recomendada:** executar a conversão em janela operacional, com backup verificado, `DIRECT_URL` e chave de criptografia configurados; depois validar que não restam sementes legadas. Nenhum banco ou `.env` foi acessado nesta auditoria.

**Status:** O script agora valida em páginas que não restaram sementes em texto puro e encerra com erro se encontrar alguma. A conversão dos dados ainda está pendente de execução operacional com backup, `DIRECT_URL` e chave disponíveis.

### P2 — Recompensas de XP podem ser duplicadas ou perdidas sob concorrência

`claimDailyBonus` consulta se o bônus está disponível, lê novamente o usuário e depois atualiza o streak e concede XP em operações separadas. Duas requisições simultâneas podem passar pela checagem e ambas conceder a recompensa diária. Além disso, `awardXP` calcula `user.xp + amount` em memória e grava o total absoluto; duas concessões simultâneas podem sobrescrever uma à outra e perder XP. O rate limit por minuto não garante exclusão mútua nem idempotência.

**Evidência:** `src/lib/dailyBonusService.ts:101-153`; `src/lib/xpService.ts:157-180`; `POST /api/me/daily-bonus` em `src/app/api/me/daily-bonus/route.ts`.

**Ação recomendada:** tornar a reivindicação idempotente/atômica (por exemplo, ledger ou atualização condicional por dia dentro de transação) e atualizar XP com incremento atômico na mesma unidade transacional da concessão.

**Status:** Corrigido no código: `awardXP` atualiza XP e nível com uma instrução SQL atômica e mantém o nível monotônico. A reivindicação diária usa compare-and-set sobre o último timestamp e atualiza streak, XP e nível na mesma instrução; chamadas concorrentes adicionais não modificam a linha.

### P2 — Histórico de avaliações é lido sem paginação nos endpoints usados pelo app

`GET /api/clients/[id]/assessments` e `GET /api/my-assessments` retornam todo o histórico do cliente em uma consulta sem `take`/cursor. Os clientes web e a sincronização offline consomem essas rotas diretamente. O volume e a serialização crescem continuamente para clientes com histórico longo; a paginação aplicada aos endpoints bulk não cobre esses endpoints individuais.

**Evidência:** `src/app/api/clients/[id]/assessments/route.ts:49-51`; `src/app/api/my-assessments/route.ts:26-28`; `src/features/assessments/api.ts:41-43`; `src/features/assessments/useMyAssessments.ts:48`.

**Ação recomendada:** aplicar cursor/limite também às duas rotas e atualizar a listagem e a sincronização para buscar páginas, mantendo a ordenação estável por data e ID.

**Status:** Corrigido no código: ambas as rotas limitam a 100 registros por consulta, ordenam por data e ID e aceitam `skip` até 1.000.000; os clientes percorrem as páginas e falham explicitamente se excederem essa profundidade.

### P2 — O badge de feedback varre todas as conversas a cada 15 segundos

`GET /api/feedback/badge` busca todas as threads do usuário e a última mensagem de cada uma para contar não lidas. O hook `useUnreadBadge` repete essa consulta a cada 15 segundos, inclusive nas barras de navegação. O custo cresce com todas as conversas históricas do prestador/cliente e com o número de sessões ativas, apesar do endpoint retornar apenas um número.

**Evidência:** `src/app/api/feedback/badge/route.ts:20-36`; `src/features/feedback/useUnreadBadge.ts:13-23`.

**Ação recomendada:** calcular a contagem no banco sobre as últimas mensagens com uma consulta agregada apropriada, ou manter estado de leitura/contagem incremental; reduzir polling quando a página não estiver visível.

**Status:** Corrigido no código: uma consulta SQL agregada retorna somente a contagem, com fallback do Prisma para conexão direta quando Accelerate excede a cota. O polling caiu para 30 segundos e não atualiza com a aba oculta ou offline.

### P3 — Avisos de lint permanecem amplos e source maps de workers estão publicados

O lint completo terminou sem erros, mas reportou 82 avisos, incluindo estado síncrono em efeitos, funções impuras durante render, dependências/variáveis não usadas e padrões de hooks. Também há três source maps rastreados em `public` com `sourcesContent` embutido para workers/bootstrap e dependências. A revisão dos mapas encontrados não mostrou código de segredo; a observação é de higiene de release e exposição desnecessária de fontes de cliente.

**Evidência:** saída de `npm run lint`; `public/fallback-ce627215c0e4a9af.js.map`; `public/swe-worker-5c72df51bb1f6ee0.js.map`; `public/worker-863ce9cc7fbde0ed.js.map`; `next.config.ts` configura remoção de source maps pelo plugin Sentry, mas esses mapas públicos permanecem rastreados.

**Ação recomendada:** triagem gradual dos avisos por efeito em render/performance e remover mapas públicos de produção ou gerar esses artefatos apenas fora de `public`, preservando os mapas privados de observabilidade.

### Oportunidades de manutenção e performance

- Há componentes não mobile acima de 25 KB, incluindo `ExercisesDrawer.tsx`, `ClientProviderTasksClient.tsx`, `ClientTaskExercisesEditor.tsx`, `ClientGrid.tsx` e `InitialSync.tsx`. São candidatos a extração de lógica e redução de re-render; o tamanho sozinho não prova lentidão.
- Consultas sem `take` também aparecem em alguns caminhos limitados pela relação ou por uma janela temporal. Devem ser acompanhadas com métricas e dados reais antes de serem classificadas como defeitos; não foram extrapoladas automaticamente do scanner.
- O endpoint de upload de imagem não foi considerado achado desta passagem porque não há consumidor web em `src`; sua implementação é mobile-oriented e ficou fora do escopo solicitado.

### Validação e limites

- `npx tsc --noEmit --pretty false`: **passou sem erros**.
- ESLint focal nos arquivos desta rodada: **0 erros e 0 avisos**.
- `npm run lint`: **0 erros e 82 avisos**.
- Não foram executados testes Vitest/E2E, build, auditoria de dependências com rede, consultas a banco/serviços ou migrações. `.env` não foi lido. Os resultados e achados se referem à análise estática do checkout atual.

## Reauditoria completa do checkout — 04/12/2026

### Escopo atualizado

Repeti o inventário fora de `mobile`, excluindo dependências instaladas, builds, cobertura, resultados e código Prisma gerado. A passagem atual encontrou 600 arquivos, incluindo 74 rotas de API não mobile e 118 módulos de teste tipados. Foram revistos handlers e autorização, limites/paginação das consultas, fluxos de XP e avaliações, badge de feedback, service worker e artefatos públicos, além das configurações e documentos do projeto. O checkout compartilhado tinha 283 entradas modificadas, removidas ou não rastreadas; esse número descreve o estado observado e não atribui autoria.

### Situação dos achados anteriores

- **P1 operacional — migração das sementes TOTP:** continua pendente a execução do script na base real. O código e o script foram revisados; nenhuma base foi acessada nesta passagem.
- **P2 — concorrência de XP/bônus, histórico de avaliações e badge de feedback:** as correções descritas na seção anterior permanecem presentes: atualizações atômicas, paginação individual e agregação SQL com polling condicionado à visibilidade.
- **P3 — avisos de lint e source maps públicos:** continuam presentes. A contagem do lint nesta passagem é 79 avisos e zero erros; há três mapas de source rastreados sob `public`, com conteúdo fonte incorporado.

### P3 — Listagem individual de exercícios cresce sem limite por tarefa

`GET /api/client-tasks/[id]/exercises` carrega todos os vínculos de exercícios da tarefa com `findMany`, sem `take` ou cursor. O acesso à tarefa é verificado pelo papel e proprietário antes da consulta, o que limita o escopo por usuário, mas não limita a quantidade de itens de uma tarefa. Com tarefas excepcionalmente grandes, aumentam leitura, serialização, resposta e preenchimento do cache Redis. Não há evidência nesta análise de que tarefas normais atinjam volume problemático; é um limite de escala, não um defeito confirmado de autorização ou consistência.

**Evidência:** `src/app/api/client-tasks/[id]/exercises/route.ts`, consulta `clientTaskExercise.findMany` no handler GET.

**Ação recomendada:** definir um teto de produto para exercícios por tarefa ou adicionar paginação compatível com o editor e o cache, caso telemetria indique listas grandes. Evitar impor um limite que corte silenciosamente treinos válidos.

### Oportunidades condicionais de volume

- A rota de conquistas limita sessões concluídas a uma janela de 90 dias, mas não limita a quantidade de sessões nessa janela. A janela temporal é uma proteção útil; agregação no banco pode ser considerada se métricas mostrarem volume elevado.
- A rota de debug de push retorna apenas subscriptions do próprio usuário autenticado e fica bloqueada em produção. Seu resultado não contém o endpoint Web Push completo; não foi confirmado vazamento de credenciais.
- O service worker atual usa precache com limpeza de caches obsoletos e `CacheFirst` de assets estáticos versionados. Não foi confirmado o problema de cache obsoleto descrito em auditorias antigas.

### Verificações e limites desta passagem

- `npx tsc --noEmit --pretty false`: passou sem erros.
- `npm run lint`: zero erros e 79 avisos.
- Foram recontados 600 arquivos, 74 rotas de API e 118 módulos de teste fora do mobile.
- Testes Vitest/E2E e build não foram executados. Também não houve auditoria de dependências que exigisse rede, acesso a banco, execução de migrações ou leitura de `.env`.

**Conclusão:** não identifiquei novo P1 ou P2 de código nesta reauditoria estática. O P1 operacional TOTP permanece pendente; os itens novos/atuais são P3 e oportunidades condicionais de escala. A conclusão não substitui testes de execução nem observação de produção.

## Correções dos P3 — 04/12/2026

### Exercícios por tarefa — corrigido

`GET /api/client-tasks/[id]/exercises` agora aplica páginas de até 100 itens, aceita `skip` até 1.000.000 e usa ordenação estável por `order` e `id`. O cliente web percorre as páginas para manter a lista completa no editor e na sessão. O Redis armazena páginas separadas por tarefa, versão, limite e offset; mutações incrementam a versão, tornando entradas antigas inacessíveis sem uma varredura de chaves. Cada consulta e resposta fica limitada; uma coleção muito grande ainda pode exigir várias chamadas sequenciais no cliente.

### Source maps públicos — corrigido

Configurei Workbox para não gerar source maps dos workers e removi os arquivos `.map` existentes em `public` (três rastreados e dois artefatos locais gerados), além das referências de source map do service worker. A verificação local encontrou zero `.map` em `public`.

### Avisos de lint — reduzidos; há residual

Removi imports/variáveis sem uso nos testes e scripts, nomes de erro descartados e funções anônimas nos cenários k6. Corrigi também os acessos antes da declaração, o uso de `Date.now()` no render e a atualização de refs durante render. O lint caiu de 79 para 17 avisos, sem erros. Os 17 restantes são `react-hooks/set-state-in-effect` em formulários, modais e componentes de dados. São sincronizações com props ou inicialização/carregamento de UI; uma remoção ampla sem testes poderia mudar quando dados e formulários aparecem. Mantive os avisos visíveis para triagem, sem silenciar a regra.

### Verificação desta rodada

- `npx tsc --noEmit --pretty false`: passou.
- ESLint: zero erros e 17 avisos.
- `git diff --check` nos arquivos de código alterados: passou.
- Não executei Vitest/E2E ou build. As alterações de paginação e fluxo de formulários ainda precisam de cobertura de execução antes do deploy.

**Estado:** os P3 de source maps e consulta sem limite foram corrigidos. O item de lint foi reduzido, mas permanece aberto pelos 17 avisos de efeitos React descritos acima.

## Reauditoria completa de acompanhamento — 04/12/2026

### Escopo e estado do checkout

Esta varredura excluiu `mobile/`, a rota mobile, `app.json` e `capacitor.config.ts`, além de dependências, builds, cobertura, resultados e Prisma gerado. O inventário não mobile encontrou 594 arquivos: 583 arquivos de fonte/configuração/documentação, 74 rotas web de API e 144 módulos de teste. O checkout compartilhado tinha 318 entradas modificadas, removidas ou não rastreadas; não atribuí essas mudanças a esta auditoria. Fiz revisão estática de rotas, autorização, limites de consulta e validação de entrada, serviços, schema/migrations, configuração Next/PWA, workers, scripts e documentação.

### P1 operacional — conversão das sementes TOTP continua pendente

As novas sementes são criptografadas, mas valores legados ainda podem estar em texto puro até a execução de `scripts/encrypt-totp-secrets.ts` na base real. O script foi revisto; esta rodada não acessou banco, não leu `.env` e não aplicou a conversão porque `DIRECT_URL` e `TWO_FACTOR_ENCRYPTION_KEY` não estão configuradas no ambiente de execução. A migração segue pendente até haver backup verificado, chave nos runtimes e conexão explicitamente apontada para a base alvo.

### P2 — API aceita vincular template privado de outro prestador

`POST /api/client-tasks/[id]/exercises` aceitava `exerciseTemplateId` positivo e gravava o valor depois de verificar a propriedade da tarefa, sem validar se o template é público ou pertence ao prestador. A listagem posterior buscava pelo ID sem filtro de `ownerId`/`isPublic` e retornava nome e grupo muscular. O endpoint normal de templates aplica esse filtro, então a rota de exercícios contornava a regra de visibilidade e permitia que um prestador autenticado descobrisse dados básicos de templates privados por IDs.

**Evidência:** `src/app/api/client-tasks/[id]/exercises/route.ts:248-255, 319-323, 353, 391, 422`; comparação de visibilidade em `src/app/api/exercise-templates/route.ts:27`; `src/app/api/client-task-exercises/bulk/route.ts:94, 107` também inclui templates vinculados e busca músculos pareados sem filtro de visibilidade.

**Correção nesta rodada:** gravação e atualização agora exigem template público ou pertencente ao prestador; a mesma validação cobre pares de superset. As listagens individual e bulk filtram os detalhes pelo acesso do usuário ou pelo prestador dono da tarefa, removem referências pareadas inacessíveis e preservam o acesso administrativo.

### P2 — Listagem geral de sessões não limita intervalo nem volume

`GET /api/training-sessions` exigia datas, mas não validava que fossem datas reais, não limitava a extensão do intervalo e não paginava/limitava o resultado. O serviço `listSessionsForPeriod` executava `findMany` sem `take`, enquanto incluía dados da tarefa/cliente; a rota também aceitava qualquer valor em `status` e o encaminhava ao Prisma por cast. Uma chamada autenticada podia pedir intervalos arbitrariamente grandes, elevando memória, CPU, latência e tamanho da resposta; datas/status malformados podiam virar erro 500.

**Evidência:** `src/app/api/training-sessions/route.ts:28-46`; `src/features/training-sessions/server/trainingSessionService.ts:93-119`; limite distinto de calendário em `src/app/api/calendar/route.ts`.

**Correção nesta rodada:** a rota valida datas reais `YYYY-MM-DD`, estados do enum e `clientId`, limita o intervalo a 93 dias e rejeita resultados acima de 5.000. A consulta lê no máximo 5.001 linhas e ordena por data e ID; o consumidor existente continua recebendo o mesmo array.

### P1/P2 já corrigidos e revalidados no código

- As atualizações concorrentes de XP/bônus continuam atômicas.
- As rotas individuais de avaliações continuam limitadas e paginadas.
- O badge de feedback continua usando agregação e polling condicionado à visibilidade.
- A consulta de exercícios por tarefa usa páginas de 100 itens, ordenação estável e cache por versão invalidado nas mutações.
- A listagem de sessões valida entradas e limita período/volume; vínculos e retornos de templates respeitam visibilidade.
- Não encontrei source maps em `public` no estado atual.

### P3 — configuração de source maps não cobre explicitamente workers customizados

O checkout atual não contém `.map` em `public`, mas `workboxOptions.sourcemap: false` configura o Workbox/worker gerado. O `next-pwa` compila o custom worker em uma child compilation separada; essa compilação segue o webpack pai e não recebe esse campo de `workboxOptions`. Os mapas anteriormente encontrados (`fallback-*`, `swe-worker-*` e `worker-*`) podem voltar em um build. Como não executei build nesta passagem, a ausência atual dos arquivos não prova que a geração foi bloqueada.

**Evidência:** `next.config.ts:47-50`; compilação customizada em `node_modules/@ducanh2912/next-pwa/dist/index.js` (`buildCustomWorker`/`ChildCompilationPlugin`); histórico dos mapas descrito na seção P3 anterior.

**Ação recomendada:** desabilitar source maps especificamente na child compilation ou remover `.map` dos artefatos de publicação após o build e verificar o conteúdo final do diretório `public`.

### Oportunidades condicionais de desempenho

- `ClientTaskExercise` tem índice apenas em `clientTaskId`, enquanto a listagem ordena por `clientTaskId`, `order` e `id`. Um índice composto pode ajudar tarefas grandes; validar com `EXPLAIN` e volume real antes de adicionar migration.
- `listSessionsForPeriod` é o caminho vivo sem limite apontado acima. Outros helpers server-side antigos de listas também não paginam, mas não encontrei consumidores da aplicação para esses helpers; confirmar/remover antes que voltem a ser usados.
- A consulta de conquistas limita sessões a 90 dias, mas não quantidade. Manter métricas de volume antes de movê-la para agregação no banco.

### Verificações e limites

- `npx tsc --noEmit --pretty false`: passou.
- `npm run lint`: zero erros e 17 avisos, todos `react-hooks/set-state-in-effect` em formulários, modais e componentes de dados.
- `npm ls --depth=0` completou; a instalação local reporta dois pacotes extraneous (`@emnapi/runtime` e `@img/sharp-wasm32`), sem falha do comando. Não fiz auditoria de vulnerabilidades de dependências.
- Testes Vitest/E2E e build não foram executados. Nenhum banco, migration ou `.env` foi acessado.

**Conclusão:** os dois P2 identificados nesta passagem foram corrigidos no código. Permanece pendente apenas o P1 operacional TOTP, pois as credenciais de migração não estão configuradas neste ambiente e a base/backup não foram confirmados. O risco de source maps foi reduzido no estado atual, mas a proteção contra regeneração pelo custom worker ainda precisa ser confirmada/corrigida.

## Auditoria estática completa do checkout — 04/12/2026

### Escopo e método

Inventariei 594 arquivos não mobile (excluindo `mobile/`, `/api/mobile`, `app.json`, `capacitor.config.ts`, dependências, builds, Prisma gerado e resultados); o escopo contém 74 rotas web de API e 147 arquivos de teste. O checkout compartilhado tinha 318 entradas modificadas/removidas/não rastreadas, portanto as observações descrevem o estado presente e não atribuem autoria. Revisei rotas/autorização/validação e consultas, autenticação/CSRF/rate limit, gamificação, sessões, tarefas, avaliações, feedback, templates, sincronização offline, PWA/CSP, configuração, schema/migrations, scripts, documentação e padrões de cliente. Usei buscas estruturais para ampliar a triagem e leitura direta dos caminhos apontados; varreduras por padrão foram tratadas como pistas, não como prova isolada.

### P1 operacional — sementes TOTP legadas podem continuar em texto puro

A aplicação criptografa novas sementes, mas não há evidência de que `scripts/encrypt-totp-secrets.ts` tenha sido executado na base real. Enquanto registros antigos permanecerem em texto puro, uma exposição do banco revela segredos de segundo fator. Esta auditoria não abriu `.env`, não acessou banco e não executou migração; o item operacional permanece aberto até execução com chave implantada e backup verificado.

**Evidência:** `src/lib/totpSecret.ts`; `src/app/api/me/2fa/setup/route.ts`; `scripts/encrypt-totp-secrets.ts`; procedimento em `README.md`.

### P2 — Conclusões repetidas de treino concedem XP mais de uma vez

`completeSession` não exige que a sessão esteja em estado diferente de `COMPLETED`: toda chamada atualiza a linha e executa novamente streak, badges e `awardXP`. Duas chamadas concorrentes também podem passar pelo mesmo fluxo. A rota de conclusão não tem limite próprio. O caminho de marcar o dia da tarefa também chama gamificação sempre que recebe `done: true`, sem verificar se o dia já estava concluído. Um cliente autenticado pode repetir as chamadas e inflar XP/leaderboard; falha após gravar a conclusão pode ainda deixar o treino concluído sem recompensa, pois o processamento de gamificação é capturado e não há reconciliação.

**Evidência:** `src/features/training-sessions/server/trainingSessionService.ts:270-371`; `src/app/api/training-sessions/[id]/route.ts:48-83`; `src/app/api/client-tasks/[id]/day-done/route.ts:193-261`; `src/features/tasks/server/clientTaskService.ts:185-214`.

**Ação recomendada:** tornar a transição de conclusão condicional e conceder recompensa com idempotência por sessão/dia, de modo que repetição e concorrência não emitam uma segunda recompensa; definir tratamento/reconciliação de falhas parciais.

### P2 — Calendário de atividade das conquistas não retorna sessões do cliente

A página de conquistas aceita qualquer usuário autenticado, e o endpoint também não restringe papel. Porém, a consulta da atividade filtra `ClientTask.ownerId` por `user.id`, relação que identifica o prestador, não o cliente logado. Para `CLIENT`, a consulta não encontra suas sessões; `activityDays` fica vazio e o calendário de atividade não aparece, embora o restante das conquistas carregue.

**Evidência:** `src/app/(protected)/conquistas/page.tsx:17-29`; `src/app/api/me/achievements/route.ts:19-20, 59-79`; o acesso de cliente está modelado por `Client.authUserId` no schema.

**Ação recomendada:** filtrar clientes por `clientTask.client.authUserId` e prestadores por `clientTask.ownerId`, preservando o caso de administrador conforme o contrato do produto.

### P3 — Agregação de conquistas ainda materializa todo o histórico de 90 dias

`GET /api/me/achievements` limita a janela temporal a 90 dias, mas busca todas as sessões nesse período, ordena e agrupa em memória; a consulta não tem `take` nem agregação SQL. A geração atual tem teto por requisição, mas chamadas repetidas podem acumular volume. É risco condicional de latência/memória conforme o crescimento da base, não evidência de lentidão observada.

**Evidência:** `src/app/api/me/achievements/route.ts:33-79, 137-151`.

**Ação recomendada:** medir volume e latência; se o conjunto crescer, mover contagem/agrupamento por dia para o banco ou manter um agregado atualizado na conclusão.

### P3 — Chave offline co-localizada com os dados cifrados

O cliente exporta a chave AES-GCM bruta para `localStorage` e guarda os dados cifrados em IndexedDB. A restauração agora valida a identidade do usuário, corrigindo a troca de conta, mas uma cópia do perfil/browser que contenha os dois armazenamentos permite descriptografar os dados. A cifra oferece proteção limitada contra extração isolada do IndexedDB e não protege contra JavaScript executado na mesma origem.

**Evidência:** `src/lib/dexieCrypto.ts:116-151, 163-185`; restauração condicionada ao ID em `src/components/InitialSync.tsx`.

**Ação recomendada:** documentar o modelo de ameaça e evitar descrever essa cifra como proteção contra comprometimento do perfil de navegador; se esse nível de proteção for requisito, rever onde a chave pode persistir.

### Higiene de dados e oportunidades de escala

- `src/lib/offline/userAndGamificationSync.ts:34-37` escreve e-mails de contas no console do navegador; `src/lib/pushNotifications.ts:146` escreve um token Expo completo quando inválido. Remover ou mascarar identificadores/tokens reduz exposição em logs de cliente e coletores de console.
- A rota de debug de push carrega todas as subscriptions do próprio usuário, mas é bloqueada em produção; manter esse comportamento e considerar limite defensivo se continuar habilitada em ambientes compartilhados.
- Há consultas com janela temporal ou escopo por usuário que não usam paginação (incluindo conquistas e subscriptions); priorizar as que mostrarem crescimento via telemetria em vez de adicionar limites silenciosos que cortem dados.
- O diretório `public` não contém `.map` no estado atual. A geração de produção e o worker customizado não foram verificados com build, então a ausência local não confirma que mapas não serão recriados.
- `getClientIp` só confia em cabeçalhos proxy quando `RATE_LIMIT_TRUSTED_IP_HEADER` está configurada; confirmar que a implantação sobrescreve esse cabeçalho antes de confiar nele para limites por IP. Sem isso, o limitador ainda usa chaves por conta nos fluxos críticos de autenticação.

### Achados anteriores revalidados

- A autorização das mutações legadas de exercícios verifica a propriedade da tarefa e dos vínculos; a mesma origem e o parser com limite estão presentes.
- A sincronização de sessões valida schema/dias e limita leitura/preview a 5.000 registros.
- A listagem geral de sessões valida datas/status, limita janela e volume; vínculos e respostas de templates respeitam visibilidade pública ou do dono da tarefa.
- CSRF e rate limit estão presentes nos fluxos de login/2FA, recuperação de senha e mutações sensíveis revisados. `/api/test/perf-check` exige opt-in e chave fora de produção; `/api/push/debug` retorna dados do próprio usuário e é bloqueado em produção.
- `.env` e `.env.test` estão ignorados e não aparecem como arquivos rastreados. Não li seus conteúdos.

### Verificações e limites

- `npx tsc --noEmit --pretty false`: passou.
- `npm run lint`: zero erros e 17 avisos `react-hooks/set-state-in-effect` em formulários, modais e componentes com sincronização de estado.
- Busca atual encontrou zero source maps sob `public`.
- Não executei Vitest/E2E, build, auditoria de dependências com rede, consultas a banco ou migrações. Sem observação de produção, não quantifiquei latência, cardinalidade ou impacto real dos pontos de escala.

**Conclusão:** a varredura encontrou dois P2 de código que merecem correção — emissão repetível de recompensas e calendário de atividade vazio para clientes — além do P1 operacional TOTP pendente. Os pontos P3 dependem de volume/telemetria ou do modelo de ameaça offline. Nenhum arquivo mobile foi incluído no escopo.

## Fechamento de achados P — 04/12/2026

### Corrigidos no código

- **P2 — Recompensa repetida:** a conclusão de sessão agora é uma transição condicional de estado; somente a primeira chamada que altera a sessão para `COMPLETED` segue para gamificação. A atualização mantém o filtro de propriedade do cliente/prestador, inclusive na própria mutação. O toggle diário bloqueia a linha da tarefa em transação e só recompensa quando o estado realmente muda.
- **P2 — Calendário de conquistas vazio para cliente:** o escopo agora depende do papel autenticado: login do cliente, dono da tarefa para prestador e todas as tarefas para admin.
- **P3 — Agregação de atividade:** contagem e agrupamento UTC por dia passaram para PostgreSQL; a API já não materializa em memória todas as sessões dos últimos 90 dias.
- **P3 — Dados pessoais em logs offline:** removidos e-mails dos logs de sincronização. A cifra offline continua sendo proteção contra cópia isolada do IndexedDB; a chave segue no mesmo perfil do navegador e não protege contra comprometimento da origem/perfil. Isso permanece uma limitação de arquitetura e deve ser tratado como risco aceito enquanto o requisito do produto permitir armazenamento offline local.
- **P3 — Source maps públicos:** o build desabilita browser source maps e executa `scripts/strip-public-sourcemaps.mjs` após a compilação para retirar `.map` de `public`, inclusive mapas gerados pelo worker customizado.

### Pendências operacionais / evidência necessária

- **P1 — Migração TOTP legada:** não executada. O ambiente não tem `DIRECT_URL` nem `TWO_FACTOR_ENCRYPTION_KEY` disponíveis ao processo; também não há confirmação de backup verificado. A execução requer ambiente/segredos configurados e backup confirmado.
- **IP confiável no rate limit:** confirmar na implantação que o proxy sobrescreve o cabeçalho configurado em `RATE_LIMIT_TRUSTED_IP_HEADER`.
- **Índice/migrations preparados:** aplicar somente na base alvo pelo processo normal de deploy e confirmar estado/métricas; nenhuma migration foi executada nesta rodada.
- **Push/Expo:** o achado de token completo está em integração de push voltada ao app móvel e foi deixado fora do escopo conforme instrução do usuário.

**Validação desta rodada:** `npx tsc --noEmit --pretty false` e ESLint direcionado aos arquivos alterados passaram. O relatório de lint anterior ainda contém 17 avisos preexistentes `react-hooks/set-state-in-effect` em arquivos fora desta correção. `git diff --check` acusa whitespace em código Prisma gerado já modificado no checkout, fora dos arquivos desta rodada. Testes, build e operações de banco não foram executados.


## Reauditoria estática — 04/12/2026

### Escopo

Continuação da varredura do checkout atual, mantendo excluídos `mobile/`, `/api/mobile` e código dedicado ao app nativo. O inventário anterior desta auditoria cobre 594 arquivos não mobile, 74 rotas web de API e 147 arquivos de teste. O checkout segue com centenas de alterações locais; os itens abaixo descrevem o código observado e não atribuem autoria. Não li `.env`/`.env.test`, não acessei banco, não rodei migrações, testes ou build.

### P1 — Criação de thread de feedback permite vínculos entre tenants

`POST /api/feedback/thread` verifica que o PROVIDER autenticado corresponde a `trainerId`, mas não confirma que `clientId` é cliente dele nem que `clientTaskId` pertence àquele cliente e ao mesmo prestador. Para CLIENT, verifica somente que `clientId` pertence ao usuário autenticado; não valida se a tarefa e o prestador informado correspondem à relação real. Em seguida, o serviço cria/busca a thread com esses IDs e retorna dados selecionados do cliente/tarefa. A autorização posterior da thread permite acesso ao `trainerId` gravado, então um prestador pode gravar uma thread apontando para cliente/tarefa de outro prestador e ler seus dados retornados.

**Evidência:** `src/app/api/feedback/thread/route.ts:64-88`; criação e retorno em `src/features/feedback/server/feedbackService.ts:18-62`; autorização de leitura em `src/app/api/feedback/thread/[id]/route.ts:18-51`.

**Ação recomendada:** validar em uma transação que cliente, tarefa e prestador formam o mesmo vínculo; para CLIENT, derivar/validar o prestador pelo proprietário real do cliente em vez de confiar no ID enviado. Não retornar a thread antes da checagem completa.

### P1 — Revogação de sessão falha aberta quando o banco não responde

`isSessionRevoked` captura qualquer erro da consulta e retorna `false`. O callback JWT de autenticação consulta esse estado e também tolera falha, portanto tokens associados a sessões revogadas podem continuar aceitos durante indisponibilidade/erro de banco. O registro da sessão no login também captura e suprime falhas, deixando o token sem registro necessário para a revogação funcionar. Além disso, a consulta ao banco no callback JWT adiciona custo por renovação/uso autenticado.

**Evidência:** `src/lib/sessionManager.ts:24-53,59-70`; callback JWT em `src/lib/auth.ts` (busca por `isSessionRevoked` e `sessionId`).

**Ação recomendada:** definir comportamento fail-closed para sessão cujo estado não pode ser verificado, tornar o registro parte confiável do fluxo de login e medir/cachear a verificação sem ampliar a janela de validade após revogação.

### P2 — Troca de senha não encerra sessões existentes

A rota autenticada de troca de senha atualiza `passwordHash`, mas não marca sessões `UserSession` como revogadas. A redefinição de senha já revoga sessões em outro fluxo, criando comportamento inconsistente: uma troca feita pelo usuário não invalida tokens previamente emitidos, inclusive em outros dispositivos.

**Evidência:** `src/app/api/me/password/route.ts:79-106`; comparação: `src/app/api/auth/password/reset/route.ts` atualiza senha e revoga sessões na mesma operação lógica.

**Ação recomendada:** após validar a senha atual, atualizar hash e revogar as demais sessões em transação; preservar apenas a sessão atual se esse for o comportamento desejado pelo produto.

### P2 — Eventos Stripe podem desalinhar assinatura e acesso Pro

O checkout cria uma nova Checkout Session em toda chamada e não usa chave de idempotência nem verifica assinatura existente. O webhook não mantém ledger de eventos processados. `customer.subscription.deleted` desativa o Pro pelo customer, sem confirmar que o ID da assinatura removida ainda é a assinatura corrente; `customer.subscription.updated` altera apenas a data de cancelamento, sem sincronizar status. Eventos Stripe podem ser duplicados ou entregues fora de ordem, portanto a ordem de chegada não deve controlar o estado final sem deduplicação e verificação do objeto atual ([documentação do Stripe](https://docs.stripe.com/webhooks#event-ordering)).

**Evidência:** `src/app/api/checkout_sessions/route.ts:24-55`; `src/app/api/webhooks/stripe/route.ts:68-103`.

**Ação recomendada:** registrar `event.id` com unicidade, tratar eventos de forma idempotente, reconciliar status/ID da assinatura atual e aplicar chave de idempotência/controle de checkout duplicado por usuário.

### P2 — Endpoint Web Push aceita destino sem validação de URL

O endpoint de inscrição aceita qualquer string como endpoint web e não exige as chaves de Web Push. O serviço usa o valor persistido em `webpush.sendNotification`. Isso abre um caminho potencial para requisições de saída a hosts arbitrários, inclusive endereços internos, se um usuário autenticado conseguir fazer o sistema enviar uma notificação à própria inscrição. O alcance depende da rede de saída e da biblioteca/runtime; não foi demonstrada leitura de resposta nem exfiltração.

**Evidência:** `src/app/api/push/subscribe/route.ts:19-30,59-90`; uso do destino em `src/lib/pushNotifications.ts:89-110`.

**Ação recomendada:** validar esquema HTTPS, host e formato/chaves conforme o tipo; restringir destinos aos serviços Web Push esperados e bloquear loopback, IPs privados/reservados e redirecionamentos antes de efetuar a chamada.

### P2 condicional — Cron depende de nome de segredo fora do padrão Vercel

A configuração agenda `/api/cron/cleanup`, mas o utilitário lê `Crontab_TOKEN`. A documentação do Vercel descreve `CRON_SECRET` e o header `Authorization: Bearer $CRON_SECRET` ([autenticação de Cron](https://vercel.com/kb/guide/ship-an-express-app-on-vercel)). Se a implantação configurar somente o nome padrão, os jobs que usam esse helper responderão 503/401 e não executarão. Não inspecionei os segredos/configuração do ambiente implantado.

**Evidência:** `src/lib/cron-utils.ts:4-34`; agenda em `vercel.json`.

**Ação recomendada:** padronizar o nome do ambiente para `CRON_SECRET` ou documentar e configurar explicitamente o nome customizado em todas as implantações; alertar quando uma execução agendada falhar.

### P2 — Gamificação ainda tem falhas parciais e concorrência entre sessões

A conclusão da sessão é persistida antes de streak, badges e XP, em operações separadas. Falhas na gamificação são capturadas para preservar a resposta de conclusão, sem fila/outbox ou reconciliação. Conclusões simultâneas de sessões distintas também atualizam contadores de streak por leitura e gravação de valores calculados; badges são criadas em lote sem tratamento idempotente de colisão. Assim, sob falha ou concorrência, a sessão pode ficar concluída sem recompensa, a contagem pode perder incrementos ou a emissão de badge pode interromper o restante do processamento.

**Evidência:** `src/features/training-sessions/server/trainingSessionService.ts` (caminho pós-conclusão); `src/lib/streakService.ts`; `src/lib/badgeService.ts`.

**Ação recomendada:** registrar recompensas com chave idempotente por sessão/dia em transação ou outbox; usar operações atômicas para contadores e tratar colisões de badge como resultado já concedido. A correção anterior de repetição da mesma sessão permanece presente; este achado cobre falha parcial e sessões distintas concorrentes.

### P3 — Segredo do endpoint de métricas pode ir na URL

`/api/metrics` aceita `key` na query string. URLs são comumente registradas por proxy, tracing e ferramentas de monitoramento; isso pode expor o segredo operacional. Use somente header e faça rotação se algum segredo tiver sido compartilhado em URLs.

**Evidência:** `src/app/api/metrics/route.ts:17-29`.

### P3 — Histórico de mensagens não paginado no GET da thread

O GET de thread carrega todas as mensagens ordenadas, sem cursor ou limite. Threads longas aumentam tempo de consulta e payload; o endpoint de listagem paginado não limita esse caminho de leitura individual.

**Evidência:** `src/features/feedback/server/feedbackService.ts:65-84`; consumidor em `src/app/api/feedback/thread/[id]/route.ts:55-68`.

**Ação recomendada:** retornar a página mais recente/ordenada necessária para a interface e oferecer cursor de continuação.

### P3 — Cardinalidade de métricas pode crescer com IDs de rota

A normalização de rótulos de rota cobre IDs numéricos e UUIDs, mas não todos os formatos de ID usados nas rotas. Se um CUID ou outro segmento variável chegar ao label, cada recurso pode criar uma série distinta e aumentar memória/armazenamento do coletor.

**Evidência:** `src/lib/api-handler.ts` (`extractRoute` e rótulos de telemetria).

**Ação recomendada:** usar o template estático da rota do framework como label, ou normalizar qualquer segmento dinâmico sem depender do formato do ID.

### P3 — Infraestrutura de jobs e retenção de sessões parecem sem execução ativa

A revisão de referências encontrou `runDueJobsOnce`, `enqueueJob` e `ensureMaintenanceJobs` apenas definidos, sem chamador ativo. A limpeza agendada observada remove sessões NextAuth (`Session`), enquanto o app usa JWT e a tabela própria `UserSession`; `cleanupOldSessions` não aparece como consumidor ativo. Isso indica infraestrutura de jobs possivelmente dormente e retenção de registros próprios de sessão sem rotina demonstrada, não uma falha funcional observada em produção.

**Evidência:** `src/lib/jobs.ts`; `src/lib/sessionManager.ts`; rotas `src/app/api/cron/` e `vercel.json`.

**Ação recomendada:** confirmar quais jobs são realmente operacionais; remover código morto ou conectar runner/agenda; definir retenção de `UserSession` e validar a execução por métricas/alertas.

### Estado de achados anteriores e verificações

- A migração das sementes TOTP legadas continua **pendente operacionalmente**: não foi executada nem validada contra backup/base real nesta rodada.
- A chave AES offline permanece no mesmo perfil do navegador que os dados cifrados; é limitação de proteção contra cópia/comprometimento do perfil, conforme já registrado.
- Zero arquivos `.map` sob `public` no estado observado; geração por build não foi revalidada.
- `npx tsc --noEmit --pretty false`: passou.
- ESLint direcionado a `src` (excluídos caminhos mobile dedicados): zero erros e 17 avisos `react-hooks/set-state-in-effect`.
- `npm audit --offline --omit=dev`: zero vulnerabilidades segundo os advisories disponíveis localmente; não representa uma revisão atualizada online. `npm ls --depth=0` identifica `@emnapi/runtime` e `@img/sharp-wasm32` como extraneous.
- Não rodei testes, build, consultas/migrações de banco nem fluxo mobile. A ajuda da CLI Prisma carregou automaticamente `prisma.config.ts`/dotenv no processo e informou que havia 48 variáveis injetadas, sem imprimir valores; a geração do cliente feita depois usou configuração isolada, sem dotenv. Não medi latência real; achados de escala são riscos estruturais a confirmar com telemetria.

**Conclusão:** esta passagem acrescenta dois P1 (isolamento de feedback e fail-open de revogação), cinco P2 (senha/sessões, estado Stripe, destino Web Push, configuração condicional de Cron e consistência concorrente da gamificação) e quatro P3 de segurança operacional, escala e retenção. A pendência operacional TOTP e as limitações de validação permanecem explicitamente abertas.

## Correção dos achados P — 04/12/2026

### Corrigidos no código

- **P1 — Feedback entre tenants:** a rota agora valida cliente, tarefa, proprietário/prestador e usuário cliente dentro de transação `Serializable`; só então encontra/cria a thread. O serviço também usa o cliente transacional recebido.
- **P1 — Revogação de sessão fail-open:** a gravação de sessão é aguardada no login; sessão ausente é considerada inválida e erro de banco retorna token vazio. O risco de falha de revogação durante indisponibilidade deixa de aceitar o JWT.
- **P2 — Senha/sessões:** mudança de senha e revogação de todas as sessões ativas são atômicas.
- **P2 — Stripe:** checkout verifica assinaturas `active`/`trialing`, reutiliza sessão aberta e usa chaves de idempotência; webhook persiste IDs de eventos, deduplica reentregas, busca estado corrente no Stripe e só altera a assinatura atualmente associada ao cliente. Adicionadas migrations para o ledger e exceções específicas no `.gitignore` para que as migrations novas entrem no versionamento.
- **P2 — Web Push:** inscrições web exigem HTTPS, host de serviço suportado e chaves; envio também revalida endpoints já persistidos. Os formatos Expo/FCM existentes foram preservados.
- **P2 — Cron:** handlers aceitam o padrão `CRON_SECRET` e mantêm fallback de compatibilidade para `Crontab_TOKEN`; os crons de limpeza, runner de jobs e retry de recompensas foram ligados ao `vercel.json`.
- **P2 — Recompensas de treino:** criação de conclusão e outbox idempotente são atômicas; streak, badges e XP são aplicados em uma transação com bloqueio por usuário. Falhas permanecem pendentes e são reprocessadas por cron; badge duplicada não aborta a concessão concorrente.
- **P3 — Métricas:** segredo é aceito apenas por header e comparado em tempo constante; IDs CUID são normalizados nos labels de rota.
- **P3 — Feedback e histórico:** leitura de thread retorna até 100 mensagens com cursor; a interface oferece carregamento de mensagens anteriores. A criação de thread não carrega histórico.
- **P3 — Jobs e retenção:** runner genérico agora tem endpoint agendado; erros de enfileiramento/limpeza são propagados. A rotina semanal limpa `UserSession` antiga e eventos Stripe processados com mais de 90 dias.
- **P3 — Chave offline:** a chave AES deixou de ser exportável e de ser gravada em `localStorage`; chaves por usuário agora são `CryptoKey` não exportáveis em IndexedDB, com migração automática do formato localStorage legado. Isso reduz extração simples do segredo, mas código same-origin comprometido ainda pode usar a chave e cópia integral do perfil continua fora da garantia desta cifra.

### Pendências operacionais e limites

- **P1 — TOTP legado:** a migração de sementes em texto puro requer `DIRECT_URL`, `TWO_FACTOR_ENCRYPTION_KEY` e backup verificado. Não executei a migração nem consultei a base.
- As migrations `20261204010000_stripe_webhook_event_ledger` e `20261204020000_session_gamification_outbox` são necessárias antes de liberar o código que usa as novas tabelas. Não foram aplicadas a nenhuma base.
- A implantação precisa manter um segredo válido em `CRON_SECRET` (ou o nome legado compatível) para os três novos agendamentos.
- `npx tsc --noEmit --pretty false`: passou após regenerar Prisma Client por configuração isolada.
- ESLint direcionado aos arquivos alterados: passou sem erros ou avisos.
- Não executei testes automatizados, build, migrações ou tráfego mobile. `git diff --check` global ainda aponta whitespace dentro de arquivos Prisma gerados já alterados no checkout compartilhado; não removi esse ruído gerado fora do código-fonte.

**Conclusão:** todos os achados P de código da reauditoria foram endereçados. A conclusão operacional ainda depende da migração TOTP com backup validado, da aplicação das duas migrations e da configuração de Cron no ambiente de deploy. A proteção offline foi fortalecida; o comprometimento do mesmo perfil/origem permanece fora do modelo de proteção.

## Auditoria geral do aplicativo — 04/12/2026

### Escopo e método

Nova varredura estática do checkout atual, incluindo src web/API, componentes, hooks não móveis, bibliotecas, configuração, service worker, scripts, Prisma, documentação e estrutura de deploy. O escopo exclui mobile/, rotas /api/mobile e código dedicado exclusivamente ao app nativo. Foram inventariados 602 arquivos de projeto fora do mobile, 77 rotas web de API e 147 arquivos de teste; os testes foram contados, não executados. O checkout já tinha 332 arquivos modificados ou não rastreados antes desta seção, portanto não é possível atribuir a origem de cada alteração desta árvore.

Não foram abertos .env/.env.test, consultado banco, executada migration, build, teste automatizado ou comando Prisma. As verificações ficaram limitadas a análise estática, TypeScript, ESLint, inventário de dependências e auditoria offline do npm.

### Novos achados

#### P2 — Endpoints autenticados de 2FA permitem tentativas TOTP sem limite

POST /api/me/2fa/verify e DELETE /api/me/2fa/disable aceitam códigos de seis dígitos e chamam verifyTOTP, mas não aplicam checkRateLimit. POST /api/me/2fa/setup também não tem limite. Isso permite que uma sessão autenticada faça tentativas ilimitadas de verificação ou gere repetidamente segredos/QRs; login com 2FA tem controles de rate limit, mas esses endpoints da conta não os compartilham.

**Ação recomendada:** adicionar limites por usuário e IP em setup, verify e disable; serializar setup para impedir que pedidos concorrentes substituam o segredo pendente. Aplicar a validação de origem nos métodos de mutação conforme a política CSRF do restante da API.

**Evidência:** src/app/api/me/2fa/setup/route.ts; src/app/api/me/2fa/verify/route.ts; src/app/api/me/2fa/disable/route.ts.

#### P2 — Script de manutenção altera todos os exercícios sem escopo ou confirmação

scripts/update-exercise-types.ts executa clientTaskExercise.updateMany({ data: { exerciseType: "NORMAL" } }) sem filtro, opção de preview, limite ou confirmação. Executar o script sobrescreve tipos válidos em toda a base conectada; a mensagem de que é idempotente não evita a perda de dados.

**Ação recomendada:** exigir modo explícito de execução, permitir preview/contagem, restringir a registros elegíveis e envolver a operação em transação com validação do ambiente e backup operacional.

**Evidência:** scripts/update-exercise-types.ts:14-23.

#### P2 — Heatmaps permitem range sem teto e consulta sem paginação

As rotas de heatmap convertem range/rangeDays em número sem impor valor máximo. getHeatmapSnapshotForUser e as funções por cliente fazem findMany incluindo exercícios e progresso, sem take ou paginação. Um usuário autenticado pode solicitar intervalos muito longos e forçar leitura e agregação de grande parte do histórico. É um risco de disponibilidade/custo sob volume, não um endpoint anônimo.

**Ação recomendada:** validar e limitar o range no servidor, selecionar apenas os campos usados e avaliar agregação incremental/consulta paginada para históricos grandes; medir volume e latência em telemetria.

**Evidência:** src/app/api/provider/heatmap/route.ts; src/app/api/clients/[id]/heatmap/route.ts; src/features/analytics/heatmapCalculator.ts.

#### P2 — Push pode abrir destino externo fornecido no payload

O schema de /api/push/send aceita qualquer string em url; o service worker resolve esse valor com new URL(url, self.location.origin) e passa o resultado a client.navigate ou clients.openWindow. Um provider autorizado só pode notificar a si mesmo ou clientes próprios e há rate limit; ainda assim, pode usar a notificação confiável do produto para levar o destinatário a um domínio externo.

**Ação recomendada:** aceitar apenas caminhos relativos same-origin ou validar uma allowlist no servidor e novamente no service worker.

**Evidência:** src/app/api/push/send/route.ts; worker/index.js (clique de notificação).

#### P2 — Cache global de imagens pode reter recursos privados após logout

A regra de runtime cache de imagens usa regex por extensão e CacheFirst, com image-cache por 30 dias e 100 entradas, sem restringir host, caminho ou resposta pública. A ativação do service worker remove alguns caches nomeados, mas não image-cache; logout limpa IndexedDB, não esse cache. Em navegadores/perfis compartilhados, imagens de perfil ou imagens autenticadas podem permanecer disponíveis após logout ou troca de conta, dependendo dos cabeçalhos e do URL usado.

**Ação recomendada:** limitar CacheFirst a ativos estáticos públicos same-origin; nunca cachear respostas privadas/signed; remover caches associados ao usuário no logout/troca de conta.

**Evidência:** next.config.ts (runtime caching de imagens); worker/index.js (ativação); src/components/LogoutButton.tsx.

#### P2 — Webhook Stripe mantém transação de banco aberta durante chamadas externas

O webhook cria o ledger e, dentro de prisma.$transaction, faz stripe.subscriptions.retrieve() para eventos de checkout e atualização antes de atualizar o usuário. A chamada HTTP externa aumenta a duração da transação e mantém conexão/recursos do banco ocupados; lentidão do Stripe pode provocar timeout, pressão no pool e repetição de eventos.

**Ação recomendada:** buscar e validar o estado atual no Stripe antes de abrir a transação; depois gravar ledger e atualização local em operação curta e atômica, preservando a deduplicação e a proteção contra eventos fora de ordem.

**Evidência:** src/app/api/webhooks/stripe/route.ts:40-75.

#### P3 — Heatmap individual aceita ADMIN, mas filtra cliente pelo próprio ID do admin

A rota permite PROVIDER e ADMIN, porém sempre consulta o cliente com ownerId: user.id. A função de heatmap agregado também filtra tarefas pelo ownerId recebido para qualquer papel diferente de CLIENT. Como o modelo usa esse campo como dono/prestador, um admin não consegue obter os recursos que a autorização da rota sugere que pode acessar, salvo se for proprietário direto.

**Ação recomendada:** definir explicitamente o escopo do papel ADMIN e implementar a consulta autorizada correspondente ou retirar ADMIN da autorização dessas rotas.

**Evidência:** src/app/api/clients/[id]/heatmap/route.ts; src/features/analytics/heatmapCalculator.ts (getHeatmapSnapshotForUser).

#### P3 — Logout preserva CryptoKey offline e limpeza de dados oculta falha

clearDexieCrypto() remove apenas a referência em memória e metadados locais; a CryptoKey não exportável continua armazenada no IndexedDB para permitir uso offline após novo login. Além disso, clearAllOfflineData() captura exceções e não as propaga, embora o fluxo de logout registre que os dados foram limpos. Se a transação de limpeza falhar, o chamador não consegue reportar o resultado. A chave não exportável reduz extração simples, mas não é um limite de isolamento entre usuários no mesmo perfil/origem.

**Ação recomendada:** escolher e documentar a política de logout: apagar chave e dados do usuário ou preservar ambos explicitamente para acesso offline. Fazer a limpeza retornar sucesso/erro e só declarar conclusão quando confirmada.

**Evidência:** src/lib/dexieCrypto.ts (clearDexieCrypto); src/lib/offline/db.ts (clearAllOfflineData); src/components/LogoutButton.tsx.

#### P3 — Eventos de autenticação enviam email, IP e user-agent ao logger externo

O fluxo de login e registro inclui email, IP e user-agent em metadados de log. O sanitizador de src/lib/logger.ts redige credenciais e tokens, mas não mascara esses campos; quando Logtail está configurado, os eventos seguem para o fornecedor de logs. Isso é exposição operacional de PII e aumenta retenção/compartilhamento, sem evidência de vazamento de senha.

**Ação recomendada:** minimizar os campos enviados, mascarar/hash de identificadores quando possível e definir retenção/acesso para logs de autenticação.

**Evidência:** src/lib/auth.ts; src/app/api/register/route.ts; src/lib/logger.ts (SENSITIVE_FIELDS/sanitização).

#### P3 — Endpoints de mutação sem validação explícita de origem

As mutações autenticadas de setup/verify/disable de 2FA, revogação de sessões e claim de bônus não chamam assertSameOrigin, apesar do uso desse controle em outras rotas. Os endpoints usam sessão/cookie e o comportamento padrão SameSite reduz vetores cross-site comuns; a varredura não confirmou uma exploração CSRF. A ausência é uma inconsistência de defesa em profundidade.

**Ação recomendada:** padronizar assertSameOrigin para mutações com sessão cookie ou documentar explicitamente a proteção equivalente e cobri-la na política de API.

**Evidência:** src/app/api/me/2fa/{setup,verify,disable}/route.ts; src/app/api/me/sessions/route.ts; src/app/api/me/sessions/[id]/route.ts; src/app/api/me/daily-bonus/route.ts.

#### P3 — Autenticação por cookie faz consulta de usuário no banco em cada autorização

O caminho padrão de requireUser resolve o usuário por email no banco sempre que uma rota protegida solicita o contexto autenticado. Isso garante papel atualizado, mas soma ao menos uma consulta por autorização de rota; em APIs de alta frequência, pode pressionar o pool e contribuir para latência.

**Ação recomendada:** medir frequência, latência e cache hit da consulta antes de mudar a estratégia. Se necessário, avaliar cache curto invalidável ou desenho de sessão que preserve atualização de papel e revogação imediata.

**Evidência:** src/lib/authz.ts (requireUser, fluxo de sessão padrão).

#### P3 condicional — Seed contém credencial demo previsível

prisma/seed.ts cria/atualiza um provider demo com senha "123456". Não foi encontrado uso automático do seed no fluxo de deploy revisado, então o risco depende de executar o seed numa base acessível a usuários ou produção.

**Ação recomendada:** impedir seed demo em produção e exigir segredo fornecido pelo operador para qualquer ambiente compartilhado; manter credenciais fixas apenas em ambiente descartável/local.

**Evidência:** prisma/seed.ts:23 e upsert do usuário demo.

#### P3 — Script de diagnóstico imprime prefixo do token de logging

scripts/test-logtail.ts imprime os quatro primeiros caracteres de LOGTAIL_TOKEN. Não expõe o token inteiro, mas cria divulgação desnecessária em histórico de terminal/CI. O script também envia um evento de diagnóstico real quando executado.

**Ação recomendada:** não imprimir partes do segredo; tornar o envio explícito e evitar executar em CI sem intenção.

**Evidência:** scripts/test-logtail.ts:18-35.

#### P3 — Service worker registra objetos de eventos de push e navegação

O worker envia o objeto inteiro de PushEvent e notificationclick ao console. O conteúdo e detalhes serializáveis do evento podem incluir dados da notificação, que podem conter informação pessoal, em logs locais de debugging.

**Ação recomendada:** remover o log integral do evento ou registrar apenas campos não sensíveis e necessários para diagnóstico.

**Evidência:** worker/index.js (listeners push e notificationclick).

### Itens anteriores que seguem pendentes ou condicionais

- A migração das sementes TOTP legadas continua pendente de execução com DIRECT_URL, chave de criptografia e backup validado; não consultei nem alterei a base.
- As migrations do ledger Stripe e da outbox de gamificação continuam necessárias antes de liberar o código que usa essas tabelas; não foram aplicadas.
- Configuração e observabilidade dos crons continuam dependentes do ambiente implantado; não validei deploy/segredos.
- A proteção offline não impede código same-origin comprometido de usar a chave nem protege contra comprometimento integral do perfil do navegador.
- Não foi feita validação dinâmica de upload, autorização entre tenants, limites em produção, configuração de CDN/WAF ou desempenho sob carga. Esses controles precisam de execução em ambiente isolado com dados sintéticos.

### Verificações desta rodada

- npx tsc --noEmit --pretty false: passou.
- ESLint em src, excluindo as rotas/hooks dedicados ao mobile: zero erros e 16 avisos react-hooks/set-state-in-effect.
- npm audit --offline --omit=dev: encontrou zero vulnerabilidades nos avisos disponíveis localmente; isso não substitui consulta atualizada do registry.
- npm ls --depth=0: concluiu com duas dependências extraneous: @emnapi/runtime@1.11.3 e @img/sharp-wasm32@0.35.6.
- Nenhum source map encontrado em public no checkout.
- Nenhum teste, build, migration, consulta a banco ou inspeção de .env foi feito nesta rodada.

**Conclusão:** nesta passagem não identifiquei novo achado P1 confirmado em código; há pendências operacionais P1 já registradas acima. Os riscos novos mais relevantes são os endpoints TOTP sem rate limit, script de atualização global sem proteção, ranges de heatmap sem teto, redirecionamento externo via push, cache persistente de imagens e chamadas Stripe dentro de transação. Os P3 incluem escopo de ADMIN inconsistente, logout offline com política ambígua, PII em logs e defesa CSRF incompleta. A análise é estática e o checkout estava previamente sujo; os riscos de produção dependem da configuração e telemetria do ambiente.

## Correção dos achados P2 e P3 — 04/12/2026

### Corrigidos no código

- **P2 — Tentativas TOTP:** setup, verify e disable agora validam origem e aplicam limites por IP e usuário; verify/disable permitem até cinco tentativas por minuto e setup três por 15 minutos. Alterações de setup/verify/disable são condicionais ao estado/segredo lido, impedindo que requests concorrentes sobrescrevam estado mais novo.
- **P2 — Script de tipos de exercício:** agora exibe preview agrupado por tipo e não escreve por padrão. A alteração global exige --apply --confirm-reset-all-types; produção requer também --allow-production. Só atualiza registros que não são NORMAL.
- **P2 — Heatmaps:** o range é inteiro de 1 a 365 dias (30 por padrão), com rejeição de valores inválidos; a camada de cálculo também aplica teto. Os endpoints individual, agregado, bulk e do cliente agora têm rate limit por IP e usuário.
- **P2 — Push externo:** o endpoint só aceita caminhos internos root-relative, com limite de tamanho; o service worker repete a validação antes de navegar e volta para / para destinos inválidos.
- **P2 — Cache privado de imagens:** runtime caching agora cobre somente nomes conhecidos de ativos estáticos e same-origin. A ativação do worker remove o cache antigo image-cache; logout também o apaga.
- **P2 — Webhook Stripe:** consultas HTTP ao Stripe foram movidas para antes da transação local. Uma leitura prévia reconhece eventos já processados; unicidade do ledger e transação curta continuam protegendo processamento concorrente e gravação local.
- **P3 — Escopo ADMIN no heatmap:** ADMIN agora pode consultar clientes/tarefas no escopo global já declarado pelo papel e pela resposta da rota; PROVIDER continua restrito aos próprios clientes.
- **P3 — Limpeza offline:** logout agora aguarda a remoção das CryptoKeys persistidas, IndexedDB e cache de imagens. Falhas da limpeza de IndexedDB deixam de ser engolidas; logout informa falha parcial em vez de reportar sucesso.
- **P3 — PII em logger:** o sanitizador redige email, IP, ipAddress/clientIp e userAgent antes de console/Logtail, inclusive campos contidos em eventos de tracing que passam pelo logger.
- **P3 — Origem de mutações:** revogação de sessões, claim do bônus e rotas de 2FA aplicam assertSameOrigin em produção.
- **P3 condicional — Seed demo:** seed falha em produção e exige SEED_PROVIDER_PASSWORD com ao menos 16 caracteres; não mantém a senha previsível no código.
- **P3 — Diagnóstico Logtail:** o prefixo do token não é mais impresso e o envio de evento só acontece com --send.
- **P3 — Logs do worker:** objetos integrais de PushEvent e NotificationClickEvent foram removidos dos logs.
- **P3 — Custo de autorização:** a consulta do usuário em requireUser continua intencional para refletir imediatamente papel ativo e estado atual. Agora sua duração e contagem entram nas métricas de banco com rótulo de baixa cardinalidade UserAuthz, permitindo quantificar o custo antes de qualquer cache que possa prolongar privilégios revogados. Não adicionei cache com dados de autorização por falta de invalidação distribuída segura no desenho atual.

### Verificação

- npx tsc --noEmit --pretty false: passou após as alterações.
- ESLint em src, scripts e prisma/seed.ts, excluindo caminhos mobile dedicados: zero erros e 16 avisos react-hooks/set-state-in-effect.
- git diff --check nos arquivos desta correção: passou.
- Não executei testes automatizados, build, migrations ou chamadas a serviços/banco. A configuração de Redis em produção precisa estar presente para que os rate limits distribuídos funcionem; sem backend compartilhado, a implementação existente falha fechado.

**Estado:** os P2 e P3 de segurança, integridade de manutenção, redirecionamento, cache e escopo foram corrigidos no código. O custo da consulta de autorização foi instrumentado e permanece sem cache até que se possa preservar invalidação/revogação imediata. As pendências operacionais P1 previamente registradas (migrations, migração TOTP legada e configuração de cron) não fazem parte desta rodada.

## Reauditoria completa do aplicativo — 04/12/2026

### Escopo e estado do checkout

Varredura estática de código web, APIs, componentes, hooks não móveis, bibliotecas, configuração, worker web, scripts, schema/migrations Prisma e arquivos de estrutura. Excluídos mobile/, /api/mobile e rotas/integrações dedicadas exclusivamente ao app nativo (incluindo FCM registration e upload descrito como mobile-friendly). O inventário encontrou 605 arquivos de projeto e 76 arquivos de rota API fora de /api/mobile. No início da auditoria havia 343 arquivos modificados ou não rastreados; não atribuo essas alterações a esta passagem nem assumo autoria.

Não li .env ou .env.test, não consultei base, não executei Prisma CLI, migrations, build ou testes. A revisão dinâmica de upload, autorização em produção, execução de cron e pressão real de banco não foi feita.

### Achados novos e riscos residuais

#### P2 — Heatmap ainda materializa quantidade ilimitada de tarefas e exercícios

As rotas agora limitam o intervalo a 365 dias e aplicam rate limit, mas as consultas clientTask.findMany em getHeatmapSnapshotForUser, getHeatmapSnapshotForClient e getHeatmapSnapshotsForClients continuam sem take, cursor ou limite de linhas. Cada registro inclui exercícios e progresso; o endpoint bulk aceita até 100 clientes e usa uma consulta agregada igualmente sem limite. No papel ADMIN, o heatmap agregado consulta o escopo global. Portanto um único pedido permitido ainda pode carregar e agregar grande volume de dados num período de alta atividade.

**Ação recomendada:** limitar o volume máximo por resposta e indicar ao cliente quando o resultado for parcial; para totalizações corretas em históricos maiores, usar agregação no banco ou materialização incremental. Medir planos e latência com dados sintéticos antes de escolher índices.

**Evidência:** src/features/analytics/heatmapCalculator.ts (consultas findMany das funções de snapshot); rotas src/app/api/provider/heatmap/route.ts, src/app/api/clients/[id]/heatmap/route.ts, src/app/api/clients/heatmaps/bulk/route.ts e src/app/api/my-heatmap/route.ts.

#### P2 condicional — Diagnóstico de banco remoto não verifica certificado TLS

scripts/verify-db-connection.ts define ssl.rejectUnauthorized: false em qualquer conexão considerada remota. Ao executar esse script com URL de banco remota, o cliente aceita certificado não confiável; isso permite conexão com endpoint impostor/interceptação no caminho e reduz a confiabilidade do teste.

**Ação recomendada:** usar validação de certificado por padrão; permitir CA customizada por configuração explícita e separar claramente bancos locais sem TLS. Não executei o script.

**Evidência:** scripts/verify-db-connection.ts (configuração do pool pg).

#### P3 — AuditLog retém IP, user-agent e metadados sem rotina de retenção observável

O logger externo agora mascara email/IP/user-agent, mas o fluxo de auditoria persiste ip, userAgent e metadados em AuditLog. A rotina de limpeza existente remove sessões e eventos Stripe, porém a busca de rotinas/jobs não encontrou política de expurgo ou anonimização de AuditLog. Isso aumenta a retenção de PII e o volume da tabela; não implica por si só que a retenção atual viole uma obrigação legal.

**Ação recomendada:** definir finalidade, prazo e acesso para cada categoria de auditoria; eliminar ou anonimizar campos de rede após o prazo aprovado e criar limpeza em lotes com métricas.

**Evidência:** prisma/schema.prisma (AuditLog); src/lib/audit.ts; src/app/api/cron/cleanup-sessions/route.ts e src/app/api/cron/cleanup/route.ts.

#### P3 condicional — Transições do runner não são cercadas pelo proprietário do lease

completeJob e failJob atualizam pelo ID sem exigir status=running nem conferir lockedBy; recuperação de jobs considera um lease expirado após 15 minutos e reabre o item. Se um handler durar mais que o lease ou o cron sobrepor workers, um worker antigo pode completar/falhar um job que já foi recuperado por outro worker, e efeitos externos podem acontecer duas vezes. Os handlers de manutenção atualmente registrados são em geral idempotentes e curtos; o risco cresce com handlers futuros ou execução longa.

**Ação recomendada:** usar workerId/fencing token nas transições finais, renovar lease para trabalho longo e tornar cada handler idempotente. A recuperação deve fazer compare-and-swap sobre status e timestamp do lease lidos.

**Evidência:** src/lib/jobs.ts (recoverStuckJobs, leaseDueJobs, completeJob, failJob, runDueJobsOnce).

### Revisões de correções da auditoria anterior

- Rate limit de setup/verify/disable de 2FA, validação de origem nas mutações cobertas, teto de range e limits dos heatmaps, destino push same-origin, cache de imagens same-origin e remoção do cache no logout estão presentes no código.
- A limpeza offline agora aguarda a remoção de chave e dados e propaga falhas do IndexedDB; logout ainda segue adiante depois de registrar falha de limpeza, portanto a sessão termina mesmo quando algum dado local não pôde ser removido. A mensagem agora relata falha parcial.
- As chamadas de leitura do Stripe aparecem antes da transação do banco, mantendo a transação local curta.
- O script de tipos exige flags destrutivas e bloqueia produção por padrão; o seed demo exige segredo externo e bloqueia quando NODE_ENV=production.
- O logger redige as chaves email/IP/user-agent tratadas pelo sanitizador. O registro de auditoria em banco continua fora dessa sanitização e é o achado de retenção separado acima.
- O custo de autorização segue instrumentado em UserAuthz; ainda há uma consulta por autorização cookie para obter o papel atualizado. Não há medição de produção nesta auditoria e não foi introduzido cache de autorização.
- A busca não detectou novo uso de raw SQL inseguro ou eval na superfície web examinada. O dangerouslySetInnerHTML encontrado é o script estático de tema no layout; a análise de contexto é estática.

### Oportunidades e gaps de estrutura

- npm ls --depth=0 conclui com @emnapi/runtime@1.11.3 e @img/sharp-wasm32@0.35.6 como extraneous no node_modules. Como a instalação é estado local e não necessariamente reflete o lockfile implantado, confirmar com instalação limpa antes de removê-los.
- Não há diretório .github no checkout. Isso não prova ausência de CI externo, mas não há workflow versionado aqui para confirmar que typecheck, lint, unitários, integração e E2E sejam bloqueadores de merge/deploy.
- O schema de ClientAssessment tem índices individuais em clientId, providerId e assessmentDate; consultas de histórico filtram por cliente e ordenam por data. Um índice composto (clientId, assessmentDate, id) pode ajudar sob volume, mas precisa de plano EXPLAIN e dados representativos antes de propor migration.
- Algumas rotinas com dados extensos estão adequadamente paginadas/batidas (limpeza de UploadThing, sync e APIs bulk); não validei latência nem limites do provedor externo em ambiente real.

### Verificações

- npx tsc --noEmit --pretty false: passou.
- ESLint em src com rotas/hooks móveis dedicados excluídos: zero erros e 16 avisos react-hooks/set-state-in-effect.
- npm audit --offline --omit=dev: zero vulnerabilidades na cache local de advisories; não é uma consulta atualizada do registry.
- npm ls --depth=0: concluiu com os dois módulos extraneous listados acima.
- O inventário do Git não encontrou arquivos de ambiente ou chaves privadas rastreados; nenhum conteúdo de arquivo de ambiente foi aberto.
- Nenhum teste, build, migration, Prisma CLI, conexão externa ou banco foi executado.

**Conclusão:** a nova passagem não encontrou P1 novo confirmado. O principal risco de disponibilidade/performance restante é o volume ilimitado materializado pelos heatmaps, apesar do range e rate limit; também há risco condicional de TLS no script de diagnóstico e riscos P3 de retenção/concorrência em auditoria e jobs. Migrations, migração TOTP legada e configuração real de cron continuam sem estado operacional verificável nesta sessão.

## Correção dos P2 e P3 revalidados — 04/12/2026

### Corrigidos

- **P2 — Heatmaps sem limite de volume:** snapshot de usuário/provedor, cliente e bulk agora limita cada cálculo a 1.000 tarefas e 100 exercícios por tarefa, consultando no máximo um registro adicional para detectar estouro. Em vez de retornar resultado parcial como se fosse completo, APIs respondem 422 com orientação para reduzir o período; a página server-rendered exibe a mesma orientação.
- **P2 condicional — TLS no script de diagnóstico:** conexões remotas agora exigem rejectUnauthorized=true. A detecção de loopback passou a comparar o hostname parseado exatamente, sem aceitar strings remotas contendo “localhost” ou “127.0.0.1”.
- **P3 — Retenção de AuditLog:** política no código de retenção por 365 dias, limpeza em lotes de 500 com limite de 10 lotes por execução semanal e indicador de backlog; novo índice (createdAt, id) e instrução em docs/DATABASE_MIGRATIONS.md. O expurgo apaga a linha antiga inteira, inclusive IP/user-agent/metadados, e não executa fora do cron autenticado.
- **P3 condicional — Concorrência de jobs:** recuperação usa compare-and-swap com status, dono/timestamp do lease e contador de tentativas; finalização e retry exigem lockedBy do worker e atualizam tentativas condicionalmente. Workers antigos não conseguem sobrescrever o estado após perda do lease. Os handlers ativos de limpeza são idempotentes; handlers novos com efeitos externos ainda devem ser idempotentes e respeitar o lease.
- Ajustei o teste de unidade existente para refletir as assinaturas e operações condicionais do runner; não adicionei novos casos e não executei a suíte.

### Itens condicionais sem mudança de código

- Os dois pacotes extraneous apontados pertencem ao estado local de node_modules, não são dependências declaradas necessárias na árvore do aplicativo. A correção segura é confirmar em instalação limpa do lockfile; não removi arquivos do ambiente compartilhado.
- A ausência de .github no checkout não prova falta de CI externo. Sem saber qual serviço de CI/deploy o repositório usa, não criei workflow GitHub que poderia não corresponder à pipeline real.
- O índice composto de ClientAssessment permanece recomendação de desempenho a confirmar com EXPLAIN e volume representativo; nenhuma migration especulativa foi criada para esse caso.

### Verificação e dependências operacionais

- npx tsc --noEmit --pretty false: passou.
- ESLint dos arquivos alterados, incluindo o teste atualizado: zero erros e zero avisos.
- git diff --check dos arquivos desta correção: passou.
- Não executei testes, build, Prisma CLI, migrations, consulta de banco ou script de diagnóstico.
- A migration 20261204030000_audit_log_retention_index precisa ser aplicada antes do deploy para usar o índice de retenção. O cron semanal precisa continuar habilitado e autorizado para efetuar o expurgo após 365 dias. Nenhuma linha foi apagada nesta sessão.

**Estado:** os achados P2/P3 de código desta reauditoria foram corrigidos. Itens de ambiente ou dependentes de medição (pipeline externa, instalação limpa de dependências, plano de índice de avaliações) permanecem como validações condicionais e estão discriminados acima; não alterei mobile nem apliquei mudanças ao banco.

## Auditoria estática geral do aplicativo — 04/12/2026

### Escopo e método

Nova passagem estática do checkout atual, cobrindo estrutura e configuração, páginas e componentes web, hooks e bibliotecas compartilhados, 74 arquivos `route.ts` não móveis, serviços de domínio, Prisma/schema/migrations, scripts, worker web, testes/configuração e documentação. Inventário amplo: 607 arquivos fora de `mobile/`, `node_modules/` e cliente Prisma gerado; 394 arquivos nos diretórios de código/infra/docs inspecionados em detalhe. Excluídos `mobile/`, rotas exclusivamente nativas (`/api/push/fcm-register` e `/api/upload/image`, sem chamadas encontradas no código web) e ramos nativos compartilhados.

Foram cruzadas as auditorias anteriores com o código presente, além de varreduras de handlers, autorização, validação, paginação/limites, uso de credenciais, logging, SQL dinâmico, `eval`, consultas ORM e estrutura do banco. No início desta passagem o checkout já tinha 346 caminhos modificados ou não rastreados; não atribuo essas mudanças à auditoria. Não li arquivos `.env`, não conectei serviços ou banco, não rodei migration, build ou testes. Portanto deploy, dados existentes e comportamento sob carga permanecem sem validação dinâmica.

### Achados novos

#### P1 — Criação/atualização de cliente pode tomar conta de um usuário existente

`createClientWithOptionalLogin` faz `upsert` pelo e-mail e, no ramo `update`, substitui `passwordHash`, papel para `CLIENT` e nome. `updateClientWithLoginSync` repete esse padrão quando o cliente ainda não está vinculado a usuário; o fluxo também permite atualizar senha do usuário vinculado. As rotas aceitam a ação de `PROVIDER`/`ADMIN`. O login por credenciais compara a senha fornecida com o hash encontrado pelo e-mail, sem exigir `emailVerified`. Assim, um prestador que cadastre/edite um cliente usando o e-mail de uma conta existente não vinculada a outro cliente pode escolher a senha dessa conta e rebaixar seu papel para `CLIENT`, autenticando como ela. 2FA ativo reduz o impacto para contas protegidas, mas não corrige o vínculo/credencial alterados.

**Ação recomendada:** nunca sobrescrever senha/papel de uma conta existente por e-mail nesse fluxo. Criar convite com token de uso único e prova de posse do e-mail; para contas já existentes, exigir vínculo autenticado e consentimento do titular. Aplicar a política de senha e revogar sessões se a troca administrativa for uma função de produto aprovada.

**Evidência:** `src/features/clients/server/clientService.ts:272-283, 378-411`; `src/app/api/clients/route.ts:84-87`; `src/app/api/clients/[id]/route.ts:66-85`; `src/lib/auth.ts:119-138`.

#### P2 — PATCH de cliente apaga campos omitidos

`clientUpdateSchema` declara email, telefone e notas opcionais, e a rota também expõe `PATCH = PUT`. Porém, a rota converte cada campo ausente em `null` (`data.email ?? null`, e o mesmo para telefone/notas). Uma atualização parcial, por exemplo apenas do nome, apaga os demais campos no registro; a atualização é confirmada com sucesso.

**Ação recomendada:** passar `undefined` quando a propriedade não veio no payload e reservar `null` para pedido explícito de limpeza; cobrir semântica de PUT e PATCH separadamente.

**Evidência:** `src/lib/schemas.ts:279-284`; `src/app/api/clients/[id]/route.ts:66-85`; `src/features/clients/server/clientService.ts:323-350`.

#### P2 — Conclusão diária pode confirmar o treino sem conceder gamificação

`toggleTaskDayDone` confirma a conclusão em uma transação; depois, a rota executa streak, badges e XP em várias operações fora dessa transação. Se qualquer operação falhar, a exceção é apenas registrada e a API ainda devolve sucesso, sem criar item na outbox de recompensas. O trabalho fica confirmado, mas a recompensa pode ser perdida permanentemente. Esse caminho legado não usa a outbox transacional e idempotente usada pelo fluxo de conclusão de `TrainingSession`.

**Ação recomendada:** inserir um evento de recompensa idempotente na mesma transação que grava a conclusão e usar o processador/outbox existente; não responder sucesso de gamificação até a recompensa estar processada ou claramente pendente.

**Evidência:** `src/features/tasks/server/clientTaskService.ts:185-216`; `src/app/api/client-tasks/[id]/day-done/route.ts:187-299`; fluxo protegido por outbox em `src/features/training-sessions/server/trainingSessionService.ts:58-110, 390-425`.

#### P3 — Jobs concluídos e falhos não têm retenção

O runner cria tarefas recorrentes por hora e por dia, mas a limpeza atual apaga sessões, eventos Stripe e AuditLog, não `BackgroundJob`. A agenda ignora jobs terminais (`completed`/`failed`) ao decidir criar o próximo, então cada execução recorrente deixa uma linha permanente. O volume é previsível e cresce continuamente; a consulta de lease continuará operando numa tabela com histórico terminal acumulado.

**Ação recomendada:** definir retenção para jobs terminais, expurgar em lotes e preservar dead letters pelo período operacional necessário; registrar métricas de idade e backlog.

**Evidência:** `src/lib/jobs.ts:27-37, 165-213, 296-339`; limpezas atualmente executadas em `src/app/api/cron/cleanup-sessions/route.ts:10-26`.

#### P3 — Erro interno de cron é devolvido ao chamador

Após autenticar o segredo do cron, `runJob` retorna o texto original de qualquer exceção na resposta HTTP 500. Mensagens de driver/ORM ou integração podem expor nomes de tabelas, configuração e detalhes internos ao cliente que possui ou obtém esse segredo; a falha já é registrada no logger.

**Ação recomendada:** responder com erro genérico e request/job ID; manter detalhes apenas no log protegido.

**Evidência:** `src/lib/cron-utils.ts:49-59`.

### Pendências operacionais e observações condicionais

- A rotina de migração de segredos TOTP legados continua no código e a descriptografia aceita valores antigos em texto puro. Não há como confirmar sem consultar a base se ainda existem segredos legados; a migração operacional deve ser executada e seu resultado auditado antes de considerar esse risco encerrado.
- O checkout contém migrations para ledger Stripe, outbox de gamificação e índice de retenção de AuditLog, mas o estado aplicado em cada ambiente não é observável neste exame. Deploy do código depende da aplicação ordenada dessas migrations e dos crons correspondentes.
- Não existe `.github/workflows` versionado. Isso não prova falta de CI externa; deixa sem evidência no repositório quais verificações bloqueiam merge/deploy.
- A listagem paginada de tarefas limita cada página a 100. A função compartilhada `listClientTasksForUserOrOwner` ainda materializa todas as tarefas, exercícios, templates e threads de um cliente, sem uso encontrado no checkout. Como parece código sem consumidor, registrar como oportunidade de remover ou paginar se voltar a ser chamada, não como incidente ativo.
- A limitação de heatmap (1.000 tarefas e 100 exercícios por tarefa) evita carga sem teto, mas uma base acima desses limites receberá 422. Monitorar frequência desse erro para decidir agregação no banco em vez de elevar os limites sem medição.
- As verificações estáticas não demonstram que autorização por tenant, tarefas de cron, limites do provedor de upload/push, configuração TLS externa ou tempo de resposta são corretos em produção.

### Revalidação e resultado

- Revalidados no código: limite de corpo medido no stream, TLS remoto com validação, origem nas mutações web revisadas, rate limit distribuído falha fechado em produção, paginação de avaliações/sessões/threads, restrição de escopo de vários endpoints e escape de conteúdo sem `eval`/SQL montado por concatenação. O único `dangerouslySetInnerHTML` encontrado continua sendo o script estático de tema no layout.
- O scan de arquivos versionados não encontrou arquivos `.env`; nenhum conteúdo de ambiente foi aberto.
- Varredura encontrou 738 ocorrências de termos como TODO/FIXME/casts/disable, majoritariamente usos legítimos ou comentários; não são bugs por si só.
- Nenhum teste, build, migration, Prisma CLI, consulta de banco ou chamada de serviço foi executado.

**Conclusão:** há um P1 confirmado no vínculo de login de clientes, dois P2 de integridade de perfil/recompensas e dois P3 de retenção/exposição de erro. Os achados estão localizados e incluem ações recomendadas; ainda não foram corrigidos nesta auditoria.

## Correções dos achados P1, P2 e P3 — 04/12/2026

- **P1 — Credenciais de clientes:** criação e edição de perfil não criam nem alteram usuário/senha/papel por e-mail. O envio de convite só vincula um usuário CLIENT novo, nunca uma conta existente não vinculada; contas já vinculadas exigem papel e e-mail compatíveis. Contas existentes sem vínculo recebem conflito e precisam de fluxo de vínculo autenticado pelo titular.
- **P2 — PATCH de cliente:** campos omitidos permanecem inalterados; `null` explícito continua permitindo limpar e-mail, telefone ou notas.
- **P2 — Recompensa diária:** a conclusão e um job de recompensa com chave determinística são gravados na mesma transação. O processador aplica streak, badges e XP e encerra o job atomicamente; falha mantém o job retomável pelo worker. Uma conclusão não gera recompensa duplicada no mesmo dia UTC.
- **P3 — Retenção de jobs:** cron remove jobs `completed` após 30 dias e `failed` após 90 dias, em lotes limitados, registrando backlog. Foi adicionada migration para o índice de expurgo; ela precisa ser aplicada no deploy, não nesta sessão.
- **P3 — Erros de cron:** a resposta HTTP agora é genérica e identifica o job; detalhes continuam apenas no log do servidor.

### Verificação desta correção

- ESLint direcionado aos arquivos TypeScript/TSX alterados passou; `git diff --check` passou nos arquivos acompanhados naquele momento.
- `tsc --noEmit` não passou por erros em `tests/unit/services/clientService.test.ts`: fixtures ainda pressupõem `avatarUrl` no retorno de criação e a criação/edição de login com senha, comportamento removido pela correção P1. Não executei testes nem alterei esses fixtures desatualizados nesta rodada.
- Nenhum teste, build, migration, Prisma CLI, consulta de banco ou chamada de serviço foi executado. A migration do índice ainda depende do deploy. A presença de segredos TOTP legados continua sem verificação operacional, pois exigiria consultar a base.
- O diretório `mobile/` e APIs exclusivas do app nativo não foram alterados.

**Estado:** os cinco achados de código P1/P2/P3 desta reauditoria foram tratados. Permanecem as validações operacionais já descritas acima e o ajuste das fixtures de teste para o novo contrato de clientes.

## Nova auditoria estática geral — 04/12/2026

### Escopo e método

Revisão do checkout atual fora de `mobile/`: 608 arquivos listados (sem `node_modules/` nem cliente Prisma gerado), incluindo 77 handlers de API, páginas e layouts, componentes web, serviços, autenticação, políticas de segurança, Prisma e migrations, worker, scripts, configuração e documentação. Foram feitas buscas transversais por autorização, validação de entrada, rate limit, CSRF, respostas de erro, operações de banco, paginação, segredos, conteúdo HTML, redirecionamentos e padrões sinalizados pelo ESLint. O checkout já estava amplamente modificado (350 caminhos no `git status`); preservei as alterações existentes e considerei o estado presente como objeto da auditoria.

Não abri `.env`/`.env.test`, não consultei serviços nem banco, não rodei migrations, build ou testes. Rotas/código exclusivamente nativos permanecem fora do escopo. Achados que dependem de proxy, configuração externa, volume real ou estado do banco são explicitamente condicionais.

### Achados novos confirmados

#### P2 — Booleano textual pode concluir treino e conceder recompensa

O schema de `POST/PUT /api/client-tasks/[id]/day-done` usa `z.coerce.boolean()` para `done` e `doneForDay`. A coerção do Zod aplica a conversão booleana do JavaScript: strings não vazias como `"false"` e `"0"` viram `true`. Se um cliente legado/formulário serializar o valor como texto, uma intenção de desmarcar pode gravar conclusão e acionar a recompensa diária. A rota hoje persiste a conclusão e processa a outbox de gamificação.

**Recomendação:** exigir boolean JSON estrito ou aceitar explicitamente apenas os formatos textuais `true`/`false` com parser que preserve o significado; rejeitar os demais.

**Evidência:** `src/app/api/client-tasks/[id]/day-done/route.ts:46-58, 172-197`.

#### P2 — Verificação TypeScript falha com fixtures de clientes incompatíveis

`npx.cmd tsc --noEmit --pretty false` falhou em `tests/unit/services/clientService.test.ts`: há duas leituras de `avatarUrl` no retorno de criação e quatro usos de `password` nas entradas de criação/edição, embora o contrato atual do serviço tenha removido esses campos para impedir gestão de credenciais pelo prestador. A falha do `tsc` é confirmada; não executei `next build`, então o impacto no pipeline de deploy depende de ele executar essa verificação/abranger esses fixtures.

**Recomendação:** atualizar os fixtures e expectativas para o contrato seguro atual e manter o typecheck como gate. Não restaurar os campos removidos apenas para silenciar o erro.

**Evidência:** `tests/unit/services/clientService.test.ts:247, 288, 305, 519, 566`; `src/features/clients/server/clientService.ts` e `src/features/clients/types.ts`.

#### P3 — Parâmetro numérico inválido vira HTTP 500

`parseIntParam` lança um `Error` genérico para valores ausentes, não inteiros ou negativos. `apiHandler` converte erros desconhecidos em 500, não em 400. Há 11 chamadas no grupo de endpoints de tarefas/exercícios; uma chamada autenticada com ID malformado produz erro de servidor e ruído de observabilidade em vez de resposta de validação.

**Recomendação:** lançar erro de validação com status 400 ou validar e responder antes de chamar o helper.

**Evidência:** `src/lib/api-utils.ts:133-138`; `src/lib/api-handler.ts:111-127`; usos em `src/app/api/client-tasks/[id]/day-done/route.ts:173`, `src/app/api/client-tasks/[id]/exercises/route.ts` e `src/app/api/client-tasks/[id]/exercises/[exerciseId]/route.ts`.

#### P3 — Reenvio de verificação de e-mail não tem limite de tentativas

`POST /api/me/email/verify` autentica e valida origem, mas pode apagar/criar token e enviar e-mail em toda chamada, sem rate limit. Um usuário autenticado com e-mail ainda não verificado pode gerar envio repetido e consumir cota/recursos do provedor de e-mail.

**Recomendação:** aplicar limite por usuário e IP e intervalo mínimo entre envios, mantendo resposta que não exponha estado sensível.

**Evidência:** `src/app/api/me/email/verify/route.ts:12-49`.

### Gaps e oportunidades de baixo risco

- ESLint percorreu 383 arquivos em `src`, `scripts` e `worker`: zero erros e 16 warnings em 14 arquivos. Os warnings são `react-hooks/set-state-in-effect`, principalmente sincronizações de formulário/lista via `setState` em `useEffect`; vale priorizar as telas mais usadas para reduzir renderizações em cascata. Exemplos: `src/features/assessments/components/AssessmentEditDrawer.tsx`, `src/features/tasks/components/SessionModal.tsx` e `src/features/clients/components/ClientTasksManager.tsx`.
- O passo de instalação do `README.md` recomenda `prisma db push`, enquanto o projeto mantém migrations versionadas e instruções operacionais de migration. Para ambientes compartilhados, essa instrução pode criar divergência entre schema e histórico; documentar claramente `migrate dev` local e `migrate deploy` em deploy, reservando `db push` a banco descartável.
- Não encontrei `.github/workflows` versionado. Isso não confirma ausência de CI externa; deixa sem evidência no repositório quais verificações bloqueiam merge e deploy.

### Revalidação dos achados anteriores

- As correções registradas na seção imediatamente anterior continuam presentes: o fluxo de login de cliente não sobrescreve credenciais existentes; PATCH preserva campos omitidos; recompensa de conclusão diária usa job idempotente; cron possui retenção de jobs terminais e resposta genérica para exceções.
- A configuração mantém CSP via `src/proxy.ts`, headers de segurança no Next, rotas de cron protegidas por segredo, e proteções de origem/rate limit nas mutações críticas inspecionadas. A análise estática não prova que os cabeçalhos encaminhados pelo proxy ou segredos estejam corretamente configurados em produção.
- `git ls-files -- .env .env.test .env.*` não listou esses arquivos como versionados. Não abri seu conteúdo.
- O check de TypeScript falhou conforme P2 acima. ESLint passou com zero erros e 16 warnings. Nenhum teste foi executado.

**Conclusão:** esta rodada encontrou dois P2 confirmados (coerção booleana e typecheck quebrado), dois P3 confirmados (resposta 500 para ID inválido e reenvio de e-mail sem limitação) e oportunidades de CI/documentação/performance. As migrations pendentes e a presença de dados TOTP legados seguem sem confirmação operacional por dependerem do banco; nenhum item de mobile foi auditado.

## Correções P2 e P3 — 04/12/2026

- **P2 — Booleanos de conclusão:** substituída a coerção booleana ampla por parser explícito. Booleanos JSON e as strings `"true"`/`"false"` são aceitos; strings ambíguas como `"0"` são rejeitadas, evitando concluir treino por conversão truthy.
- **P2 — Typecheck de clientes:** fixtures que esperavam criação/edição de login pelo serviço de perfil foram atualizados para o contrato atual. Agora cobrem que o e-mail é contato e que uma propriedade `password` legada não altera nem cria conta. A política de hash continua coberta em `tests/unit/password.test.ts`.
- **P3 — IDs inválidos:** `parseIntParam` agora lança `AppError` 400, convertido pelo `apiHandler` em resposta de validação, sem classificar a entrada do cliente como falha interna 500.
- **P3 — Reenvio de verificação:** limite de cinco envios por IP e três por usuário em uma hora. Se o rate limiter distribuído estiver indisponível, a rota falha fechada e não envia e-mail.
- **Documentação:** o passo local do README usa `prisma migrate dev` em vez de `prisma db push`, alinhado às migrations versionadas.

### Verificações

- `npx.cmd tsc --noEmit --pretty false`: passou.
- ESLint direcionado aos arquivos alterados: passou sem erros ou avisos.
- `git diff --check` nos arquivos alterados: passou; nenhuma mudança em `mobile/`.
- Não executei testes, build, migrations ou consultas ao banco. O ESLint amplo anterior segue com 16 avisos de `react-hooks/set-state-in-effect` em 14 componentes; esses avisos não foram silenciados nem refatorados nesta correção.

**Estado:** os dois P2 e dois P3 confirmados nesta auditoria foram corrigidos no código. As condições operacionais sobre CI externa, migrations aplicadas e dados legados TOTP permanecem sem validação nesta sessão.

## Reauditoria geral do aplicativo — 04/12/2026

### Escopo e método

Revarri o estado atual fora de `mobile/`: 608 arquivos listados, 77 rotas de API, 19 páginas e 129 arquivos de features. Revisei fluxos de autenticação/2FA/senha, rate limiting, validação de entrada, consultas e jobs Prisma, migrations, worker, scripts, PWA, configuração e documentação; também executei ESLint e TypeScript, sem executar a suíte de testes. O checkout tem 350 caminhos modificados/não rastreados, preservados nesta passagem. Não abri arquivos `.env`, não consultei serviços ou banco e não apliquei migrations.

### Achados novos

#### P2 — Política de senha pode ser contornada com espaços

`hashPassword` remove espaços nas extremidades antes de criar o hash, mas registro e troca de senha validam a senha original sem essa normalização; o login compara a senha digitada sem remover espaços. Uma senha como `"    aA1!    "` satisfaz o mínimo e as classes exigidas, mas é armazenada como `aA1!`, um segredo de quatro caracteres. O usuário também pode receber falha de login ao digitar a senha original, pois o hash foi feito da versão aparada. O reset de senha agrava a inconsistência: valida apenas comprimento e não usa a política compartilhada.

**Recomendação:** não aparar senhas; validar e armazenar exatamente os mesmos bytes/caracteres. Aplicar a política central também ao reset e manter o limite compatível com o limite de bytes do algoritmo de hash.

**Evidência:** `src/lib/password.ts:12-15`; `src/lib/passwordPolicy.ts:8-30`; `src/app/api/register/route.ts:95-127`; `src/app/api/me/password/route.ts:53-64, 102`; `src/app/api/auth/password/reset/route.ts:14-18, 82`; comparação sem normalização em `src/lib/auth.ts:138`.

#### P2 — O limite de recuperação de senha pode ser contornado por IPs distribuídos

`POST /api/auth/password/forgot` usa um único bucket composto por IP e e-mail, com limite de seis envios em 15 minutos. Como a cota do endereço depende do IP, chamadas por IPs distintos recebem buckets distintos e podem continuar disparando mensagens para o mesmo endereço. Isso permite abuso de envio de e-mail distribuído e pode consumir a cota do provedor.

**Recomendação:** aplicar buckets independentes para IP e e-mail/conta, com resposta neutra e política de cooldown.

**Evidência:** `src/app/api/auth/password/forgot/route.ts:31-51`; composição IP+extra em `src/lib/rateLimit.ts:317-321`.

#### P2 — Códigos TOTP válidos podem ser reutilizados dentro da janela

`verifyTOTP` valida o código em uma janela de ±1 período e não registra o timestep usado. O mesmo código permanece aceito repetidamente enquanto estiver nessa janela, inclusive nos fluxos de login e verificação 2FA. O rate limit reduz a velocidade das tentativas, mas não impede replay de um código capturado junto com a senha.

**Recomendação:** após validar o código, registrar atomicamente o timestep aceito por usuário e rejeitar timestep igual ou anterior. O fluxo atual valida o código no preflight e novamente no login; a validação deve ser consolidada para consumir o código uma única vez sem bloquear o próprio login legítimo.

**Evidência:** `src/lib/totp.ts:43-56`; chamadas em `src/lib/auth.ts:151-169` e `src/app/api/auth/2fa/verify/route.ts:89-98`.

#### P3 — Instruções de setup apontam para arquivo inexistente

O README manda copiar `.env.example`, mas esse arquivo não existe no checkout nem está versionado. O setup também orienta `prisma migrate dev`, enquanto as instruções de migration exigem `SHADOW_DATABASE_URL` e o bloco de ambiente do README não a documenta. Um clone novo não consegue seguir as instruções de configuração como estão escritas.

**Recomendação:** versionar um `.env.example` sem segredos, documentar a variável de shadow database ou usar o fluxo de aplicação apropriado para o primeiro setup local.

**Evidência:** `README.md:114-121`; ausência de `.env.example`; `docs/DATABASE_MIGRATIONS.md:7`.

### Oportunidades e gaps condicionais

- ESLint analisou 383 arquivos fora do mobile: zero erros e 16 warnings em 14 arquivos, todos `react-hooks/set-state-in-effect`. Eles apontam atualizações de formulário/lista disparadas dentro de efeitos e possíveis renderizações em cascata; priorizar telas frequentes e medir antes/depois da refatoração. Exemplos: `src/features/assessments/components/AssessmentEditDrawer.tsx`, `src/features/tasks/components/SessionModal.tsx` e `src/features/clients/components/ClientTasksManager.tsx`.
- Não há `.github/workflows` versionado no checkout. Isso não prova ausência de CI externa; faltam evidências locais de quais verificações bloqueiam merge/deploy.
- `listClientTasksForUserOrOwner` continua sem consumidores encontrados e sem paginação, incluindo tarefas e relações; mantê-lo é custo de manutenção hoje, e ativá-lo sem limite reintroduziria volume sem teto. O helper deve ser removido ou paginado antes de voltar a ser usado.

### Revalidação de correções anteriores

- O parser booleano do endpoint de conclusão diária agora preserva `"false"`; `parseIntParam` responde por erro 400; reenvio de verificação de e-mail possui limites independentes por IP e usuário.
- As correções anteriores de takeover de conta via cadastro de cliente, PATCH parcial, outbox de gamificação, retenção de jobs e mensagens genéricas de cron continuam presentes no código.
- `tsc --noEmit` passou. ESLint passou sem erros, com os 16 avisos descritos acima. Nenhum teste foi executado.
- Não encontrei novo P1 de código confirmado nesta passagem. Permanecem sem confirmação operacional a aplicação das migrations, a migração de sementes TOTP legadas e a configuração de CI/crons nos ambientes.

**Conclusão:** esta rodada encontrou três P2 novos de autenticação/abuso e um P3 confirmado de documentação de setup, além de oportunidades de performance e CI. Nenhuma pasta ou fluxo exclusivamente mobile foi analisado.

## Correção dos P2 — 04/12/2026

- **Política/normalização de senhas:** `hashPassword` agora preserva a senha exatamente como digitada, rejeita senha vazia e limita a 72 bytes UTF-8 para corresponder ao limite do bcrypt. A política compartilhada verifica também esse limite e é aplicada no reset de senha além do cadastro e troca autenticada. O teste existente de hashing foi atualizado para exigir correspondência exata dos espaços.
- **Abuso no reset:** o endpoint público de recuperação agora mantém limites independentes: 30 requisições por IP e 6 por e-mail normalizado a cada 15 minutos. O e-mail é hasheado para compor a chave estável; a resposta continua neutra quanto à existência da conta.
- **Replay TOTP no web login:** a validação retorna o timestep aceito e o novo helper consome esse timestep uma única vez pelo rate limiter compartilhado. O endpoint `/api/auth/2fa/verify` e o `authorize` do NextAuth usam a mesma proteção. O bucket é limitado a uma aceitação por usuário/timestep por quatro minutos; produção falha fechado se o backend distribuído estiver indisponível. Nenhum arquivo de login mobile foi alterado.

### Verificações desta correção

- `npx.cmd tsc --noEmit --pretty false`: passou.
- ESLint direcionado aos arquivos alterados: passou sem erros ou avisos.
- `git diff --check` nos arquivos alterados: passou; `mobile/` sem alterações.
- Não executei testes, build, Prisma CLI, migrations ou consultas ao banco. A operação da proteção TOTP em produção depende do backend compartilhado de rate limit já requerido para os demais fluxos críticos; a configuração do ambiente não foi consultada.

**Estado:** os três P2 de autenticação/abuso identificados na reauditoria foram tratados no fluxo web. A verificação mobile segue fora do escopo solicitado.

## Reauditoria geral — 04/12/2026 (varredura pós-P2)

### Escopo e método

Nova leitura estática do checkout atual, fora da pasta `mobile/` e das rotas sob `/api/mobile`: inventário de 609 arquivos (sem `node_modules` e cliente Prisma gerado), 76 rotas de API, 19 páginas e 129 arquivos de features. A revisão revalidou os P2 de senha, recuperação de senha e replay TOTP corrigidos na seção anterior; examinou rotas públicas/mutações, rate limiting, payloads, configuração, uploads e gargalos reportados. O checkout tinha 354 caminhos modificados ou não rastreados; foram preservados. Não abri arquivos de ambiente, não consultei serviços/banco e não executei testes, build, Prisma CLI ou migrations.

### Achado novo

#### P2 — Endpoint de upload lê o corpo inteiro antes do limite de tamanho

`POST /api/upload/image` só verifica o tamanho de 4 MB depois de `request.formData()` ou `request.json()` materializar a requisição; no fluxo JSON, ainda converte o base64 para um `Buffer` e um `File` antes da checagem. Assim, um usuário autenticado pode enviar um corpo muito maior que o limite anunciado e forçar alocação de memória e processamento antes da rejeição. Sob concorrência, isso pode pressionar ou esgotar a memória da instância. A auditoria estática não confirma se o proxy/plataforma de produção impõe outro limite anterior.

**Recomendação:** aplicar limite de bytes ao corpo antes de fazer parse (incluindo leitura em streaming para não confiar apenas em `Content-Length`), rejeitar payload acima do teto cedo e manter também a validação do tamanho do arquivo decodificado. Configurar um teto compatível no proxy/plataforma como defesa adicional.

**Evidência:** `src/app/api/upload/image/route.ts:30-42` faz o parse sem limite local; `:63-71` materializa o buffer/arquivo; `:81-84` só então valida 4 MB.

### Revalidação e oportunidades

- As correções recentes permanecem no código: senha é preservada sem aparar e limitada a 72 bytes UTF-8; reset aplica a política compartilhada; recuperação usa buckets independentes por IP e e-mail; login/verificação 2FA web consomem o timestep TOTP uma vez. Nenhum fluxo mobile foi alterado ou auditado.
- `npx.cmd tsc --noEmit --pretty false` passou.
- `npx.cmd eslint src scripts worker` terminou com zero erros e 16 avisos `react-hooks/set-state-in-effect` em 14 arquivos, indicando possíveis atualizações de estado e renderizações em cascata; priorizar telas de uso frequente e medir antes/depois da refatoração.
- O achado P3 já registrado sobre setup do README e `.env.example` continua pendente. Também continuam condicionais à configuração externa a presença de CI e os limites impostos por proxy/plataforma; não foram tratados como achados novos confirmados.
- Não foi confirmado P1 novo nesta rodada. Não executei testes, conforme o escopo de auditoria estática desta passagem.

**Conclusão:** foi identificado um P2 adicional no limite de corpo do endpoint de upload. A correção exige limitar o corpo antes do parse; o limite pós-parse de arquivo, sozinho, não protege a memória da instância.

## Correção do P2 de upload — 04/12/2026

- O endpoint agora lê o corpo em streaming e interrompe a leitura quando ultrapassa 6 MiB, inclusive quando `Content-Length` não existe ou não é confiável. Conteúdos acima do teto recebem HTTP 413 antes de parsear JSON ou multipart.
- O teto de 6 MiB comporta a expansão base64 de uma imagem de até 4 MiB e a sobrecarga normal de JSON/multipart. No fluxo JSON, a string base64 é limitada antes de `Buffer.from`; o tamanho decodificado e o tamanho do arquivo multipart continuam sendo verificados contra o limite de 4 MiB.
- `npx.cmd tsc --noEmit --pretty false`: passou. ESLint direcionado ao endpoint: passou sem avisos. `git diff --check`: passou.
- Não executei testes, conforme as instruções da sessão. Nenhum arquivo dentro de `mobile/` foi alterado.

**Estado:** o P2 de alocação excessiva de memória antes da validação foi corrigido no código. Um limite adicional no proxy/plataforma segue recomendado como defesa em profundidade e não foi validado nesta sessão.

## Auditoria geral do aplicativo — 04/12/2026 (varredura atual)

### Escopo e método

Revisei o checkout atual fora de `mobile/` e de `/api/mobile`: 609 arquivos de projeto, 76 handlers de API, 19 páginas e 129 arquivos de features. A varredura transversal cobriu autenticação/autorização, validação e tamanho de payloads, rate limits/CSRF, operações Prisma e paginação, 2FA, Stripe, uploads, worker/PWA, crons/jobs, scripts de manutenção, schema/migrations, dependências/configuração e instruções de setup. O checkout já continha 354 caminhos modificados ou não rastreados; preservei esse estado. Não abri `.env`/`.env.test`, não consultei banco ou serviços, e não executei testes, build, Prisma CLI ou migrations.

### Achado novo confirmado

#### P2 — Configuração de exercício pode provocar alocação sem limite de memória

O endpoint autenticado `POST /api/client-tasks/[id]/exercises` aceita `exerciseTypeConfig` como `z.record(z.string(), z.unknown())`, com corpo limitado a 64 KiB, mas sem limites para valores internos. No `GET` da mesma rota, `totalDrops` é copiado diretamente para `realSets`; `normalizeSetsProgress` usa esse valor para criar sete arrays com `Array(sets).fill(false)`, sem validar um teto. Há também um caminho direto: `/api/client-task-exercises/[id]/sets-progress` calcula `totalSets` a partir do mesmo campo e cria um array do tamanho informado ao receber progresso, antes de persistir. Um provider pode gravar, por exemplo, `totalDrops: 10000000`; depois, a leitura ou atualização de progresso tenta materializar dezenas de milhões de posições e pode consumir centenas de megabytes ou falhar a rota por pressão de memória. A rota bulk repete o padrão: seu normalizador cria um array por dia a partir de `totalSets` sem máximo.

**Recomendação:** validar cada configuração com schema discriminado pelo tipo de exercício e limites para `totalDrops`/listas; impor ainda um teto defensivo no normalizador antes de qualquer alocação, respondendo com erro de validação quando excedido. Aplicar a mesma regra em todas as rotas de leitura/bulk e nos templates.

**Evidência:** `src/app/api/client-tasks/[id]/exercises/route.ts:71-95, 296-311, 355-372`; alocação baseada em `totalSets` em `src/app/api/client-task-exercises/[id]/sets-progress/route.ts:123-163`; duplicação em `src/app/api/client-task-exercises/bulk/route.ts:9-24, 114-145`; `exerciseTypeConfig` sem shape em `src/lib/schemas.ts:350-366`.

### Revalidação dos achados anteriores

- A proteção do upload corrigida na rodada anterior continua limitando a leitura do corpo em streaming a 6 MiB antes de parsear; o conteúdo base64 e o arquivo decodificado/multipart continuam limitados a 4 MiB.
- Continuam presentes as correções de rate limit/origem nas mutações de 2FA, limites de range e volume dos heatmaps, validação same-origin de destino de push, remoção de cache de imagem privada, chamadas Stripe fora da transação e escopo seguro no script global de exercícios.
- As correções anteriores de senha, recuperação de senha, TOTP no login web, estado parcial de PATCH, gamificação idempotente, retenção/lease de jobs e sanitização de erro também permanecem no código.
- `npx.cmd eslint src scripts worker prisma --ignore-pattern '**/mobile/**' --ignore-pattern 'src/generated/**'`: zero erros e 16 avisos `react-hooks/set-state-in-effect`. O padrão pode causar renderizações em cascata; os avisos devem ser priorizados pelas telas de maior uso e medidos antes/depois.
- Não rodei `tsc`: o `tsconfig.json` inclui `src/app/api/mobile`, então o comando padrão analisaria código dentro do escopo que o usuário pediu para excluir. Também não executei testes.

### Gaps e condições operacionais ainda pendentes

- **P3 — Setup de clone novo:** `README.md` ainda orienta copiar `.env.example`, mas o arquivo não existe no checkout/versionamento. A documentação de migrations também requer `SHADOW_DATABASE_URL` para `migrate dev`, sem incluí-la no bloco de setup do README.
- Não há `.github/workflows` no repositório; a existência de CI externa não foi verificada.
- Continua sem confirmação operacional se as migrations de ledger Stripe, gamificação e retenção, a conversão de segredos TOTP legados e os crons/segredos estão aplicados e configurados nos ambientes. Não acessei o banco ou o deploy.
- As oportunidades já registradas de redução de warnings React e de paginação/remoção do helper de tarefas sem consumidores permanecem candidatas de otimização; não alterei código nesta auditoria.

**Conclusão:** não confirmei P1 novo; encontrei um P2 novo de configuração de exercício que pode provocar uso excessivo de memória em rotas autenticadas. O P2 de upload permanece corrigido. As pendências de migrations/TOTP/crons dependem de validação operacional, e o P3 de setup continua aberto. Nenhuma pasta ou rota exclusivamente mobile foi auditada.

## Correção do P2 de contagem de séries — 04/12/2026

- Criado um limite compartilhado: até 100 séries base por exercício e até 200 posições de progresso em supersets. Um helper calcula a quantidade sem confiar em valores JSON persistidos; contagens ausentes, fracionárias, negativas ou acima do teto são consideradas inválidas.
- As configurações recebidas nos schemas de template/tarefa agora validam `totalDrops`, `sets` e `drops`, rejeitando números e listas acima do limite antes de persistir. Rotas de edição e criação de exercício usam a mesma validação.
- As rotas de leitura de exercícios por tarefa e bulk verificam todas as contagens antes de criar arrays; dados legados inválidos recebem HTTP 422. O endpoint de atualização de progresso também responde 422 antes de alocar. O cache da rota de tarefa é validado antes de ser servido e invalidado se contiver contagem insegura.
- O mesmo cálculo limitado é usado pela interface de tarefas, incluindo o fluxo offline; arrays legados são limitados antes de serem filtrados ou copiados. O serviço de progresso compartilhado também limita a contagem e as cópias de dados persistidos.
- TypeScript passou com configuração temporária que excluiu explicitamente `mobile/` e todos os diretórios `**/mobile/**`; o arquivo temporário foi removido. ESLint direcionado terminou sem erros e com um aviso preexistente `react-hooks/set-state-in-effect` em `ClientProviderTasksClient.tsx:265`; `git diff --check` passou.
- Não executei testes. Nenhum arquivo de `mobile/` foi alterado.

**Estado:** o P2 de alocação excessiva por contagem de séries foi corrigido nos caminhos de entrada, cache, leitura e atualização de progresso.

## Reauditoria geral — 04/12/2026 (varredura após P2 de séries)

### Escopo e método

Nova passagem estática do checkout fora de `mobile/` e dos fluxos em `/api/mobile`: 611 arquivos de projeto, 76 handlers de API, 19 páginas e 129 arquivos de features. Revarri autorização/CSRF, validação e limites, alocações dinâmicas, consultas Prisma, arquivos offline/PWA, worker, crons/jobs, scripts, migrations, configuração e documentação. Havia 356 caminhos modificados ou não rastreados; foram preservados. Não abri conteúdo de `.env`/`.env.test`, não consultei banco ou serviços e não executei testes, build ou Prisma CLI.

### Achado residual

#### P3 condicional — Renderização offline ainda confia em contagens/configurações legadas de exercício

O fluxo de sincronização mantém exercícios em IndexedDB para uso offline. Na renderização de superset, `ClientProviderTasksClient` volta a usar diretamente `ex.sets` para calcular `targetLength` e preenche um array até esse tamanho, sem reutilizar o helper limitado aplicado na inicialização do progresso. Na pirâmide, a configuração cacheada é passada ao card, que faz `Math.max(...config.sets.map(...))` e renderiza a lista sem limitar seu tamanho. As APIs atuais recusam configurações fora do teto, então a condição é principalmente um registro offline antigo/corrompido, criado antes da validação, que permaneça no dispositivo; esse caso pode travar a tela ou lançar erro durante a renderização.

**Recomendação:** aplicar `getExerciseSetCount` também na renderização do superset; limitar/validar a lista de séries da pirâmide antes de chamar o card; e sanitizar os registros offline ao sincronizar ou carregá-los, com tratamento visual de dados inválidos.

**Evidência:** `src/features/tasks/components/ClientProviderTasksClient.tsx:697, 734-752`; `src/features/tasks/components/exercise-types/PyramidExerciseCard.tsx:40, 86`; cache offline em `src/lib/offline/tasksSync.ts:70-113` e sincronização inicial em `src/components/InitialSync.tsx:326-349`.

### Revalidação e gaps

- O teto do P2 de séries está presente na entrada das configurações, nos endpoints de leitura/progresso/bulk e nas rotas web online; o P2 de upload continua limitando o corpo por stream antes do parse. O achado acima é restrito à leitura/renderização de estado offline antigo.
- Os P2/P3 anteriores de 2FA, heatmaps, push, cache de imagens, Stripe, script de manutenção, senha, recuperação, TOTP web, integridade de PATCH e gamificação permanecem corrigidos no código inspecionado.
- TypeScript passou em configuração temporária com `mobile/` e `**/mobile/**` excluídos. ESLint amplo, com os mesmos caminhos excluídos, terminou com zero erros e 16 avisos `react-hooks/set-state-in-effect`.
- O README ainda referencia `.env.example` inexistente e não documenta `SHADOW_DATABASE_URL` no setup local. Não há `.github/workflows` no repositório; CI externa não foi verificada.
- Continuam sem confirmação as migrations implantadas, a conversão de segredos TOTP antigos e a configuração real dos crons/segredos. Isso depende de consultar ambientes e banco, o que ficou fora desta auditoria.
- Não confirmei novo P1 ou P2 remoto nesta rodada. O helper `listClientTasksForUserOrOwner` continua sem consumidores encontrados e sem paginação; manter inativo ou paginar antes de reativar.

**Conclusão:** não há P1/P2 novo confirmado nas rotas online revisadas. Permanece um P3 condicional de compatibilidade/performance no fluxo offline com dados antigos de exercício; o setup/documentação e as verificações operacionais seguem pendentes.

## Correção do P3 offline — 04/12/2026

- A renderização de superset agora deriva os slots de progresso de `getExerciseSetCount`; contagens inválidas exibem uma mensagem de sincronização e não alocam arrays grandes. O card também limita diretamente cada chamada a 100 rounds.
- A configuração de pirâmide agora é parseada e validada antes de renderizar. Configurações ausentes/corrompidas ou com mais de 100 séries exibem uma mensagem de sincronização; o card aplica a mesma validação como defesa adicional e limita o progresso ao comprimento validado.
- A sincronização para IndexedDB descarta registros com contagens/configurações inválidas e limita os vetores de progresso. A leitura também revalida dados já persistidos para cobrir caches antigos do dispositivo.
- Verificação estática: TypeScript passou com `mobile/` e `**/mobile/**` excluídos; ESLint direcionado terminou sem erros e manteve um aviso existente `react-hooks/set-state-in-effect` em `ClientProviderTasksClient.tsx:264`; `git diff --check` nos arquivos deste P3 passou. A verificação global do diff ainda aponta whitespace em arquivos gerados do Prisma já modificados no checkout, fora deste P3.
- Não executei testes, build ou Prisma CLI. Nenhum arquivo de `mobile/` foi alterado.

**Estado:** P3 de renderização de contagens/configurações offline de superset e pirâmide corrigido.

## Auditoria geral do aplicativo — 04/12/2026 (nova varredura sem mobile)

### Escopo e método

Varredura estática do checkout, excluindo `mobile/`, `**/mobile/**` e fluxos exclusivos em `/api/mobile`. Foram inventariados 610 arquivos de projeto fora de dependências, build e código Prisma gerado, 76 handlers de API, 379 arquivos TS/TSX da aplicação e 191 arquivos em testes/scripts/worker/Prisma. O checkout tinha 358 caminhos modificados ou não rastreados; o estado existente foi preservado. Não abri `.env` ou `.env.test`, não consultei banco/serviços, não executei testes, build, Prisma CLI ou auditoria remota de dependências.

Revisei autenticação e autorização por tenant, validações e limites, consultas e alocações, uploads, cache/PWA, offline/IndexedDB, jobs/crons, worker, configurações, estrutura e documentação. Buscas estáticas não encontraram uso de `eval`/`new Function`, SQL raw unsafe, segredos `NEXT_PUBLIC_*` aparentes ou desativação da validação TLS. O `dangerouslySetInnerHTML` encontrado está no layout para conteúdo estático; não foi confirmado como vetor de entrada controlada.

### Achado novo

#### P2 condicional — Sync de avaliações aumenta concorrência e memória conforme cresce a base

No sync inicial do prestador, o app solicita o histórico completo de avaliações de todos os clientes e mantém o resultado agregado em memória antes de persistir no IndexedDB. `listClientAssessmentsForClients` divide os IDs em grupos de 100 e inicia todos os grupos com `Promise.all`; cada grupo percorre todas as páginas sequencialmente, sem limite global de concorrência ou de avaliações. O endpoint limita cada resposta a 100 linhas, mas isso não limita o volume total nem a quantidade de lotes concorrentes. Em contas grandes ou com histórico extenso, a sincronização pode criar picos de requisições, consultas com `skip` profundo, consumo de memória e demora/bloqueio na inicialização offline.

**Evidência:** `src/features/assessments/api.ts:62-78` e `src/components/InitialSync.tsx:360-374`; paginação do endpoint bulk em `src/app/api/client-assessments/bulk/route.ts:10-51`.

**Recomendação:** limitar a concorrência dos grupos, evitar baixar todo o histórico na inicialização (sincronizar janela recente e carregar o restante sob demanda) e preferir cursor estável à paginação por `skip` para histórico grande.

### Gaps e oportunidades revalidados

- ESLint amplo (`src`, `scripts`, `worker` e `prisma`, ignorando caminhos mobile) terminou sem erros e com 16 avisos `react-hooks/set-state-in-effect`. Esses efeitos fazem atualizações síncronas de estado que podem causar renderizações adicionais; revisar formulário por formulário e distinguir sincronização necessária de estado derivável.
- TypeScript passou com configuração temporária excluindo `mobile/` e `**/mobile/**`; o arquivo temporário foi removido.
- Permanecem pendências dependentes de ambiente já registradas: confirmar a conversão dos segredos TOTP legados em dados reais, comprovar a presença/valor dos segredos de cron e confirmar migrations/configuração de CI implantadas. Não há evidência local para afirmar que essas etapas operacionais foram concluídas.
- `.env.example` continua ausente e `.github/workflows` não existe neste checkout. O README/setup deve ser reconciliado com as variáveis e o pipeline realmente usados; CI externa não foi verificada.
- Os helpers sem consumidores conhecidos e consultas sem teto em caminhos inativos devem continuar sem reativação até receber paginação/limites. Não tratei esses helpers isolados como vulnerabilidades exploráveis.
- Não foi confirmado novo P1 de código nesta varredura. O risco P1 operacional das sementes TOTP antigas continua pendente de evidência de migração, conforme a seção anterior.

### Resultado e limites

O P3 de renderização offline de superset/pirâmide foi corrigido na rodada anterior e permanece coberto por validação de contagens, configuração e progresso tanto na leitura quanto na gravação do cache. Não alterei código de aplicação nesta auditoria; nenhum arquivo de `mobile/` foi alterado. Os resultados não substituem testes E2E/integração, análise de dependências com advisories atuais, revisão do ambiente implantado ou profiling com volumes reais.

**Conclusão:** o achado novo é o custo escalável do sync completo de avaliações na inicialização. Não há P1 novo confirmado no código revisado; permanecem uma pendência P1 operacional de TOTP e otimizações/gaps de setup descritos acima.

## Correção do P2 de sync de avaliações — 04/12/2026

- O sync offline de avaliações agora mantém até 24 registros recentes por cliente. O endpoint bulk aceita esse limite por cliente e executa no máximo quatro consultas simultâneas, mantendo a autorização do prestador no filtro de cada consulta.
- `InitialSync` processa no máximo 100 clientes por chamada, aguarda e persiste cada lote antes de iniciar o próximo. Para usuários CLIENT, também limita a carga inicial a 24 avaliações; a leitura online do histórico completo continua paginada sob demanda.
- Ao atualizar cada lote, o IndexedDB remove registros anteriores dos mesmos clientes antes de salvar a janela recente; para CLIENT, o cache de avaliações é substituído integralmente. Assim, registros legados não mantêm todo o histórico. A interface avisa quando está offline que o histórico completo exige conexão.
- ESLint direcionado nos arquivos alterados passou sem avisos; TypeScript passou com `mobile/` e `**/mobile/**` excluídos; `git diff --check` direcionado passou. Não executei testes ou build.
- Nenhum arquivo de `mobile/` foi alterado.

**Estado:** o P2 condicional de concorrência e retenção sem limite de avaliações durante a sincronização inicial foi corrigido no caminho offline.

## Reauditoria completa do aplicativo — 04/12/2026 (após correção do sync)

### Escopo e revalidação

Nova varredura estática excluindo `mobile/`, `**/mobile/**` e código exclusivo em `/api/mobile`: 611 arquivos de projeto fora de dependências/build/código Prisma gerado e 76 handlers de API. O checkout tinha 359 caminhos modificados ou não rastreados; foram preservados. Não abri `.env`/`.env.test`, não consultei banco ou serviços e não executei testes, build ou Prisma CLI.

Revalidei o P2 de avaliações: a sincronização inicial agora limita a janela offline a 24 registros por cliente, processa grupos de até 100 clientes sequencialmente e grava cada grupo antes de buscar o próximo. O servidor limita a quatro consultas concorrentes e o cache substitui os dados antigos do grupo; o histórico completo segue paginado para uso online. TypeScript passou com mobile excluído e ESLint amplo terminou sem erros.

### Achado condicional no novo caminho de sync

#### P2 condicional — Modo por cliente executa até 100 consultas Prisma por lote HTTP

Para garantir até 24 avaliações por cliente, o endpoint bulk passou a executar um `findMany` individual para cada ID. O lote aceita até 100 clientes e limita a concorrência a quatro, mas ainda pode executar até 100 consultas sequenciais em 25 ondas por requisição. Em prestadores com muitas centenas ou milhares de clientes, esse fan-out pode aumentar o tempo do sync inicial e a pressão no pool/banco, embora a memória e a concorrência estejam agora limitadas.

**Evidência:** `src/app/api/client-assessments/bulk/route.ts:8-25, 47-78`; chamadas de lotes sequenciais em `src/components/InitialSync.tsx:372-383`.

**Recomendação:** medir esse caminho com volume representativo e, se o fan-out for material, trocar por uma consulta única que selecione as N avaliações mais recentes por cliente (por exemplo, `ROW_NUMBER() OVER (PARTITION BY clientId ORDER BY assessmentDate DESC, id DESC)` com parâmetros seguros) ou por uma estrutura/cache de snapshots por cliente.

### Outros resultados

- ESLint amplo (`src`, `scripts`, `worker` e `prisma`, fora de mobile) terminou com zero erros e 16 avisos `react-hooks/set-state-in-effect`, potenciais renderizações adicionais que seguem como oportunidade P3.
- As buscas de sinks não encontraram execução de `eval`/`new Function`, chamadas de SQL raw unsafe em código da aplicação ou desligamento de validação TLS. O `dangerouslySetInnerHTML` é usado no layout para um bootstrap estático de tema e recebe nonce via CSP.
- Rotas sem `requireUser`/`auth` explícitos no arquivo são endpoints públicos/autenticação, CRON/webhook ou rotas com guarda encapsulada; a inspeção não confirmou rota autenticada sem autorização nesta rodada.
- Continuam pendentes de evidência operacional a conversão dos segredos TOTP legados, a configuração real dos segredos de cron, migrations implantadas e CI externa. `.env.example` e `.github/workflows` seguem ausentes no checkout. Não fiz consulta de advisories remotos para dependências.
- Não confirmei P1 novo de código. O risco P1 operacional de TOTP continua em aberto até comprovação da migração dos dados existentes.

**Conclusão:** o P2 original de volume/memória no sync foi corrigido. Resta avaliar o fan-out de consultas por cliente em contas grandes; não medi com dados de produção. Nenhum arquivo de `mobile/` foi alterado.

## Auditoria completa do aplicativo — 04/12/2026 (varredura integral sem mobile)

### Escopo e validação

Nova revisão estática do checkout fora de `mobile/`, `**/mobile/**` e `/api/mobile`: 611 arquivos de projeto (sem dependências, build ou cliente Prisma gerado), 76 handlers de API e 380 arquivos TS/TSX da aplicação. O checkout continha 359 caminhos modificados ou não rastreados; todos foram preservados. Revarri autorização/tenancy, parsing e limites, endpoints, consultas Prisma, concorrência, upload, cache/PWA, offline, service worker, jobs, configuração, dependências declaradas, scripts, testes e documentação. Não abri `.env`/`.env.test`, não consultei banco ou serviços, e não executei testes, build, Prisma CLI ou auditoria de advisories remotos.

TypeScript passou com `mobile/` e `**/mobile/**` excluídos. `npx eslint .` terminou com zero erros e 16 avisos `react-hooks/set-state-in-effect`; a configuração do ESLint ignora `mobile/**`. Nenhum arquivo mobile foi alterado.

### Achados atuais

#### P2 condicional — Sync por cliente faz fan-out de consultas no banco

O caminho limitado por cliente executa um `findMany` para cada ID. Cada requisição aceita 100 IDs, com quatro consultas ativas por vez, o que equivale a até 100 consultas em 25 ondas. Os lotes HTTP são sequenciais no `InitialSync`; portanto, contas com muitas centenas ou milhares de clientes podem prolongar o sync inicial e aumentar a carga no pool/banco. A memória e a quantidade simultânea de consultas estão limitadas, mas o custo total por número de clientes permanece linear e com muitas idas ao banco.

**Evidência:** `src/app/api/client-assessments/bulk/route.ts:8-25,47-78`; `src/components/InitialSync.tsx:373-383`.

**Recomendação:** medir com uma conta grande; se representar latência relevante, buscar uma única consulta com limite por grupo via função de janela (`ROW_NUMBER() OVER (PARTITION BY clientId ...)`) ou manter snapshots recentes por cliente.

#### P2 condicional — Paginação legada aceita offset sem teto e sem limite de rota explícito

Quando `perClientLimit` não é informado, o endpoint bulk aceita `skip` sem teto máximo e valida com `Number.isInteger`, sem exigir `Number.isSafeInteger`. Um prestador/admin autenticado pode solicitar offsets extremamente profundos, que tendem a degradar consultas com `OFFSET`; valores fora da faixa aceita pelo Prisma podem virar HTTP 500 pelo tratamento genérico. O endpoint não declara rate limit próprio. O helper atual do sync usa `perClientLimit`, mas o modo legado continua acessível diretamente e pode ser chamado por clientes antigos ou automação.

**Evidência:** `src/app/api/client-assessments/bulk/route.ts:84-99`; o wrapper `src/lib/api-handler.ts` não aplica limitação de chamadas.

**Recomendação:** validar `skip` como inteiro seguro com teto explícito, responder 400 para valores inválidos e migrar histórico profundo para cursor; avaliar rate limit específico para leitura em lote.

### Revalidação de segurança e itens em aberto

- Buscas exatas não encontraram invocações de `eval(`, `new Function`, `$queryRawUnsafe` ou `$executeRawUnsafe` em código da aplicação; a única ocorrência de `dangerouslySetInnerHTML` é o bootstrap estático de tema no layout. A configuração do cliente PostgreSQL exige validação TLS (`rejectUnauthorized: true`).
- Rotas que não contêm `requireUser` diretamente correspondem a autenticação/recuperação/cadastro, CSP report, webhook, CRON ou handlers com controle encapsulado; não confirmei rota autenticada sem autorização por tenant nesta passagem.
- O P2 original de sync de avaliações permanece corrigido quanto ao histórico offline: até 24 registros por cliente, grupos de 100 gravados sequencialmente, quatro consultas concorrentes e remoção do cache antigo do grupo. O histórico completo segue online.
- Pendências operacionais sem evidência local: conversão dos segredos TOTP legados no ambiente real, configuração dos segredos de cron e estado das migrations implantadas. `.env.example` continua ausente apesar da instrução no README, e `.github/workflows` não existe no checkout; CI externa não foi verificada.
- Os 16 avisos ESLint são oportunidades de reduzir renderizações em componentes/hooks; não são falhas de compilação. Advisories atuais de dependências não foram consultados por não fazer parte de uma varredura offline.
- Não confirmei P1 novo de código. A pendência de dados TOTP continua classificada como P1 operacional até comprovação da conversão dos dados existentes.

**Conclusão:** o sync offline agora tem limites explícitos. Permanecem dois riscos condicionais no endpoint de avaliações em lote: fan-out de consultas e offset legado sem teto. Não foi confirmada nova falha P1 de código; itens operacionais e de setup dependem de evidência fora do checkout.

## Auditoria completa do checkout atual — 04/12/2026 (nova varredura sem mobile)

### Escopo e método

Revisão estática do checkout fora de `mobile/`, `**/mobile/**` e rotas/código exclusivamente mobile: 611 arquivos de projeto fora de dependências/build/Prisma gerado, 76 handlers de API e 380 arquivos TS/TSX da aplicação. Havia 359 caminhos modificados ou não rastreados; foram preservados. Revisei autorização por usuário/tenant, parsing/limites, rotas e consultas, uploads, sincronização offline, PWA/service worker, concorrência, persistência, scripts, jobs, configuração, estrutura e documentação. Não abri `.env`/`.env.test`, não acessei banco/serviços nem executei testes, build, Prisma CLI ou auditoria remota de advisories.

`npx eslint .` terminou com zero erros e 16 avisos `react-hooks/set-state-in-effect`; a configuração exclui `mobile/**`. TypeScript passou com `mobile/` e `**/mobile/**` excluídos. Nenhum arquivo de mobile foi alterado.

### Achados atuais

#### P2 condicional — Sincronização offline acumula históricos completos e dispara lotes sem limite global

`InitialSync` percorre todas as páginas de clientes, templates, tarefas e threads, acumulando cada conjunto inteiro em memória. As funções de tarefas e exercícios agrupam IDs em lotes de 100, iniciam todos os lotes com `Promise.all` e percorrem todas as páginas antes de retornar. O carregamento de mensagens faz o mesmo com threads e baixa o histórico completo; depois inicia uma sincronização IndexedDB por thread em outro `Promise.all`. Para contas grandes, a carga inicial pode gerar rajadas de requests, múltiplas consultas concorrentes, grande retenção de dados em memória e transações IndexedDB simultâneas, causando lentidão ou congelamento do navegador.

**Evidência:** `src/components/InitialSync.tsx:47,300-344,395-400,458-475`; `src/features/tasks/api.ts:28-49`; `src/features/tasks/exercisesApi.ts:80-100`; `src/features/feedback/api.ts:68-103`; `src/lib/offline/feedbackSync.ts:76-111`.

**Recomendação:** limitar concorrência global e gravar cada página/lote no IndexedDB antes de buscar o próximo; manter uma janela recente para mensagens/entidades necessárias offline e carregar históricos antigos sob demanda. As avaliações já seguem esse padrão parcial, com limite por cliente.

#### P2 condicional — Endpoints paginados aceitam offsets profundos sem teto

Vários handlers convertem `skip` com `Number.isInteger` e aceitam qualquer valor não negativo. Isso inclui `/api/client-assessments/bulk`, `/api/client-tasks/bulk`, `/api/client-task-exercises/bulk`, `/api/feedback/messages/bulk`, `/api/my-tasks/sync`, `/api/clients`, `/api/exercise-templates` e `/api/feedback/threads`. Offsets profundos aumentam o trabalho do banco com `OFFSET`; valores inteiros fora da faixa segura podem falhar na validação do Prisma e virar HTTP 500. Entradas não numéricas em parte dos handlers são silenciosamente convertidas para a primeira página. Não encontrei limite de leitura específico nos handlers bulk; os rate limits encontrados em `clients` e `exercise-templates` são para mutações.

**Evidência:** `skip` em `src/app/api/client-assessments/bulk/route.ts:85-96`, `src/app/api/client-tasks/bulk/route.ts:20-31`, `src/app/api/client-task-exercises/bulk/route.ts:62-73`, `src/app/api/feedback/messages/bulk/route.ts:19-31`, `src/app/api/my-tasks/sync/route.ts:18-29`, `src/app/api/clients/route.ts:25-36`, `src/app/api/exercise-templates/route.ts:17-29` e `src/app/api/feedback/threads/route.ts:11-23`.

**Recomendação:** validar com `Number.isSafeInteger`, teto explícito e resposta 400; adotar cursor para históricos que possam crescer; aplicar rate limit de leitura nas rotas bulk.

#### P3 condicional — Sync offline de clientes, tarefas e exercícios não remove linhas apagadas no servidor

Os sync helpers de clientes, tarefas e exercícios usam `bulkPut` para inserir/atualizar os registros recebidos, sem reconciliar IDs ausentes nem remover dados dos pais que foram apagados. Depois da exclusão online, o IndexedDB pode continuar exibindo tarefas/clientes antigos quando a aplicação estiver offline, além de acumular registros obsoletos ao longo do tempo.

**Evidência:** `src/lib/offline/clientsSync.ts:5-41,74-99`; `src/lib/offline/tasksSync.ts:6-49,72-129`; chamadas em `src/components/InitialSync.tsx:300-346`.

**Recomendação:** reconciliar por escopo de owner/cliente após sync completo ou manter tombstones de exclusão; não limpar tabelas globais durante atualizações parciais.

### Revalidação de segurança e pendências

- Buscas exatas não encontraram `eval(`, `new Function`, `$queryRawUnsafe` ou `$executeRawUnsafe` em código da aplicação. O `dangerouslySetInnerHTML` encontrado é o bootstrap estático de tema no layout; as configurações PostgreSQL encontradas mantêm `rejectUnauthorized: true`.
- A triagem de rotas sem `requireUser` local identificou fluxos públicos/autenticação, CSP report, CRON/webhook, e rotas com guarda encapsulada; não confirmei nesta passagem uma rota autenticada sem autorização por tenant.
- O sync de avaliações mantém o limite de 24 registros por cliente e lotes gravados sequencialmente, mas continua com fan-out de até 100 consultas Prisma por requisição no modo por cliente, já registrado acima como gargalo condicional.
- Continua pendente comprovar a conversão dos segredos TOTP antigos no ambiente real, a presença/configuração dos segredos de cron e o estado das migrations implantadas. `.env.example` não existe embora o README o referencie; `.github/workflows` não está no checkout. CI externa não foi verificada.
- Os 16 avisos ESLint são oportunidades de reduzir renderizações extras e não falhas de compilação. Advisories atuais de dependências não foram consultados.
- Não confirmei P1 novo de código. O risco P1 operacional de TOTP permanece aberto até haver evidência da conversão no banco.

**Conclusão:** os maiores riscos atuais nesta varredura são a sincronização offline de históricos sem janela global e a paginação por offset sem teto em vários endpoints; também falta reconciliar caches offline após exclusões. Não alterei código de aplicação nesta auditoria.

## Auditoria profunda de dados e operação — 04/12/2026 (sem mobile)

### Achados complementares

#### P3 condicional — Índices não cobrem a ordenação das consultas de avaliações e exercícios

`ClientAssessment` possui índices separados em `clientId` e `assessmentDate`, mas os endpoints consultam por cliente e ordenam por `assessmentDate DESC, id DESC`. `ClientTaskExercise` possui índice apenas em `clientTaskId`, enquanto listagens em lote ordenam por `clientTaskId, order, id`. Em tabelas grandes, o banco pode precisar ordenar resultados depois do filtro e em paginações repetidas.

**Evidência:** `prisma/schema.prisma:384-418,475-509`; consultas em `src/app/api/clients/[id]/assessments/route.ts:60-62`, `src/app/api/client-assessments/bulk/route.ts:47-76` e `src/app/api/client-task-exercises/bulk/route.ts:69-74`.

**Recomendação:** medir `EXPLAIN ANALYZE` em ambiente com dados representativos e avaliar índices compostos `(clientId, assessmentDate, id)` e `(clientTaskId, order, id)`. Criar migration e medir impacto de escrita antes de aplicar em produção.

### Revalidação adicional

- `sentry.server.config.ts` e `sentry.edge.config.ts` usam amostragem configurável, com padrão de 10% das transações em produção; o achado histórico de 100% não se aplica à configuração atual.
- O logger mascara campos sensíveis comuns (`password`, `token`, `email`, `authorization`, TOTP e identificadores de rede) antes de enviar eventos estruturados. A triagem não confirmou um novo vazamento de segredo por logs.
- As sincronizações de clientes, tarefas e exercícios continuam usando `bulkPut` sem reconciliar IDs ausentes; isso mantém o risco P3 de dados obsoletos offline após exclusão online. Feedback permanece sujeito ao acúmulo de histórico e transações concorrentes descrito na seção anterior.
- Os demais limites operacionais continuam: conversão de segredos TOTP legados, configuração efetiva dos CRONs, migrations implantadas, CI externa e advisories de dependências dependem de evidência externa ou consulta que não foi realizada.

**Conclusão desta passada:** não surgiu novo P1 de código. A auditoria acumula dois P2 condicionais de volume (sync offline integral e offsets sem teto), P3 de reconciliação do cache offline e oportunidades de índices compostos. Não alterei código, migrations ou arquivos de `mobile/`.

## Atualização da estabilização — 05/12/2026

- A branch `codex/auditoria-estabilizacao` preserva as alterações locais preexistentes. Foi adicionado `.env.example`; o README agora usa a porta local 3003 e os nomes atuais de Redis.
- Os endpoints bulk revisados validam `limit` e `skip` com limite de 10.000; a sincronização offline limita lotes simultâneos a 3 e registros por coleção a 10.000. A substituição dos snapshots remove linhas apagadas no servidor e preserva tarefas/exercícios que ainda têm mutações offline pendentes.
- O banco local `alphafit_test` correspondia exatamente ao baseline `0_init`. O baseline foi registrado e as seis migrations seguintes foram aplicadas após backup prévio, que foi restaurado com sucesso em uma base temporária. `migrate status` informou schema atualizado e `migrate diff` não detectou divergência.
- Foi adicionada `20261205000000_drop_redundant_todo_user_index` para remover o índice simples substituído pelo índice composto.
- A conversão de sementes TOTP legadas não foi executada: `TWO_FACTOR_ENCRYPTION_KEY` não está configurada no ambiente de teste. As migrations de schema não alteraram essa coluna.
- Não foram executados testes, lint ou build nesta etapa. Permanecem necessários os testes de regressão do sync offline e uma revisão da paginação cursor-based para histórico profundo.

## Reauditoria de dependências — 08/12/2026

- `npm audit --omit=dev` não encontrou vulnerabilidades nas dependências de produção após as atualizações de Effect, Nodemailer, Sentry e Firebase Admin. Firebase Admin foi migrado para a API modular v14; Sentry foi atualizado para v11 com coleta de dados explicitamente restrita para manter o padrão de privacidade anterior.
- A dependência vulnerável `@effect/platform` usada pelo UploadThing foi atualizada por override para 0.97.1, sem rebaixar as APIs públicas de UploadThing. TypeScript e lint dos arquivos afetados passaram; `prisma validate` também passou.
- A auditoria completa agora reporta 5 achados moderados somente na árvore de desenvolvimento, todos ligados ao Next PWA/Workbox (`glob`, `minimatch` e dependências associadas). Os overrides para `serialize-javascript` e `tar` removeram os dois achados altos; o projeto declara Node >=22, compatível com Firebase Admin v14 e `tar` 8.0.2. Nenhum dos cinco avisos aparece na árvore de produção.
- Não foram executados testes automatizados nem build nesta etapa. A validação foi estática; as APIs migradas e os overrides do pipeline PWA/Capacitor ainda precisam de validação funcional/build no ambiente de desenvolvimento. Uma migração do plugin PWA deve ser avaliada para remover os avisos moderados restantes sem perder o suporte offline.

## Auditoria mobile — 09/12/2026

### Escopo e método

Inspeção estática de `mobile/` e dos handlers de API web diretamente consumidos pelo cliente: arquitetura Expo/React Native, navegação por perfil, telas, autenticação, sessão, armazenamento, cache/offline, sincronização inicial, notificações, uploads, assinatura, comunicação, acessibilidade, configuração e publicação EAS. Conferi também as versões e requisitos em documentação oficial de Expo e Reanimated. Não executei `npm install`, `npm audit`, testes, lint, build EAS, chamadas a serviços externos ou testes em aparelho nesta passada. `mobile/node_modules` e `mobile/google-services.json` não existem no checkout consultado; por isso, não há validação executável de build ou Firebase registrada.

Os achados desta seção registram a fotografia do código no início da auditoria. As correções realizadas nos incrementos de 25%, 50% e 75% estão anotadas nos checkpoints de execução ao final deste documento; os achados originais abaixo não descrevem necessariamente o estado atual.

### Achados priorizados

#### P1 — Dados offline e sessão não ficam isolados com segurança entre contas

`mobile/src/lib/api.ts` usa chaves de cache formadas por rota e parâmetros, sem incluir usuário, sessão ou origem. O interceptor devolve uma resposta GET armazenada quando a rede falha; o timestamp é gravado, mas não há expiração aplicada no caminho de leitura. O logout em `mobile/App.tsx` remove o token e `user_data`, mas não apaga as chaves de cache. Em aparelho compartilhado, uma conta que acesse a mesma rota offline pode receber dados armazenados pela conta anterior. O cache também tem fallback `ptx:` em Base64 sem criptografia e uma chave alternativa guardada no mesmo AsyncStorage, gerada com `Math.random`. Além disso, o JWT é sempre gravado em texto no AsyncStorage mesmo quando SecureStore funciona.

**Ação:** remover o fallback de token inseguro; tratar falha do SecureStore como estado de erro; revogar sessão no servidor; limpar dados/caches no logout e troca de conta; particionar cache por identidade e versão de schema; aplicar TTL, limite e purge; usar armazenamento criptográfico com chave protegida e falhar fechado, sem fallback plaintext. Revisar quais dados de treino, saúde, perfil e mensagens podem persistir.

#### P1 — Configuração nativa contradiz requisito da dependência de animação

`mobile/app.json` define `newArchEnabled: false`, mas o cliente instala `react-native-reanimated` 4.1.1. A documentação oficial do Reanimated 4 informa suporte somente à New Architecture. A incompatibilidade é confirmada estaticamente; build/runtime ainda não foi executado.

**Ação:** habilitar e validar New Architecture com o conjunto de módulos nativos, ou escolher uma versão de Reanimated compatível com a arquitetura legada. Fixar a decisão, recriar/prebuildar os projetos nativos quando aplicável, e compilar Android e iOS antes de avançar.

#### P1 — Desenvolvimento EAS está incompleto e ambiente do servidor é fixo

O perfil `development` em `mobile/eas.json` pede `developmentClient: true`, mas `expo-dev-client` não está em `mobile/package.json`. O backend da API está hardcoded para `https://perfalphihit.vercel.app/api`; a URL local comentada é `http://192.168.50.140:3000/api`, sem resolver os endereços de ambiente atuais. Não há forma declarativa de separar dev, preview e produção.

**Ação:** adicionar/configurar dev client; declarar `EXPO_PUBLIC_API_URL` por perfil EAS e para execução local; validar a origem e política HTTP local apenas em desenvolvimento, sem liberar cleartext em produção; documentar credenciais, canais, builds Android/iOS e runtime/OTA. A URL do Firebase referenciada no app config também está ausente do checkout e precisa de provisionamento seguro.

#### P1 — Logout não revoga sessão no servidor nem desregistra o dispositivo push

O endpoint `/api/mobile/login` emite token de sessão com `sessionId`, e a autorização server-side consulta revogação. Não foi encontrado handler `/api/mobile/logout`; o logout do app só remove dados locais. `unregisterPushNotifications()` existe, mas não é chamada no logout. Ela envia token Expo em `endpoint`, enquanto `/api/push/unsubscribe` valida URL (`z.string().url()`), de modo que o fluxo atual de remoção é incompatível.

**Ação:** criar/reusar endpoint autenticado de encerramento que revogue o `sessionId`, executar unsubscribe com identificador/tipo corretos e garantir limpeza local mesmo em falha de rede. Testar também logout offline e invalidação no próximo request online.

#### P2 — Sincronização inicial pode declarar sucesso parcial como concluído

`InitialSync.tsx` faz chamadas em lote para clientes, tarefas, exercícios, avaliações, heatmaps, calendário, chat e gamificação. Diversas tarefas internas capturam falhas e retornam `[]` ou `null`; a etapa externa pode então marcar o grupo como `done`. O timestamp `last_sync_timestamp` não é particionado por usuário e pode impedir uma nova sincronização logo após a troca de conta.

**Ação:** sincronizar apenas o necessário para a tela/role, limitar/paginar fan-out, registrar resultado por endpoint e quantidade, preservar falhas parciais visíveis e avançar cursor/timestamp apenas para dados confirmados. Usar estado de cache stale/online claro e timestamps por identidade.

#### P2 — Push não completa a jornada de permissão, ação e manutenção do token

O registro é tentado automaticamente assim que existe usuário, o token e payloads são enviados a `console.*`, e o toque na notificação apenas registra os dados; o TODO de navegação não está implementado. A tela de preferências e o prompt automático precisam de um modelo único de consentimento. A configuração Android refere Google Services, mas o arquivo não está presente no checkout.

**Ação:** explicar o benefício antes do pedido nativo, permitir opt-in/opt-out, validar refresh/remoção por plataforma, associar payload a rotas permitidas com validação, tratar app aberto/fechado e testar em build real. Documentar configuração Firebase/EAS por ambiente e sanitizar logs.

#### P2 — Upload de imagem e subscription têm fluxos frágeis ou incompletos

O upload Base64 duplica dados na memória e retorna `null` em erro; a etapa de upload e a atualização do perfil são requests distintos. A tela de assinatura mantém `isPro = false` e URL Vercel fixa. Isso não comprova falha universal, mas demonstra que o estado do plano e o destino não vêm de configuração/estado de assinatura confiável no cliente.

**Ação:** preferir upload binário/multipart ou URL assinada com tamanho e MIME validados; separar estado de seleção, upload e persistência; obter plano de endpoint autenticado; definir comportamento de compra/checkout próprio para mobile e URLs por ambiente.

#### P2 — Alegações de realtime e cobertura de qualidade não correspondem ao que o código declara

`ChatScreen` exibe “Tempo real”; o caminho inspecionado busca threads via HTTP e não revelou socket, subscription ou polling. `mobile/package.json` não define scripts de teste, lint ou typecheck, e não foram encontrados testes mobile. A busca encontrou cerca de 155 ocorrências de `any`/`as any`, além de ausência de metadados explícitos de acessibilidade e `testID` no código pesquisado. Esses indicadores são débitos de validação, não medição de falhas em produção.

**Ação:** implementar transporte realmente realtime ou ajustar a promessa visual; criar testes de lógica/API e smoke E2E por perfil; adicionar tipos de domínio, metadados de acessibilidade e IDs de teste nos fluxos críticos.

### Direção de UX/paridade

Há telas nativas próprias em cerca de quatorze destinos, com navegação diferente por perfil e uma área “Mais”. `mobile/src/lib/theme.ts` concentra alguns tokens, mas a varredura achou grande quantidade de cores literais e não há composição compartilhada com a Web. A paridade deve ser medida por rota e tarefa: informação, ordem, ação principal, conteúdo, estado vazio/erro/loading, regra de negócio e dados devem corresponder. O desenho pode usar padrões nativos, mas precisa manter identidade e hierarquia; “mesmo layout” não deve significar copiar CSS web para controles Android/iOS.

Há também um relato anterior de falha de sincronização ao usar `192.168.50.140:3003` em dispositivo móvel, enquanto no desktop funcionava. Esse relato não confirma que o problema esteja no cliente Expo: pode ter sido o site/PWA aberto pelo navegador do celular. A origem fixa do cliente nativo e a política de conexão local precisam ser verificadas separadamente. Não há evidência para atribuir a causa apenas a HTTP/HTTPS; reproduzir no navegador mobile e no app instalado, comparando origem, requests, resposta, armazenamento e fila de sincronização.

### Limites e próximos passos

Esta é uma auditoria de código/configuração e não declara o app “100% funcionando”. Prioridades para execução: (1) corrigir ferramenta/build e URL de API; (2) fechar token, cache e revogação; (3) corrigir push/logout e estado de sync; (4) fazer matriz de paridade e ajustes de UX responsivo; (5) adicionar testes e observabilidade; (6) build e validação em Android, iOS e tablet. Critérios e fases detalhadas estão em [UX_UI_REDESIGN_PLAN.md](UX_UI_REDESIGN_PLAN.md#plano-de-evolução-do-cliente-mobile).

Referências oficiais consultadas: [requisito da New Architecture no Reanimated 4](https://docs.swmansion.com/react-native-reanimated/docs/guides/migration-from-3.x/), [perfil `developmentClient` no EAS](https://docs.expo.dev/eas/json/), [armazenamento SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/), [runtime de updates Expo](https://docs.expo.dev/eas-update/runtime-versions/), [push do Expo](https://docs.expo.dev/versions/latest/sdk/notifications/) e [política de tráfego cleartext do Android](https://developer.android.com/privacy-and-security/security-config?authuser=22).

## Execução mobile — primeiro incremento de 25% — 09/12/2026

### Alterações implementadas

- Habilitada New Architecture em `mobile/app.json` e trocado o Babel plugin para `react-native-worklets/plugin`, compatível com Reanimated 4.
- Adicionados `expo-dev-client` e `expo-build-properties` às dependências travadas no lockfile.
- Criado `mobile/app.config.js`: o plugin nativo permite HTTP cleartext somente para `APP_ENV=development`; preview/produção mantêm a restrição. O arquivo Firebase pode vir de `GOOGLE_SERVICES_JSON` (variável do tipo arquivo EAS) ou do arquivo local ignorado pelo Git.
- Criado `mobile/src/lib/runtimeConfig.ts` e removidas URLs Vercel hardcoded da API, cadastro e assinatura. API e links web agora usam `EXPO_PUBLIC_API_URL` e `EXPO_PUBLIC_APP_URL`; release exige HTTPS e a URL de API deve terminar em `/api`.
- Incluídos endereços de exemplo para Android físico/LAN, Android Emulator e iOS Simulator em `mobile/.env.example`; perfil EAS development aponta para a API LAN atual `192.168.50.140:3003`.
- Ajustado o callback de `GenerateSessionsModal` para `onSuccess`, removendo o erro de TypeScript existente na tela de calendário.

### Verificação e limites

- `npm run config:check`: passou.
- `npx tsc --noEmit --pretty false`: passou.
- `npx expo prebuild --platform android --no-install`: passou e gerou o manifesto debug com `android:usesCleartextTraffic="true"`.
- `:app:assembleDebug` com JDK 21 do Android Studio: **BUILD SUCCESSFUL**, gerando `mobile/android/app/build/outputs/apk/debug/app-debug.apk` (~210 MB, inclui arquiteturas/debug client). A New Architecture compilou com Reanimated e Worklets.
- A verificação estática da configuração retorna cleartext `true` em development e `false` em preview/production. Não foi executada compilação iOS.
- `adb devices -l` não listou aparelho, então o APK não foi instalado nem aberto. O build usa cache/temporário Gradle em `B:\AlphaFitGradleHome` e `B:\AlphaFitJavaTmp`, pois C: estava sem espaço; nenhum cache antigo foi apagado.
- `npm audit --omit=dev --json` reportou **49 advisories** na árvore de dependências mobile: 1 low, 25 moderate, 20 high e 3 critical (`cross-spawn`, `shell-quote`, `tar`). O relatório indica correções disponíveis, mas ainda não foi triado se cada ocorrência alcança o bundle final versus ferramentas de build. Não apliquei `npm audit fix` nem overrides nesta entrega.

**Checkpoint histórico:** primeiro incremento concluído (**25%**). O bloco seguinte registra as mudanças posteriores de sessão e cache.

## Execução mobile — segundo incremento de 25% — 09/12/2026

### Alterações implementadas

- O token autenticado agora é persistido somente em `expo-secure-store`. Instalações antigas migram `auth_token_fallback` uma vez e o removem; se a gravação segura falhar, o fallback é apagado e a sessão não é aceita.
- O ID autenticado é mantido no SecureStore e perfil/respostas ficam em cache cifrado, com chave no SecureStore, AES-CBC + HMAC-SHA256, IV aleatório, validação de integridade, identidade proprietária e expiração. O TTL padrão de respostas é 24 horas; perfil, 7 dias.
- Troca de conta, expiração HTTP 401 e logout removem cache e credenciais locais. O app chama `/api/mobile/logout`; o endpoint valida o JWT mobile e revoga a sessão correspondente em `UserSession`. Falha de rede ainda permite o encerramento local, embora a revogação no servidor aguarde conectividade.
- O timestamp de sincronização inicial passou a usar o cache cifrado e particionado por conta. A escrita do cache de perfil no upload foi adaptada ao novo armazenamento.
- Logs relacionados a token de autenticação, token de push e payload de notificações foram removidos. A revisão global de logging ainda é pendente.
- Axios foi atualizado para `1.22.0`, `@expo/ngrok` foi movido para dependência de desenvolvimento e dependências transitivas corrigíveis dentro das faixas foram atualizadas. A auditoria de produção caiu de 49 para 22 findings: 0 low, 19 moderate, 3 high e 0 critical. Os três high restantes (image-size, postcss e tar) são dependências transitivas da toolchain Expo/Metro; a atualização sem quebra requer compatibilização do SDK/Metro, a validar na etapa final. Os advisories moderados restantes concentram-se majoritariamente em ferramentas Expo/React Native.

### Verificação e limites

- TypeScript mobile e web: `npx tsc --noEmit --pretty false` passou nos dois projetos.
- `npm run config:check` passou com a configuração Expo SDK 54.
- `npm audit --omit=dev`: 22 findings (0 low, 19 moderate, 3 high, 0 critical); sem `npm audit fix` ou override incompatível.
- Não foram executados testes automatizados, build Android/iOS nem validação em aparelho. Por instrução do usuário, todos os builds nativos serão feitos somente na conclusão dos 100%. O APK de 210 MB descrito no primeiro incremento é baseline gerado antes dessa instrução, não validação desta etapa.
- A API `/api/push/unsubscribe` ainda exige URL para `endpoint`, incompatível com o token opaco Expo. A chamada de remoção no logout existe, mas não está comprovado que remova o registro remoto; corrigir e validar push fica para o incremento 50–75%. Sync parcial, uploads, assinatura, chat, paridade visual e validação nativa também permanecem pendentes.

**Checkpoint:** segundo incremento concluído (**50%**). Os itens de token, isolamento/expiração de cache e revogação de sessão foram endereçados no código e passaram nas verificações estáticas listadas. A confirmação no cliente instalado e o restante da auditoria de dependências ficam para a validação final; o próximo incremento trata sincronização, push, upload, assinatura e chat.

## Execução mobile — terceiro incremento de 25% — 09/12/2026

### Alterações implementadas

- A sincronização inicial agora limita concorrência e volume, adapta os jobs à função autenticada, evita fan-out de requisições por cliente, cobre o mês atual e o seguinte no calendário e usa uma janela única de 30 dias para heatmap. Respostas servidas do cache stale não contam como atualização; erro parcial/offline é apresentado e o timestamp só avança quando todas as tarefas aplicáveis terminam com sucesso. Escritas offline continuam bloqueadas e não são enfileiradas.
- Push passou a exigir opt-in explícito por conta; a permissão nativa não é solicitada automaticamente no login. A pessoa pode desativar a preferência, o cliente chama o endpoint de remoção para tokens Expo e o tratamento de toque roteia destinos aceitos inclusive após cold start. Logs não incluem tokens ou payloads.
- Upload de imagem no app usa multipart/FormData com URI nativa em vez de Base64. O cliente persiste a URL de perfil em `/api/me` e atualiza o cache cifrado; o handler mantém limite de 4 MiB para arquivo e validação existente de multipart.
- Assinatura consulta status/plano/preço no backend. Checkout e portal retornam URL JSON para cliente bearer sem alterar o redirecionamento do fluxo web; foi criado endpoint autenticado para histórico de invoices. O cliente exige HTTPS ao abrir checkout, portal ou invoice.
- Chat usa polling HTTP a cada 30 segundos para a lista e 15 segundos para a conversa aberta, com pausa em background e indicação de stale/erro. A interface não afirma que o transporte seja realtime.
- Removida a exclusão de `/mobile/subscription` da política de cache. O fallback de GET com cache stale expõe `x-alphafit-cache: stale` para o cliente distinguir dado antigo de atualização remota.

### Verificação e limites

- TypeScript mobile: `npx tsc --noEmit --pretty false` passou.
- TypeScript web: `npx tsc --noEmit --pretty false` passou.
- `npm run config:check` no diretório `mobile/` passou com Expo SDK 54.
- Não foram executados testes automatizados, builds Android/iOS, chamadas a APIs de sandbox/provedores ou validação em aparelho nesta etapa. O usuário determinou que builds nativos sejam feitos apenas ao alcançar 100%.
- O status de 75% representa implementação integrada e checagens estáticas. Não comprova recebimento de push, upload remoto, checkout/portal/invoices Stripe, sync em rede real, reprodução do chat em aparelho, nem paridade visual Android/iOS/tablet. Esses itens exigem evidência funcional no incremento final.

**Checkpoint:** terceiro incremento de implementação concluído (**75%**). Próxima etapa: revisão de paridade e acessibilidade, validação funcional com dados sintéticos e sandbox, execução Android/iOS e tablet, e fechamento de qualidade/release. Builds Android/iOS continuam bloqueados até essa etapa de 100%, conforme instrução do usuário.

## Auditoria mobile — atualização de validação — 10/12/2026

### Falha reproduzida e corrigida

No cliente Android autenticado, abrir **Treinos** produziu `tasks.filter is not a function`. A API `/api/client-tasks` retorna `{ ok: true, data: { items, nextCursor } }`; a tela aceitava arrays e `data` como lista, mas atribuía o objeto paginado diretamente ao estado `tasks`. Foi criado um parser tolerante aos envelopes antigos e atuais, a tela passou a seguir o cursor, e os erros de rede/carregamento agora aparecem no conteúdo. Depois da atualização via Metro, a mesma conta sintética abriu Treinos e exibiu as duas tarefas esperadas. Não foi feita escrita de dados nessa jornada.

### Melhorias e checagens

- Clientes e exercícios enviam `limit`/`skip`, oferecem ação acessível para carregar mais e preservam o conteúdo já carregado em falha subsequente.
- O novo teste unitário cobre array legado, envelope de API, envelope paginado, cursor e payload inválido.
- TypeScript da raiz e de `mobile/` passaram; Expo config passou; Expo Doctor passou 18/18; cinco suites focadas passaram com 16 testes.
- APK com Development Client foi construído e instalado no Xiaomi durante o incremento. O login e as telas de painel, perfil e tarefas foram observados no aparelho usando o bundle de desenvolvimento. Esse APK é anterior à correção mais recente e não deve ser entregue como release final.
- A configuração Expo agora bloqueia a permissão Android `RECORD_AUDIO` adicionada transitivamente pela dependência de vídeo; áudio só é reproduzido, não gravado. A configuração ainda exige prebuild/build final para confirmar o manifesto do artefato.

### Pendências que mantêm o marco em 75%

- O ADB terminou offline; não foi possível terminar navegação por todas as telas ou testar cliente, tablet, rotação, fonte ampliada e teclado em Android.
- `eas whoami` retorna “Not logged in” e a máquina Windows não tem `xcodebuild`; não há build iOS assinado nem validação iOS.
- Não foi localizado `mobile/google-services.json`; push Firebase não foi entregue em dispositivo. Upload remoto, checkout/portal Stripe e demais chamadas de provedor também não foram exercitados no cliente instalado. Os testes Stripe são suites de repositório, não transações de sandbox mobile.
- `npm audit --omit=dev` retorna 25 findings (22 moderados, 3 altos, 0 críticos). O upgrade proposto para alguns problemas atravessa major do Expo/RN; precisa de atualização coordenada antes de release.
- A revisão em aparelho cobriu somente conta/provider sintética e três superfícies; não satisfaz a matriz M4–M7.

**Conclusão da auditoria:** as correções e checagens locais do incremento avançaram, mas **100% ainda não está validado**. O número permanece em 75%, como definido pela regra de marcos de 25% e pelos critérios de saída do plano.

### Gate de qualidade por PR

Foi adicionado `.github/workflows/mobile-quality.yml`, cobrindo configuração Expo, TypeScript mobile, Expo Doctor e o teste de contrato do parser/paginação. O workflow evita builds nativos e não exige credenciais de provedores. Como ainda não houve execução em GitHub Actions, o gate está configurado, mas aguarda comprovação remota; isso não altera o marco de 75%.

## Auditoria mobile — continuação Android — 10/12/2026

O usuário reautorizou o aparelho no ADB. O Xiaomi `2311DRK48G` aparece como `device` e foi usado no Development Client com uma conta sintética do papel PROVIDER. A densidade e escala de fonte do aparelho foram preservadas. Um override temporário de 360 dp foi restaurado à resolução física ao final.

### Superfícies verificadas

- Painel, alunos, tarefas, chat, biblioteca de exercícios, calendário, avaliações, heatmap/relatórios, ranking, conquistas, perfil e assinatura carregaram e permitiram navegação. Calendário alternou mês/semana/dia e exibiu 20/5/1 agendamentos; avaliações mostraram duas medições sintéticas; ranking mostrou estado vazio; conquistas listaram 16 badges.
- A FAQ da assinatura estava reduzida a uma faixa vazia porque o conteúdo com `flex: 1` não tinha altura mínima. Corrigi o dimensionamento no modal compartilhado, dei altura própria à FAQ/histórico e removi a cor de depuração do puxador. No aparelho, o painel exibe as perguntas e expande a resposta. Em 360 dp, os limites horizontais dos elementos ficaram dentro da largura disponível.
- A modal de alteração de senha se estendia sobre o gesto do sistema. O modal compartilhado agora aplica o inset inferior; o botão principal ficou acima da barra de gesto. Abas e telas stack já usavam seus insets e foram confirmadas na mesma sessão.
- A tela Tarefas foi conferida em 360 dp e o painel em viewport portrait simulado de 800 dp; a árvore nativa não apresentou limites além da largura configurada. O segundo viewport foi simulado no celular, portanto não valida hardware, densidade ou comportamento de um tablet real.
- Após as alterações, `npx tsc --noEmit --pretty false` e `npm run config:check` em `mobile/` passaram. Não foi executado build nativo, conforme a instrução de executar builds apenas ao chegar a 100%.

### Bloqueio atual da assinatura local

- O Android usa `EXPO_PUBLIC_API_URL=http://192.168.50.140:3003/api`. A porta 3003 está atendida por `next start -p 3003`, não por `next dev`; `GET /api/mobile/subscription` e `GET /api/stripe/invoices` retornam 404 no build que está rodando. O app mostra “Preço indisponível” e erro no histórico por causa dessa resposta antiga.
- Uma consulta somente leitura à Stripe com a configuração atual confirmou que o preço está ativo por R$ 35,90/mês. A conta sintética consultada não tem `stripeCustomerId`; a rota atual de faturas responde `[]` nesse caso. Não abri checkout e não criei cobrança.
- Para validar as rotas novas no aparelho será necessário atualizar o servidor local no fechamento do plano. Não rodei `next build` nem substituí o processo `next start` nesta fase.
- A tela mobile agora troca “Assinar agora” por “Tentar novamente” quando o checkout não está habilitado e explica a indisponibilidade. O typecheck passou; a captura visual desse estado ainda depende de recarregar o bundle com o ADB estável.

### Pendências para 100%

ADB voltou, porém o incremento M4–M7 permanece aberto: falta percorrer o papel CLIENT e tablet; validar iOS e builds assinados (EAS continua sem login e este Windows não tem Xcode); executar push Firebase e upload/checkout no ambiente de teste; validar a API da assinatura depois de atualizar o build local; resolver ou aceitar formalmente os três advisories altos; e obter um run verde do workflow no GitHub. A auditoria mobile continua em 75% até esses critérios serem comprovados.

