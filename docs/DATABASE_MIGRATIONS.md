# Banco de dados, schema e migrations

**Revisado em:** 09/12/2026
**Fontes executáveis:** `prisma/schema.prisma`, `prisma.config.ts`, `prisma/migrations/*/migration.sql` e scripts do `package.json`.

O banco principal é PostgreSQL e o acesso da aplicação usa Prisma. O schema, migrations e configuração podem evoluir; confirme o checkout e o destino antes de executar qualquer comando que altere dados.

## Princípios e URLs

- `DIRECT_URL` é a URL recomendada para migrations e para acesso PostgreSQL direto. Prisma Accelerate (`prisma://`/`prisma+postgres://`) não substitui uma conexão direta para `migrate`.
- `prisma.config.ts` carrega `.env` em uso normal e `.env.test` quando `NODE_ENV=test`. Ele usa `DIRECT_URL`, recorrendo a `DATABASE_URL` apenas se aquela estiver ausente.
- `DATABASE_URL` serve à conexão da aplicação/Prisma, de acordo com a configuração do runtime. Mantenha os dois valores apontados para o mesmo ambiente quando a aplicação e migrations compartilharem a base.
- `SHADOW_DATABASE_URL` é opcional para `migrate dev`; quando usado, deve apontar para banco descartável separado, nunca para o banco de produção.
- `DATABASE_SSL_CA` é opcional quando o provedor exige uma CA privada.
- Use nomes e credenciais diferentes para desenvolvimento, E2E, staging e produção. Confira o host, database e usuário das URLs sem imprimir senha.

No Docker Compose local, PostgreSQL fica publicado no host em `127.0.0.1:5433` e o container escuta em `5432`. Redis publica em `127.0.0.1:6379`. O Compose exige `POSTGRES_PASSWORD`; ajuste a URL local para a porta externa 5433.

## Mapa das entidades

O `schema.prisma` deste checkout declara as entidades abaixo. A tabela explica o agrupamento funcional; nomes de campos, constraints, relações e índices devem ser lidos diretamente no schema e no SQL das migrations.

| Grupo | Models |
|---|---|
| Identidade, login e sessão | `User`, `Account`, `Session`, `UserSession`, `VerificationToken`, `PasswordResetToken` |
| Treino e acompanhamento | `Client`, `ClientTask`, `ClientTaskExercise`, `TrainingSession`, `ExerciseTemplate`, `ClientAssessment` |
| Comunicação e organização | `FeedbackThread`, `FeedbackMessage`, `Todo` |
| Auditoria e execução assíncrona | `AuditLog`, `BackgroundJob` |
| Assinatura e idempotência | `StripeWebhookEvent` |
| Recompensas | `SessionGamificationReward`, `Badge` |
| Dispositivos | `PushSubscription` |

Enums de domínio incluem `Role`, `TrainingType`, `MuscleGroup`, `ExerciseType`, `BadgeType` e `SessionStatus`. O modelo pode mudar; não use esta lista resumida para montar migrations ou queries.

## Preparar banco vazio

1. Confirme que `DIRECT_URL` aponta para um banco realmente vazio e que não há dados a preservar.
2. Se for usar `migrate dev`, crie também um banco sombra descartável e configure `SHADOW_DATABASE_URL`.
3. Aplique todas as migrations versionadas e gere o client:

   ```powershell
   npm run db:migrate:deploy
   npx prisma generate
   npm run db:migrate:status
   ```

`0_init` é o baseline inicial; para obter o schema atual, `migrate deploy` também deve aplicar todas as migrations incrementais posteriores. `npm run build` gera o client, mas não executa migrations.

## Adotar um banco existente

**Não execute `migrate deploy` em uma base existente sem reconciliar primeiro o histórico.** A migration `0_init` cria o schema inicial; executá-la sobre tabelas já existentes falhará ou causará divergência.

1. Faça backup do ambiente correto e confirme que consegue restaurá-lo.
2. Compare o schema real com o resultado esperado do baseline. Não decida só pelo nome da base ou pelo fato de a aplicação estar funcionando.
3. Se o banco corresponder exatamente a `0_init`, marque apenas o baseline como aplicado usando a URL do ambiente explicitamente conferida:

   ```powershell
   npx prisma migrate resolve --applied 0_init
   ```

4. Aplique as migrations incrementais com `npm run db:migrate:deploy` e confira `npm run db:migrate:status` e o diff de schema.
5. Se houver divergência, pare e reconcilie schema/histórico por plano de migração revisado. Não force baseline para “silenciar” o Prisma.

`migrate resolve` altera o histórico do banco. Não use o exemplo acima automaticamente em desenvolvimento, E2E ou produção; confira `DIRECT_URL`/`DATABASE_URL` antes. A auditoria registra um baseline aplicado apenas no banco local de teste `alphafit_test` em 05/12/2026; esse fato não prova o estado de outros ambientes.

