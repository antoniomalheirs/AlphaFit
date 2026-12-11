# Performance e testes de carga

**Revisado em:** 09/12/2026
**Medição mais recente preservada:** histórico de desenvolvimento em dezembro de 2024. Não foi executada medição nova nesta revisão documental.

## Como interpretar as evidências

Os números abaixo são um registro histórico em `localhost:3000`, com k6 v0.48.0. Não descrevem o checkout ou ambiente atual, não são SLO, capacidade de produção nem critério de liberação. O relatório original não preservou commit, hardware, configuração do banco, massa de dados ou aquecimento que permitam reproduzi-los.

| Cenário histórico | VUs | Duração | Requisições | Erros relatados | P95 relatado | Vazão relatada |
|---|---:|---:|---:|---:|---:|---:|
| stress | 200 | 33 min | 1.104.871 | 0% | 246 ms | 558 req/s |
| authenticated-routes | 50 | 2 min 30 s | 27.492 | 0% 5xx; cerca de 39% 4xx esperadas | 251 ms | 183 req/s |
| public-routes | 10 | 14 s | 681 | 0% | abaixo de 2 s | 49 req/s |

Uma revisão de 2024 não prova que o código atual aguente a mesma carga. Os cenários e seus limites foram alterados; não compare execuções diferentes como série contínua.

## Scripts versionados

Os cenários existentes em `tests/performance/k6/` são `public-routes.js`, `authenticated-routes.js`, `stress.js` e `spike.js`. Verifique o conteúdo antes de executar porque rotas e dados de exemplo podem mudar junto com a aplicação.

| Script | Escopo e perfil no código atual | Atenção |
|---|---|---|
| `public-routes.js` | GET de páginas/APIs públicas; rampa de até 50 VUs; thresholds de p95 de página 2 s, API 1 s e erro de servidor abaixo de 1%. | Leitura, porém pode gerar volume de logs e telemetria. |
| `authenticated-routes.js` | Simula papel PROVIDER/ADMIN com `X-Perf-Test-Key`; até 50 VUs; inclui GET, POST, PUT e DELETE; aceita respostas de validação/conflito/limite como autenticação bem-sucedida para classificar a rota. | Pode tentar mutações. Usa dados IDs fixos no código; revise endpoints e use banco descartável. Não simula CLIENT. |
| `stress.js` | GET de páginas e APIs em estágios de até 200 VUs, duração aproximada de 33 min. | Pode impor carga relevante em banco/serviços mesmo sem mutações. |
| `spike.js` | Rajadas de GET e POST, chegando a 300 VUs. | Contém POST de clientes, treinos, exercícios, tarefas e feedback; execute somente em ambiente isolado depois de revisar o script. |

Todos os scripts aceitam `BASE_URL` e atualmente usam `http://localhost:3000` como padrão. Este repositório inicia desenvolvimento em `:3003`; informe a URL explicitamente para evitar atingir o servidor errado. Os resumos JSON são escritos em `tests/performance/results/` por `handleSummary`.

## Cache, estado inicial e limites da medição

Antes de comparar duas execuções, registre o estado dos caches que podem afetar cada cenário: Redis disponível/indisponível, cache de templates aquecido ou frio, Prisma Accelerate ativo ou não, cache de dados do Next, processo recém-iniciado ou já aquecido e, para medições no navegador, service worker/cache do browser. Não limpe o IndexedDB de uma conta que tenha mutações offline pendentes para tentar padronizar uma medição.

k6 chama HTTP diretamente e não representa a navegação com CacheStorage, IndexedDB ou service worker de um navegador. Os scripts atuais não publicam automaticamente uma métrica de hit/miss para cada camada; ausência de erros e latência baixa não comprovam que uma chamada veio do cache. Para comparar cold/warm, use ambiente e dados equivalentes e registre como o estado foi preparado. Uma reinicialização do processo também zera métricas locais e caches em memória.

Logs no terminal e telemetria podem adicionar custo à execução, sobretudo sob carga. Mantenha configuração de log e amostragem do Sentry idênticas entre medições comparáveis e nunca inclua secrets ou PII no resultado. Os limites e a política dos snapshots estão em [`tests/performance/results/README.md`](../tests/performance/results/README.md): os quatro scripts atuais escrevem nomes fixos e podem sobrescrever os JSONs versionados correspondentes.

## Preparar uma execução segura

