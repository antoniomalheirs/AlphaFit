# AlphaFit

Aplicativo de gestão para personal trainers, com áreas de alunos, treinos, avaliações, calendário, feedback, relatórios e conta. Este repositório contém a aplicação web Next.js e o cliente mobile em Expo.

## Início rápido

Requisitos: Node.js 22 ou superior, npm e Docker Desktop.

~~~powershell
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d db redis
~~~

Preencha .env com os valores locais necessários e confira as URLs do banco antes de aplicar migrations. Para um banco local descartável recém-criado:

~~~powershell
npm run db:migrate:deploy
npm run dev
~~~

O servidor de desenvolvimento usa a porta 3003. Consulte [DOCUMENTATION.MD](docs/DOCUMENTATION.MD) para as variáveis, endereços locais, integrações e comandos. Para adotar um banco que já contém dados, leia primeiro [DATABASE_MIGRATIONS.md](docs/DATABASE_MIGRATIONS.md); não aplique o baseline automaticamente.

## Documentação canônica

- [Documentação do aplicativo e operação](docs/DOCUMENTATION.MD)
- [Performance e testes de carga](docs/PERFORMANCE.md)
- [Migrations e estrutura do banco](docs/DATABASE_MIGRATIONS.md)
- [Plano UX/UI](docs/UX_UI_REDESIGN_PLAN.md)
- [Auditorias e evidências](docs/AUDITORIA_GERAL.md)

Esses documentos descrevem o checkout e registram a data/limites das evidências. package.json, o schema Prisma e os arquivos de configuração continuam sendo a fonte executável para comandos e comportamento atual.

## Testes

~~~powershell
npm run test:run
npm run e2e
~~~

Os roteiros e limites de performance estão em [docs/PERFORMANCE.md](docs/PERFORMANCE.md). Os testes de navegador web não substituem validação instrumentada do cliente Android/iOS.

## Cliente mobile

O cliente em mobile/ usa Expo. Para desenvolvimento e builds, consulte a seção mobile em [DOCUMENTATION.MD](docs/DOCUMENTATION.MD).

## Segurança e dados

Não versione .env, tokens, credenciais de provedores ou dados de usuários. Use fixtures sintéticas para testes. As regras de operação, retenção e recuperação estão na documentação canônica.