## Criar e revisar uma migration

1. Altere `prisma/schema.prisma`.
2. Em desenvolvimento, gere e aplique uma migration nomeada:

   ```powershell
   npm run db:migrate:dev -- --name descricao_curta
   ```

3. Revise o SQL gerado em `prisma/migrations/<timestamp>_descricao_curta/migration.sql` quanto a perda de dados, locks, tempo de execução, índices e compatibilidade com a versão atual da aplicação.
4. Inclua schema e SQL versionados no mesmo change set. Não edite migrations que já possam ter sido aplicadas em algum ambiente; crie uma migration nova.
5. Para mudanças incompatíveis, use rollout em etapas: adicionar estrutura compatível, migrar dados, publicar código que a utiliza e só depois remover estrutura antiga.
6. No destino, tenha backup/restauração definidos e execute `npm run db:migrate:deploy` antes de liberar código que depende da nova estrutura.
7. Confirme status e comportamento das rotas afetadas depois da implantação.

Prisma não produz rollback automático para migrations já aplicadas. Se houver falha, interrompa rollout, avalie estado parcial, restaure se necessário ou corrija para frente com migration revisada. Não use `prisma db push` como processo de implantação do schema.

## Retenção e jobs

- `AuditLog` mantém registros por até 365 dias; o cron semanal os exclui em lotes de até 500, até 10 lotes por execução. O índice cronológico reduz custo de ordenação.
- `BackgroundJob` concluído é elegível para remoção após 30 dias; estado `failed` permanece por até 90 dias como dead-letter. O cron limita a operação a 500 linhas por lote, até 10 lotes por status/execução.
- Essas políticas dependem da migration de índice e de um agendador chamando as rotas cron com `CRON_SECRET`. Arquivo de cron não comprova que a agenda foi habilitada no ambiente.
- Antes de mudar prazos ou lotes, considere exigências de suporte, auditoria, retenção e custo do banco.

`AuditLog` é trilha de auditoria persistida no PostgreSQL; não é o destino do logger de aplicação. Saída de `console`/stdout, Logtail, eventos Sentry, métricas Prometheus em memória, cache Redis/Next e CacheStorage do navegador têm destinos e prazos distintos. A retenção de 365 dias descrita aqui aplica-se apenas ao modelo `AuditLog`, não automaticamente a essas outras camadas. Consulte [DOCUMENTATION.MD](DOCUMENTATION.MD#logs-métricas-e-retenção) para o inventário operacional de logs e caches. A metadata de auditoria deve ser limitada e não deve carregar senhas, tokens ou payloads sensíveis.

## Histórico versionado do repositório

Esta tabela lista SQL que existe no checkout; ela **não informa** quais ambientes aplicaram cada migration. Consulte cada ambiente com `npm run db:migrate:status`.

| Migration | Alteração |
|---|---|
| `0_init` | Baseline inicial: objetos existentes no schema naquele momento. |
| `20261204000000_todo_user_created_index` | Índice composto `Todo(userId, createdAt, id)` para listagem estável por usuário. |
| `20261204010000_stripe_webhook_event_ledger` | Ledger `StripeWebhookEvent` com unicidade do evento Stripe e índice de acompanhamento de processamento. |
| `20261204020000_session_gamification_outbox` | Outbox `SessionGamificationReward`, com relações e índices de processamento/ordenação. |
| `20261204030000_audit_log_retention_index` | Índice cronológico `AuditLog(createdAt, id)` para expurgo em lotes. |
| `20261204040000_background_job_retention_index` | Índice `BackgroundJob(status, updatedAt, id)` para retenção por estado e data. |
| `20261205000000_drop_redundant_todo_user_index` | Remove índice simples de `Todo(userId)`, coberto pelo prefixo do índice composto. |
| `20261208000000_drop_redundant_indexes` | Remove índices cobertos por unicidade/índices compostos em `UserSession`, `TrainingSession` e `Badge`. |

## Verificação de ambiente e evidências

Antes de uma mudança, registre o ambiente, a migration e a URL selecionada (sem senha). Depois, guarde a saída de `migrate status`, o resultado do diff de schema e evidência do backup/restore quando aplicável. A confirmação de um banco local não pode ser extrapolada a staging, produção ou outro banco Docker.

Na auditoria de 05/12/2026, `alphafit_test` correspondia ao baseline; backup prévio foi restaurado em uma base temporária, migrations então existentes foram aplicadas e `migrate diff` não encontrou divergência nessa base. Essa verificação é histórica e antecede a migration de 08/12/2026; o estado atual precisa ser consultado novamente em cada ambiente.

Para achados de segurança e pontos ainda condicionais, consulte [AUDITORIA_GERAL.md](AUDITORIA_GERAL.md). Para setup e comandos, consulte [DOCUMENTATION.MD](DOCUMENTATION.MD).
