# Resultados de performance

Os JSONs desta pasta são snapshots históricos versionados; não representam automaticamente o checkout, ambiente ou configuração atual. A interpretação da medição de 2024 e o procedimento para novas execuções estão em [docs/PERFORMANCE.md](../../../docs/PERFORMANCE.md).

## Arquivos e sobrescrita

Os quatro scripts k6 atuais escrevem nomes fixos com handleSummary:

- public-routes.js → public-routes-summary.json
- authenticated-routes.js → authenticated-routes-summary.json
- stress.js → stress-summary.json
- spike.js → spike-summary.json

Esses quatro arquivos já estão versionados e serão sobrescritos se os respectivos scripts forem executados. Confira git status antes e depois da execução; copie o resultado desejado para um nome datado fora do caminho fixo antes de iniciar se precisar preservar o snapshot existente. Os demais JSONs nesta pasta (api-load-summary.json, authenticated-flow-summary.json, authenticated-load-summary.json e maximum-load-summary.json) vêm de cenários antigos e não são saídas dos scripts atuais identificados.

Não há resultados Lighthouse atuais produzidos pelos scripts desta pasta. Não interprete um JSON histórico como benchmark do código atual sem conferir data, commit, ambiente, parâmetros, dados, aquecimento e versão do k6.