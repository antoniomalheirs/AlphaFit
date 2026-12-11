# Documentação técnica do AlphaFit

**Revisado em:** 09/12/2026
**Fonte:** arquivos do checkout, em especial `package.json`, `mobile/package.json`, `.env.example`, `docker-compose.yml`, `prisma.config.ts`, `vercel.json` e os módulos citados abaixo.

Este guia descreve a estrutura atual e como preparar o ambiente. Ele não declara que uma integração externa, deploy ou teste está funcionando só porque existe código para ela. Para resultados de auditoria, consulte o registro datado em [AUDITORIA_GERAL.md](AUDITORIA_GERAL.md).

## Índice canônico de documentação

O diretório `docs/` mantém cinco documentos de referência:

- [UX/UI e evolução responsiva](UX_UI_REDESIGN_PLAN.md): sistema visual, fases, evidências sintéticas, estado das solicitações posteriores e pendências de validação.
- [Performance](PERFORMANCE.md): cenários k6, limites, segurança e como publicar medições reproduzíveis.
- [Documentação técnica](DOCUMENTATION.MD): produto, arquitetura, setup, configurações e operação.
- [Auditorias](AUDITORIA_GERAL.md): histórico cronológico, achados, correções e limites de cada revisão.
- [Banco e migrations](DATABASE_MIGRATIONS.md): schema, índices, migrações seguras e estado por ambiente.

`prisma/schema.prisma` e o SQL em `prisma/migrations/` são a fonte executável do banco. O código-fonte é a fonte de verdade para as integrações e comportamentos; estes documentos descrevem como encontrá-los e operá-los.

## Produto e áreas

O AlphaFit atende treinadores, alunos e administradores. A aplicação web oferece gestão de alunos, treinos, exercícios, avaliações, calendário, feedback, análise de progresso, gamificação, conta, assinatura e notificações.

As rotas Next.js estão organizadas em `src/app/`:

| Grupo | Finalidade |
|---|---|
| `(public)` | Acesso público, como login, cadastro e recuperação de senha. |
| `(app)` | Shell autenticado e páginas principais do produto. |
| `(protected)` | Rotas autenticadas adicionais, incluindo ranking/conquistas. |
| `api/` | Route handlers para autenticação, dados do produto, upload, pagamentos, push, cron e integração móvel. |

O grupo entre parênteses organiza rotas no App Router e não faz parte da URL. Controle de acesso continua sendo responsabilidade do servidor e das regras por usuário/perfil em cada operação; esconder uma tela ou link não substitui autorização.

Para inventariar APIs e seus métodos no checkout atual, use `rg --files src/app/api -g route.ts` e leia cada `route.ts`. O contrato de cada endpoint inclui método exportado, validação, autorização, payload e status; não há uma especificação OpenAPI versionada neste momento. Não assuma que todas as rotas exigem a mesma sessão ou papel.

O cliente Android/iOS está em `mobile/` e é uma aplicação Expo/React Native separada da interface web. A existência de dependências Capacitor no projeto web não significa que `mobile/` compartilhe o mesmo build, configuração ou fluxo de publicação.

## Stack declarada

As versões são as faixas/versões declaradas nos manifests, não uma promessa de versão instalada ou deployado. Atualize esta tabela ao alterar os manifests.

| Área | Dependência/tecnologia declarada |
|---|---|
| Runtime web | Node.js `>=22`, npm, Next.js `^16.1.1`, App Router, React `19.2.1`, TypeScript `^5` |
| Estilos | Tailwind CSS `^4` |
| Dados | PostgreSQL, Prisma `^7.10.1`, `pg`, adapter PostgreSQL e extensão Accelerate |
| Sessão e autenticação | NextAuth.js `^4.24.13`, adapter Prisma, bcrypt e TOTP (`otpauth`) |
| Validação e cliente assíncrono | Zod `^4.1.12`, SWR, Dexie/IndexedDB |
| Cache/limites compartilhados | Redis via ioredis; Upstash REST como alternativa |
| Cobrança e mídia | Stripe `^20`, UploadThing `^7` |
| Notificações | Web Push, Expo Push e FCM Admin; cada canal tem token/configuração próprios |
| Observabilidade | Sentry `11.24.0`, Logtail e Vercel Analytics/Speed Insights |
| Testes | Vitest `^4`, Testing Library, Playwright `^1.57`, k6 por scripts externos |
| Aplicativo nativo | Expo `~54.0.30`, React Native `0.81.5`, Capacitor `^7` no workspace web |

## Estrutura do código