1. Use instância local/descartável do banco, dados sintéticos e um servidor de desenvolvimento separado. Não execute `spike.js` ou `authenticated-routes.js` em produção.
2. Confira se `BASE_URL` aponta para o destino intencional e leia o cenário para identificar mutações e IDs fixos.
3. Para rotas autenticadas, habilite o bypass somente no processo local do Next que será medido: `NODE_ENV` diferente de produção, `PERF_TEST_ENABLED=true` e `PERF_TEST_KEY` aleatória. Reinicie o servidor depois de mudar o ambiente.
4. Passe a mesma chave somente à execução local do k6. Não registre a chave em arquivo de resultados, shell compartilhado, commit ou log. O bypass não deve ser ativado em produção.
5. Após a execução, confira os arquivos de resumo, estado do banco, logs e processos. Apague dados sintéticos se o cenário os tiver criado.

Exemplo no PowerShell para leitura pública:

```powershell
k6 run -e BASE_URL=http://localhost:3003 tests/performance/k6/public-routes.js
```

Exemplo de encaminhamento da chave no processo do k6 (configure `PERF_TEST_ENABLED` e a mesma chave também no processo Next antes de iniciá-lo):

```powershell
$env:PERF_TEST_KEY = '<chave-local-temporaria>'
k6 run -e BASE_URL=http://localhost:3003 -e PERF_TEST_KEY=$env:PERF_TEST_KEY tests/performance/k6/authenticated-routes.js
```

Esse snippet não configura o processo Next por você. Ao encerrar, remova a variável da sessão do PowerShell (`Remove-Item Env:PERF_TEST_KEY`). Não use um segredo real.

Instalação de k6 depende do ambiente. No Windows, se `winget` estiver disponível:

```powershell
winget install k6
```

## Limites e interpretação de resultados

Cada relatório atual deve registrar data, commit, ambiente/URL, recursos do servidor e banco, versão k6, script e parâmetros, massa de dados, aquecimento, VUs/estágios, total de requisições, taxa e classe dos erros, latência p50/p95/p99, vazão e thresholds do script. Guarde o resumo original junto ao relatório e remova segredos/PII.

Um threshold aprovado significa somente que aquela execução, com aqueles dados e ambiente, atingiu os limites declarados no script. Não representa automaticamente disponibilidade, experiência percebida, capacidade de produção ou SLO acordado. Use SLO apenas após definir conjuntamente percentis, janela, taxa de erro e ambiente representativos.

`npm run analyze` examina composição do bundle; não mede latência do servidor. Avalie separadamente performance de tela percebida, endpoints/API, consultas e pool do banco, uso de memória/CPU, sincronização offline e tamanho do cliente.

## Recomendações para investigação

1. Reproduza o perfil real com ambiente e dados nomeados antes de propor otimização.
2. Correlacione traces e métricas com consultas; avalie índices com plano de execução e custo de escrita.
3. Meça pool/conexões e cache com hipótese explícita, incluindo comportamento sem Redis.
4. Compare antes/depois em execuções equivalentes e guarde resultados brutos.
5. Registre limitações e não generalize uma simulação local para produção ou para todos os dispositivos.

Para comandos gerais, leia [DOCUMENTATION.MD](DOCUMENTATION.MD). Para evidências de auditoria e itens condicionais, consulte [AUDITORIA_GERAL.md](AUDITORIA_GERAL.md).

## Plano de baseline de performance mobile

Não há baseline de Android/iOS registrado neste documento. A fase de performance mobile deve começar após gerar builds nativos de referência; métricas do Expo Web ou Playwright não substituem medições no aplicativo instalado.

Em aparelhos e dados sintéticos nomeados, registrar:

- inicialização fria e retomada quente, até primeira tela utilizável;
- tempo de carregamento por tela e latência p50/p95 das APIs relevantes;
- quantidade de requests, bytes transferidos e consultas disparadas na sincronização;
- memória máxima durante listas, upload Base64 e navegação; tamanho de imagem e bundle;
- travamentos, frames lentos/jank, erros JS/nativos e falhas de rede por estado;
- tempo de recuperação online e volume de dados reconsultados após modo offline;
- versões do aparelho, Android/iOS, build, runtime Expo, rede, ambiente de API e massa de dados.

Usar perfiladores nativos/Expo apropriados para separar JavaScript, UI thread, rede e memória. Definir limites depois de recolher baseline em aparelhos de baixo e médio desempenho; não inventar SLO nem generalizar do emulador para produção. Registrar comparação antes/depois com parâmetros equivalentes, sem PII, tokens ou payloads de saúde. O plano completo de implementação está em [UX_UI_REDESIGN_PLAN.md](UX_UI_REDESIGN_PLAN.md#plano-de-evolução-do-cliente-mobile), e os riscos atuais em [AUDITORIA_GERAL.md](AUDITORIA_GERAL.md#auditoria-mobile--09122026).
