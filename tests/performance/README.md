# Testes de performance

A referência atual para cenários, pré-requisitos, execução segura, interpretação e limites das medições é [docs/PERFORMANCE.md](../../docs/PERFORMANCE.md).

Os scripts versionados em k6/ são public-routes.js, authenticated-routes.js, stress.js e spike.js. Por padrão, eles apontam para http://localhost:3000, enquanto o servidor de desenvolvimento deste projeto usa http://localhost:3003. Informe BASE_URL explicitamente:

~~~powershell
k6 run -e BASE_URL=http://localhost:3003 tests/performance/k6/public-routes.js
~~~

authenticated-routes.js e spike.js podem tentar mutações; revise-os e use somente ambiente/banco descartáveis. Antes de executar qualquer cenário, leia as precauções e configuração do bypass no documento canônico.

O package.json deste checkout não declara um script Lighthouse. Não use nomes de cenários, metas fixas ou comandos antigos sem conferir o diretório k6/, package.json e a documentação atual.