- `src/app/`: páginas, layouts, metadados, middleware/proxy e APIs.
- `src/features/`: regras e componentes organizados por domínio (alunos, tarefas, avaliações, exercícios, assinatura, analytics e outros).
- `src/components/`: shell, navegação, componentes visuais e estados compartilhados.
- `src/lib/`: autenticação/autorização, Prisma, Redis, e-mail, Stripe, push, logs, segurança, offline e utilitários.
- `prisma/`: schema, migrations versionadas e seed de teste.
- `mobile/`: cliente Expo, navegação nativa e integração com a API.
- `tests/unit/`, `tests/integration/`, `tests/security/`, `tests/e2e/`, `tests/performance/k6/`: verificações por camada.
- `worker/` e `public/`: código/artefatos do service worker web; alguns arquivos em `public/` são gerados pelo build PWA.
- `scripts/`: utilitários de desenvolvimento, manutenção e build.
- `docs/`: documentação canônica listada acima.

## Ambiente local

### Pré-requisitos

- Node.js 22 ou superior e npm.
- Docker Desktop para PostgreSQL e Redis locais (ou serviços equivalentes).
- `.env` local com variáveis próprias para desenvolvimento. Nunca copie credenciais reais para documentação, fixtures ou commits.
- Para fluxos específicos, contas/credenciais de teste isoladas nos provedores de e-mail, Stripe, UploadThing, Sentry ou Firebase.

### Inicialização web e infraestrutura local

1. Copie `.env.example` para `.env` e preencha os valores locais. O Compose exige `POSTGRES_PASSWORD`; defina-a localmente sem adicioná-la ao Git.
2. Confirme que `DATABASE_URL` e `DIRECT_URL` apontam para a instância correta. O Compose publica PostgreSQL em `127.0.0.1:5433` e Redis em `127.0.0.1:6379`; portanto a porta PostgreSQL do host é `5433`, embora o exemplo genérico de URL use `5432`.
3. Suba os serviços:

   ```powershell
   docker compose up -d db redis
   ```

4. Instale dependências e prepare o client Prisma:

   ```powershell
   npm ci
   npx prisma generate
   ```

   `postinstall` também gera o Prisma Client.

5. Aplique migrations ao banco local escolhido e inicie o servidor:

   ```powershell
   npm run db:migrate:deploy
   npm run dev
   ```

6. A interface web de desenvolvimento fica em `http://localhost:3003`. O servidor de desenvolvimento escuta em `0.0.0.0`; acesso por outra máquina depende do IP atual do computador e das regras locais de firewall.

Use `SHADOW_DATABASE_URL` somente para `migrate dev`, apontando para um banco descartável separado. Leia [DATABASE_MIGRATIONS.md](DATABASE_MIGRATIONS.md) antes de criar ou alterar schema. Não rode seed, reset ou migrations contra um banco compartilhado sem conferir as URLs.

### Portas e endpoints locais

| Serviço | Endereço no host | Observação |
|---|---|---|
| Web em desenvolvimento | `http://localhost:3003` | Next.js `dev`; escuta em todas as interfaces do host. |
| Web para E2E | `http://localhost:3004` | `start:e2e`; o Playwright cria build e servidor. |
| PostgreSQL Docker | `127.0.0.1:5433` | Container escuta internamente em 5432. |
| Redis Docker | `127.0.0.1:6379` | `REDIS_URL` local tem precedência sobre Upstash. |
| Stripe CLI (opcional) | depende da CLI local | Encaminhar eventos de teste para `/api/webhooks/stripe`; requer o segredo de assinatura emitido pela CLI na configuração local. |

O endereço LAN muda conforme a rede e não deve ser fixado em documentação como endereço universal. Uma falha de sincronização offline foi relatada em `192.168.50.140:3003`, enquanto o acesso desktop funcionava; o mecanismo e a causa não foram confirmados. Distinguir cache/service worker de sincronização de dados IndexedDB ao diagnosticar esse caso.

### Comandos do projeto web

| Comando | O que faz | Observações |
|---|---|---|
| `npm run dev` | Inicia Next.js em `:3003`, com webpack. | Desenvolvimento. |
| `npm run build` | Gera Prisma Client, compila Next.js em modo webpack e remove source maps públicos. | Não aplica migrations. |
| `npm start` | Serve o build em `:3003`. | Requer build existente. |
| `npm run analyze` | Executa build com análise de bundle. | Não é medição de latência. |
| `npm run lint` | Executa ESLint. | Resultado deve ser informado por execução e revisão. |
| `npm run test:run` | Executa o wrapper versionado para Vitest. | A configuração carrega `.env.test`; use dados isolados. |
| `npm run test:cov` | Executa Vitest com cobertura. | Não implica meta de cobertura aprovada. |
| `npm run e2e` | Executa Playwright. | `playwright.config.ts` cria build e servidor E2E em `:3004`; requer `.env.test` e banco de teste isolado. |
| `npm run e2e:ui` | Abre a UI do Playwright. | Usa a mesma configuração/ambiente E2E. |
| `npm run test:e2e` | Executa Playwright com um worker. | Adequado a fluxos sequenciais de autenticação. |
| `npm run db:migrate:dev -- --name nome` | Cria/aplica migration em desenvolvimento. | Requer banco sombra descartável quando necessário. |
| `npm run db:migrate:deploy` | Aplica migrations pendentes. | Confirme `DIRECT_URL` e destino. |
| `npm run db:migrate:status` | Mostra estado das migrations. | Verifique por ambiente. |
| `npm run db:seed:test` | Executa seed em modo de teste. | Não use contra base com dados reais. |
| `npm run db:encrypt-totp-secrets` | Executa conversão de segredos TOTP antigos. | Procedimento operacional sensível; leia auditoria e faça backup antes. |

Vitest e Playwright carregam `.env.test` via configuração. Playwright inicia um build de produção local no porto 3004 e força `FORCE_MEMORY_RATE_LIMIT=true`; isso não comprova o comportamento em deploy real. A execução de cenários k6 está separada em [PERFORMANCE.md](PERFORMANCE.md).

### Aplicativo nativo

Comandos definidos em `mobile/package.json`:

```powershell
cd mobile
npm ci
npm run start
npm run android
npm run ios
npm run web
npm run build:apk
```

Por instrução de execução do plano mobile, não rode os comandos de compilação/prebuild Android ou iOS até a conclusão dos 100%; a lista acima é referência operacional para o fechamento final.

O comando Android/iOS de desenvolvimento depende do SDK e simulador correspondentes. O perfil APK usa EAS. `mobile/app.json` referencia `google-services.json` para Android; confirme que esse arquivo está provisionado localmente para o build e não commite credenciais de Firebase nem arquivos de serviço. Rotas e sincronização mobile não são cobertas automaticamente pelo E2E web.

`mobile/package.json` não define um script de teste unitário/E2E. O E2E Playwright do diretório raiz cobre o cliente web, não substitui testes instrumentados no Android/iOS.

### Arquitetura e operação do cliente mobile

`mobile/` é um cliente Expo/React Native independente. O estado atual declara Expo 54, React Native 0.81, navegação React Navigation 7, TypeScript estrito, Axios para API, SecureStore e AsyncStorage para persistência, NetInfo para conectividade e Expo Notifications para push. As telas e componentes são nativos e não compartilham a implementação JSX/CSS do site. A paridade deve ser mantida por tokens, hierarquia, conteúdo, fluxos e comportamento; controles nativos e diferenças de plataforma podem exigir composição visual própria.

Pontos verificados no checkout em 09/12/2026:

- A origem da API agora vem de `EXPO_PUBLIC_API_URL`; `EXPO_PUBLIC_APP_URL` configura links para cadastro/assinatura. `mobile/.env.example` mostra os endereços atuais para telefone na LAN (`192.168.50.140:3003`), Android Emulator (`10.0.2.2:3003`) e iOS Simulator (`localhost:3003`). Os valores `EXPO_PUBLIC_*` são públicos e embutidos no bundle. Desenvolvimento EAS usa a origem LAN; preview/produção exigem URLs HTTPS configuradas no ambiente EAS. Não há domínio externo de produção configurado neste checkout.
- `mobile/app.json` agora habilita New Architecture e o Babel usa `react-native-worklets/plugin`, necessários para a versão Reanimated 4. `expo-dev-client` e `expo-build-properties` estão instalados; `app.config.js` libera tráfego cleartext somente no perfil de desenvolvimento Android. Preview/produção mantêm a restrição.
- `google-services.json` continua fora do Git. `app.config.js` aceita o arquivo local ignorado ou o caminho da variável de arquivo `GOOGLE_SERVICES_JSON` no ambiente de build; sem o arquivo, configuração Firebase/push Android fica indisponível, mas a geração de debug APK foi possível.
- `mobile/eas.json` contém perfis development, preview e production. Scripts de build dev Android/iOS e APK preview estão definidos. Um APK debug de baseline compilou antes da decisão atual de adiar builds; por instrução do usuário, não executar builds Android/iOS até o plano chegar a 100%. iOS, credenciais de release, publicação, canais OTA e operação de versão/runtime continuam pendentes.
- O token de sessão é guardado somente no SecureStore. Na atualização de instalações antigas, `auth_token_fallback` é migrado para SecureStore e removido; se o armazenamento seguro falhar, o app descarta o fallback e não autentica. O ID de usuário também fica no SecureStore. O logout tenta revogar no servidor a sessão identificada pelo JWT e sempre limpa credenciais/cache locais.
- `src/lib/cache.ts` armazena respostas e perfil offline cifrados com AES-CBC autenticado por HMAC, chave no SecureStore, chaves de armazenamento derivadas de usuário e recurso, validação de owner e expiração. O cache de API tem TTL de 24 horas e o perfil, 7 dias. O cliente ainda bloqueia mutações offline e não implementa fila local de escrita/reconciliação.
- Push usa Expo Push Token e `/api/push/subscribe`. A permissão nativa só é pedida quando a pessoa ativa a opção; a preferência é guardada por conta, pode ser desativada e o endpoint `/api/push/unsubscribe` aceita tokens Expo/FCM normalizados. Toques em notificações encaminham para destinos permitidos, inclusive no cold start. Entrega do provedor e navegação em build instalado ainda não foram validadas em aparelho.
- Upload de foto usa `FormData` com URI/arquivo nativo e envia para `/api/upload/image`, evitando converter o conteúdo inteiro em Base64. Depois do upload, a URL é persistida via `/api/me` e o cache de perfil cifrado é atualizado. O endpoint limita o arquivo a 4 MiB (requisição até 6 MiB). UploadThing e persistência ainda precisam de chamada funcional com credenciais de ambiente e aparelho.
- A tela de assinatura obtém plano, preço e capacidades de endpoints autenticados; checkout e portal retornam URLs do servidor, e o histórico consulta `/api/stripe/invoices`. O cliente abre apenas destinos HTTPS e atualiza o estado ao retornar. Stripe sandbox e fluxo de retorno ainda não foram executados nesta etapa.
- Chat atualiza a lista de conversas a cada 30 segundos e a conversa aberta a cada 15 segundos, pausando o polling em background e preservando dados enquanto sinaliza falha/stale. É polling HTTP, não realtime por socket.
- A sincronização inicial é limitada por função e concorrência, evita fan-out por cliente, não avança o timestamp em falha parcial/offline e sinaliza respostas stale. Mutações offline continuam bloqueadas; não existe fila local de escrita/reconciliação nesta versão.
- Foram removidos nesta etapa logs de autenticação/push que poderiam expor tokens e payloads; ainda é necessária revisão abrangente de `console.*` e logging mobile filtrado antes do release. Não registre credenciais, dados pessoais ou dados de saúde.
- A revisão estática não encontrou metadados explícitos `accessibilityLabel`, `accessibilityRole`, `accessibilityHint`, `accessibilityState` ou `testID` no código pesquisado. Isso não demonstra que todos os controles sejam inacessíveis, mas reduz a capacidade de auditoria e automação e precisa ser corrigido gradualmente.

As divergências, riscos e plano de fechamento estão no complemento **Auditoria mobile — 09/12/2026** em [AUDITORIA_GERAL.md](AUDITORIA_GERAL.md). No terceiro incremento, TypeScript mobile/web e a configuração Expo passaram. Não foram executados testes automatizados, builds, chamadas a provedores externos ou validação em aparelho. O código dos fluxos foi integrado, mas push, UploadThing, Stripe sandbox, sincronização com rede real, Android/iOS/tablet e comportamento visual precisam de evidência funcional no incremento final. Builds Android/iOS permanecem reservados para 100%, conforme instrução do usuário.

## Configuração de ambiente

`.env.example` é a lista de configuração revisada neste checkout; configure apenas o que o ambiente e a funcionalidade exigirem. Chaves privadas ficam exclusivamente no servidor. Prefixo `NEXT_PUBLIC_` significa que o valor pode ser embutido no bundle do navegador.

| Grupo | Variáveis | Uso/nota |
|---|---|---|
| Banco | `DATABASE_URL`, `DIRECT_URL`, `SHADOW_DATABASE_URL`, `DATABASE_SSL_CA` | Consultas Prisma, conexão direta para migrations/fallback, banco descartável de drift e CA opcional. Com Docker local, a porta externa é `5433`. |
| Sessão/conta | `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `TWO_FACTOR_ENCRYPTION_KEY` | Assinatura da sessão, origem pública da aplicação e chave estável para segredos TOTP cifrados. Não rotacione a chave TOTP sem plano de migração. |
| Redis/rate limit | `REDIS_URL`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `FORCE_MEMORY_RATE_LIMIT`, `RATE_LIMIT_TRUSTED_IP_HEADER` | `REDIS_URL` tem precedência. Memória é para testes/desenvolvimento isolados; em produção rotas protegidas podem falhar fechado se Redis não estiver disponível. Configure cabeçalho de IP somente se o proxy de confiança o sobrescrever. |
| E-mail | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Transporte Nodemailer usado por verificação, recuperação e outros e-mails. O provedor deve aceitar o remetente configurado. Não grave senhas SMTP em logs. |
| Stripe | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRO_PRICE_ID` | Chave privada do servidor, segredo de assinatura para cada endpoint webhook e preço Pro. Use chaves e produto de teste para desenvolvimento. |
| Web Push | `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Par VAPID para subscriptions Web Push; a chave pública é pública e a privada é segredo. As duas precisam corresponder. |
| FCM | `project_id`, `client_email`, `private_key` | Credenciais da Service Account para o envio FCM no servidor. Não são o token de dispositivo. A credencial JSON deve permanecer privada. |
| Observabilidade | `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, variáveis `*_SAMPLE_RATE`, `LOGTAIL_TOKEN`, `LOGTAIL_ENDPOINT`, `METRICS_SECRET_KEY` | DSNs e projeto de monitoramento, amostragem, transporte de logs e proteção de `/api/metrics`. A ausência dos valores pode desativar integrações; em produção, a rota de métricas responde 503 quando `METRICS_SECRET_KEY` não está configurada. Essa variável ainda não consta em `.env.example`. Não use tokens em comandos compartilhados. |
| Cron | `CRON_SECRET` | Segredo enviado pelo agendador ao chamar rotas protegidas. A configuração de schedule no código não prova que o agendador do ambiente está ativo. |
| k6 | `PERF_TEST_ENABLED`, `PERF_TEST_KEY` | Bypass de autenticação apenas fora de produção, se ambas as condições e a chave estiverem configuradas. Nunca habilitar em produção; prefira ambiente isolado. |

`POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB` são parâmetros de Compose, não estão atualmente listados em `.env.example`; o Compose exige `POSTGRES_PASSWORD`. Não copie valores de `.env` para incidentes, documentação ou logs.

**Configuração a completar:** o código usa UploadThing para upload e remoção de mídia (`src/app/api/uploadthing/`, `src/lib/uploadthingServer.ts`), mas `.env.example` não documenta a credencial exigida pelo provedor. Obtenha a configuração atual no painel UploadThing e confirme o nome da variável exigido pela versão instalada antes de provisionar outro ambiente. Não trate upload configurado no navegador como prova de que gravação e exclusão funcionam no servidor.

## Integrações e fluxos importantes

### Autenticação e autorização

NextAuth.js mantém a sessão; `src/lib/auth.ts`, `src/lib/authz.ts` e as verificações nas APIs definem autenticação, papel e escopo de dados. Papéis observados no sistema: `ADMIN`, `PROVIDER` e `CLIENT`. TOTP usa `TWO_FACTOR_ENCRYPTION_KEY` para cifrar segredos novos; a conversão de dados TOTP legados é uma operação separada. Nunca registre senhas, códigos TOTP, tokens ou credenciais de sessão.

### Dados e funcionamento offline

Prisma acessa PostgreSQL. Redis compartilha cache/limites entre processos; `REDIS_URL` local vence a configuração Upstash. A web usa IndexedDB/Dexie para dados offline e uma fila para sincronização; o runtime cache da PWA não deve ser confundido com essa fila. A remoção online e a reconciliação offline precisam ser verificadas por tipo de registro e papel. A auditoria documenta limites de volume e riscos ainda condicionais.

### E-mail

O transporte em `src/lib/email.ts` e `src/lib/mailer.ts` usa SMTP. Verifique host, porta, modo TLS, remetente autorizado e autenticação no provedor. Teste um fluxo de envio com caixa controlada e confirme a entrega, não apenas a resposta da API. O valor real de `SMTP_PASS` nunca deve ser colocado neste arquivo.

### Upload de imagens e vídeos

UploadThing alimenta foto de perfil e mídia de exercícios; `src/lib/uploadthingServer.ts` trata exclusões do provedor e `src/lib/uploadthingUrls.ts` valida/normaliza URLs conhecidas. A rota alternativa de imagem fica em `src/app/api/upload/image/`. Confirme separadamente: upload, persistência da URL no banco, leitura da imagem/vídeo, salvamento do perfil em Android e exclusão no provedor. A documentação do código não atesta esses testes ponta a ponta.

### Stripe e assinatura

O fluxo fica em `src/app/api/checkout_sessions/`, `src/app/api/portal_session/` e `src/app/api/webhooks/stripe/`. O webhook valida `Stripe-Signature`, mantém idempotência em `StripeWebhookEvent` e reconcilia a assinatura com a conta local. O handler atual processa `checkout.session.completed`, `customer.subscription.updated` e `customer.subscription.deleted`; cadastre esses três eventos em cada endpoint Stripe usado. `STRIPE_WEBHOOK_SECRET` é específico ao endpoint/ambiente, inclusive quando usar Stripe CLI local. Uma tela de sucesso não prova que o evento foi entregue; confira o histórico do Stripe e o ledger do app.

### Notificações

Há canais diferentes: Web Push com VAPID para navegador; Expo Push para tokens Expo; FCM Admin para tokens FCM nativos. O backend identifica registros por tipo/prefixo em `src/lib/pushNotifications.ts`. Credenciais de servidor não criam subscriptions ou tokens de dispositivo: cada cliente precisa registrar um token válido e autorizado. Um teste com token deliberadamente inválido verifica resposta de erro/configuração da chamada, não entrega a um aparelho. Consulte a auditoria para o resultado das verificações sintéticas recentes.

### Observabilidade e cron

Sentry e Logtail são integrações SaaS configuradas por variáveis de ambiente; não há serviço Sentry/Logtail definido no `docker-compose.yml`. Os jobs configurados em `vercel.json` são `/api/cron/cleanup` (semanal), `/api/cron/cleanup-sessions` (semanal), `/api/cron/gamification-rewards` (diário) e `/api/cron/jobs` (de hora em hora); todos dependem do agendador e de `CRON_SECRET` no ambiente. A definição no arquivo não configura um cron no Docker local.

### Logs, métricas e retenção

- `src/lib/logger.ts` é o logger estruturado central. `logInfo`, `logWarn` e `logError` escrevem JSON em stdout/stderr; `logDebug` só escreve em desenvolvimento. Isso aparece no terminal do processo local ou no coletor de logs do ambiente, não em arquivos locais criados pelo logger. O código não implementa arquivo de log, rotação ou retenção local.
- Quando `LOGTAIL_TOKEN` está configurado, o logger encaminha eventos de forma assíncrona para Logtail. A falha de envio não deve bloquear a resposta da aplicação. A ausência do token deixa somente a saída de console desse logger.
- O sanitizador do logger mascara recursivamente campos cujos nomes contêm `password`, `secret`, `token`, `authorization`, `cookie`, `apiKey`, `accessToken`, `refreshToken`, `twoFactorSecret`, `email`, `ipAddress`, `clientIp` ou `userAgent`, além de chaves `ip`; também corta profundidade acima de 10 níveis e mascara strings longas com aparência de JWT. **A proteção vale apenas para chamadas que passam por `logEvent`/wrappers.** Chamadas diretas a `console.*` em componentes, APIs ou workers não passam automaticamente pelo sanitizador e precisam ser revisadas antes de incluir dados de usuário.
- `src/lib/devLog.ts` fornece wrappers que escrevem apenas no console em desenvolvimento. `logDebug` limita a saída local ao modo development, mas, se chamado com Logtail configurado, o logger ainda encaminha o evento para esse coletor; não trate o nome `debug` como garantia de que nenhum evento sai do processo.
- `src/lib/prismaLogger.ts` contém uma ferramenta de diagnóstico de consultas restrita a desenvolvimento: mantém argumentos em um `Map` em memória e pode imprimir argumentos/contagens/duração ao encerrar o rastreamento. Não foram encontrados callsites ativos na varredura desta revisão. Se for habilitada para investigar N+1, use dados sintéticos e não capture argumentos que contenham dados pessoais.
- `src/lib/api-handler.ts` registra falhas de API e, no caminho de erro 500 não classificado, tenta `flushLogs()`. Isso não é uma garantia de entrega de todos os eventos antes de encerramento abrupto.
- Sentry é uma camada independente do logger. A configuração usa amostragem de traces configurável (padrão de 10% para traces comuns e 25% para rotas críticas de auth/checkout/billing/Stripe em produção; 0 em desenvolvimento), `debug: false` e regras de privacidade em `src/lib/sentrySampling.ts`: user info, cookies, corpos HTTP, dados de query de banco e conteúdo/variáveis GraphQL ficam desativados; headers e query params com padrões de IP/encaminhamento/usuário são negados. O replay do navegador tem amostragem configurável (padrão 5% de sessões e 50% de sessões com erro em produção), mascara texto e bloqueia mídia. Configuração no código não prova que DSN, projeto, ingestão ou retenção estejam ativos no provedor.
- `/api/metrics` expõe métricas Prometheus da instância: métricas padrão do Node, HTTP, autenticação, limites, consultas, negócios e erros. A registry é em memória e reinicia com o processo; não substitui armazenamento/monitoramento externo. Com `METRICS_SECRET_KEY`, envie a chave no header `x-metrics-key`; sem a chave, produção responde 503 e ambiente não produtivo exige sessão ADMIN. A resposta define `Cache-Control: no-cache, no-store, must-revalidate`. Não foi identificado exporter ou Prometheus no Compose.
- `AuditLog` é auditoria de ações persistida no PostgreSQL, distinta de logs técnicos, Sentry, métricas e cache. A política declarada no código é retenção de até 365 dias, executada em lotes pelo cron semanal; detalhes e dependências estão em [DATABASE_MIGRATIONS.md](DATABASE_MIGRATIONS.md). A agenda externa precisa ser configurada separadamente.

### Camadas de cache, modo offline e arquivos gerados

Não trate todos os dados temporários como “cache”: CacheStorage do service worker, cache Redis, cache do Next/Prisma, IndexedDB offline, métricas em memória, saída do terminal e artefatos de build têm ciclo de vida e finalidade diferentes.

| Camada | Uso e política observada | Limite operacional |
|---|---|---|
| Redis (`src/lib/redis.ts`) | `REDIS_URL` tem prioridade; Upstash REST é alternativa. O conteúdo de templates de exercício usa TTL de 300 s e chaves de versão de 600 s; mutações avançam a versão para evitar servir a geração anterior. | PostgreSQL continua sendo a fonte de verdade. Cache é descartado/contornado quando Redis não está disponível; Redis também mantém contadores de rate limit, que não são cache de conteúdo. |
| Next Data Cache | Resumos de avaliações (60 s), assinatura (30 s) e estatísticas de tarefas (60 s) usam `unstable_cache` com tags. | Nesta revisão estática não foram encontrados `revalidateTag`/`revalidatePath` em `src`; a expiração temporal é a invalidação observável. |
| Estratégias do Prisma Accelerate | `CACHE_STRATEGIES` declara `PUBLIC_DATA` com TTL 60 s/SWR 30 s, sessão `USER_SESSION` de 15 s e `FREQUENT_LIST` com SWR 10 s, além de `NO_CACHE`. | Só é efetivo com Prisma Accelerate. As chamadas diretas encontradas nesta revisão são templates de exercício e lista de clientes; confirme o código atual antes de generalizar para todas as queries. |
| Cache PWA/CacheStorage | `/api/*`, `/`, páginas autenticadas e páginas com token são `NetworkOnly`; a navegação autenticada usa `/offline.html` como fallback. Login/cadastro/esqueci senha usam `NetworkFirst` por até 24 h. Assets `/_next/static/*` e alguns SVG/ícones têm `CacheFirst` por 30 dias; Google Fonts por 365 dias. | A página offline é genérica; não é cache de conteúdo autenticado. A regra atual do worker apaga `image-cache` na ativação, embora o `next.config.ts` também use esse nome para assets; por isso esse cache pode ser refeito após ativação do worker. |
| IndexedDB/Dexie (`AlphaFitOfflineDB`) | Dados para uso offline e fila de mutações, separados de CacheStorage. Payloads de domínio passam pelos hooks de criptografia AES-GCM e por verificações contra persistência em texto puro; há chave local do usuário no IndexedDB. | É dado persistido necessário à experiência offline, não resíduo descartável. A disponibilidade depende do suporte do browser, `window.isSecureContext`, IndexedDB e Web Crypto. A limpeza ocorre em fluxos de logout/troca de identidade; não apagar manualmente para “limpar cache” sem entender o impacto na fila pendente. |
| Métricas e caches de processo | Prometheus Registry, singleton Redis/Prisma e alguns fallbacks em memória vivem no processo. | São reiniciados com o processo e não são armazenamento durável nem compartilhado entre réplicas, salvo quando o backend externo é Redis. |

O navegador desktop funcionar em HTTP enquanto a sincronização móvel falha em `192.168.50.140:3003` é um relato registrado, não uma causa determinada. O código exige contexto seguro para alguns recursos offline; compare `window.isSecureContext`, suporte IndexedDB/Web Crypto, registro do service worker e requisições de sync em cada aparelho. Não atribua a diferença somente ao esquema HTTP/HTTPS sem reproduzir e coletar evidência.

### Logs locais e artefatos ignorados pelo Git

`.gitignore` ignora `.next/`, `.next-before*/`, `.next-e2e/`, `.codex-*.log`, `*.tsbuildinfo`, `node_modules/`, `.vitest-temp/`, `test-results/` e alguns bundles/maps PWA gerados em `public/`. Não há regra genérica para `*.log`; não presuma que todo log local esteja ignorado. Regras de ignore não removem do índice arquivos que já eram rastreados, então bundles PWA existentes podem continuar aparecendo como modificados ou removidos no Git.

`npm run build` executa o script `scripts/strip-public-sourcemaps.mjs`, que remove arquivos `.map` sob `public/`; confirme a lista de saídas antes de limpar um ambiente. Os arquivos `.codex-*.log` encontrados nesta revisão são saídas locais da sessão/preview e não são escritos pelo logger da aplicação. Esta documentação não apagou logs, caches, resultados de carga nem bundles gerados.

No inventário de caminhos locais em 09/12/2026 havia `.next/`, `test-results/` e 17 arquivos `.codex-*.log` na raiz, todos ignorados pelas regras acima. O conteúdo desses logs não foi aberto nem copiado para a documentação; a contagem é apenas um snapshot e pode mudar entre execuções.

O build também configura `hideSourceMaps`, `deleteSourcemapsAfterUpload: true`, `productionBrowserSourceMaps: false` e `removeDebugLogging` no plugin Sentry. Isso solicita tratamento de source maps e chamadas de debug durante o build; não prova que toda chamada direta de `console.log` da aplicação tenha sido removida. Console, código cliente, service worker e workers precisam de revisão própria antes de afirmar que não há logs em produção.

## Segurança e operação

- Mantenha `.env`, `.env.test`, chaves de Service Account, `STRIPE_*`, `SMTP_PASS`, `VAPID_PRIVATE_KEY`, tokens de Redis, UploadThing, Sentry e Logtail fora do Git e de capturas públicas.
- Use banco, contas e caixas de e-mail sintéticos/descartáveis para E2E, seeds e carga. Nunca faça teste de carga ou seed com dados reais de saúde.
- Produção precisa de Redis compartilhado para limites distribuídos; não confie em memória local para múltiplas instâncias.
- Configure HTTPS, domínios/origens, CORS/CSP, proxy e secrets de acordo com o ambiente. Deploy e cron precisam de validação própria; este repositório não fornece evidência de disponibilidade de um domínio externo.
- Backups e restaurações são responsabilidade do ambiente de banco. Antes de migration destrutiva, faça backup verificável e defina recuperação; migration Prisma não equivale a backup nem rollback automático.
- Rotacionar `NEXTAUTH_SECRET`, chave TOTP, credenciais SMTP/Stripe/Firebase ou tokens de upload pode invalidar sessões, segredos cifrados ou integrações. Registre a rotação e seu plano de migração sem registrar o valor da chave.
- Para findings e o que foi efetivamente testado, use o [registro de auditoria](AUDITORIA_GERAL.md), sempre respeitando sua data/escopo.

## Referências externas

- [Next.js](https://nextjs.org/docs)
- [Prisma](https://www.prisma.io/docs)
- [Vitest](https://vitest.dev/guide)
- [Playwright](https://playwright.dev/docs)
- [Expo notifications](https://docs.expo.dev/versions/latest/sdk/notifications/)

## Estado da validação mobile — 10/12/2026

O incremento final do plano mobile está em andamento; o último marco fechado continua em **75%**. O estado, as evidências por rota e os bloqueios de release são registrados em [UX_UI_REDESIGN_PLAN.md](UX_UI_REDESIGN_PLAN.md#evidências-do-quarto-incremento--10122026) e [AUDITORIA_GERAL.md](AUDITORIA_GERAL.md#auditoria-mobile--continuação-android--10122026).

- Expo Doctor: 18/18 verificações aprovadas; `mobile` e raiz passaram em TypeScript; `mobile/app.json` é JSON estrito e `npm run config:check` passou.
- Cinco suites focadas passaram: 16 testes para parser de respostas/paginação, push, Stripe checkout e webhook.
- Em Android físico com Development Client, o login sintético e painel, alunos, tarefas, chat, exercícios, calendário, avaliações, relatórios, ranking, conquistas, perfil e assinatura foram percorridos. A resposta paginada de `/api/client-tasks` havia causado crash em `tasks.filter`; a tela agora entende `{ items, nextCursor }` e informa erros de carga sem erro de renderização.
- As listas de clientes e exercícios usam carregamento por páginas; treinos percorre o cursor da API. ADB está reautorizado e online. O papel CLIENT, tablet e iOS ainda não foram validados.
- A área segura das abas e telas stack foi confirmada; as modais agora respeitam o inset inferior. FAQ da assinatura expande respostas e passou na checagem de 360 dp sem corte horizontal.
- O servidor em `192.168.50.140:3003` está executando `next start -p 3003` de um build anterior e responde 404 para `/api/mobile/subscription` e `/api/stripe/invoices`, impedindo a confirmação integrada da assinatura no aparelho. A consulta somente leitura à Stripe confirmou o preço de teste ativo de R$ 35,90/mês; nenhum checkout foi criado.
- Quando a API não habilita checkout, a tela agora informa a indisponibilidade e oferece “Tentar novamente” em vez de mostrar “Assinar agora”. O typecheck passou; falta uma captura visual após atualização estável do bundle.
- `npm audit --omit=dev`: 25 vulnerabilidades declaradas pela árvore atual (22 moderadas, 3 altas, 0 críticas). Não usar `npm audit fix --force` sem atualizar SDK/React Native de forma coordenada.
- Não há `google-services.json` no checkout; EAS CLI não está autenticado e este ambiente Windows não tem Xcode. Logo, push Firebase, build iOS assinado e validação em tablet permanecem pendentes. O APK/debug client anterior não inclui as últimas alterações JS/config e não é artefato final.

O workflow [.github/workflows/mobile-quality.yml](../.github/workflows/mobile-quality.yml) executa em PR/push com mudanças mobile: instalação, checagem de configuração Expo, TypeScript, Expo Doctor e o teste unitário do parser de respostas paginadas. Foi configurado localmente, mas ainda requer um run do GitHub para comprovar o resultado remoto; ele não gera builds nativos.
