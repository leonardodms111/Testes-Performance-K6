# Testes de Performance – API de eCommerce (k6)

Projeto de testes de carga com [k6](https://grafana.com/docs/k6/) para a API [ecommerce_performance_lab_api](https://github.com/tiagotaq/ecommerce_performance_lab_api).

O teste simula a jornada de compra de um cliente:
1. cadastra um usuário novo (`POST /auth/register`);
2. faz login com ele (`POST /auth/login`);
3. lista e busca produtos (`GET /products`, `GET /search/products`);
4. adiciona um produto ao carrinho (`POST /cart/items`);
5. fecha o pedido (`POST /orders`);
6. consulta os pedidos (`GET /orders`).

## Pré-requisitos

- k6 instalado (`k6 --version`).
- Node.js 18 ou superior, para rodar a API.
- API de eCommerce rodando em `http://localhost:3000`:
  ```bash
  git clone https://github.com/tiagotaq/ecommerce_performance_lab_api.git
  cd ecommerce_performance_lab_api
  npm install
  npm start
  ```
  Os dados da API ficam em memória. Reinicie a API antes de cada execução para partir do estado inicial.

## Estrutura

```
k6-ecommerce-performance/
├── tests/
│   ├── carga-modelo-fechado.js   # cenário ramping-vus (stages) com think time
│   └── carga-modelo-aberto.js    # cenário constant-arrival-rate (throughput), sem think time
├── helpers/
│   ├── config.js                 # BASE_URL lida de variável de ambiente
│   └── requests/                 # uma função por request (módulos)
│       ├── login.js
│       ├── registrarUsuario.js
│       ├── listarProdutos.js
│       ├── buscarProdutos.js
│       ├── adicionarItemCarrinho.js
│       ├── criarPedido.js
│       └── listarPedidos.js
├── fixtures/
│   └── massa-de-dados.json       # massa de dados lida pelo SharedArray
└── README.md
```

## Como executar

Na pasta `k6-ecommerce-performance`:

```bash
k6 run -e BASE_URL=http://localhost:3000 tests/carga-modelo-fechado.js
k6 run -e BASE_URL=http://localhost:3000 tests/carga-modelo-aberto.js
```

Sem o `-e BASE_URL`, o teste usa `http://localhost:3000` como padrão.

### Web Dashboard (relatório HTML)

PowerShell:
```powershell
$env:K6_WEB_DASHBOARD="true"; $env:K6_WEB_DASHBOARD_PERIOD="2s"; $env:K6_WEB_DASHBOARD_EXPORT="relatorio-modelo-aberto.html"; k6 run tests/carga-modelo-aberto.js
```

Git Bash:
```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_PERIOD=2s K6_WEB_DASHBOARD_EXPORT=relatorio-modelo-fechado.html k6 run tests/carga-modelo-fechado.js
```

## Onde cada conceito foi aplicado

Os números de linha se referem a `tests/carga-modelo-fechado.js` (**F**) e `tests/carga-modelo-aberto.js` (**A**).

| Conceito | Onde | Explicação |
|---|---|---|
| **Rampup e Rampdown (stages)** | F, linhas 54–60 (`stages`) | Sobe de 0 a 10 VUs em 30s, mantém por 1 min, sobe para 30 VUs em 30s, mantém por 1 min e desce para 0 em 30s. |
| **Think Time (sleep)** | F, linhas 90, 99, 107, 114, 123, 130 e 138 (`sleep(1)`) | Pausa de 1 segundo depois de cada request, simulando o tempo que o usuário leva entre uma ação e outra. No modelo aberto (A) não há `sleep`, porque o think time atrapalha manter a taxa de requisições. |
| **Checks** | F, linhas 86, 94, 103, 110, 119, 126 e 134; A, linhas 84, 91, 99, 105, 113, 119 e 126 | Cada request valida o status code esperado (201 nos cadastros, 200 nas consultas). |
| **Thresholds** | F, linhas 64–67; A, linhas 61–64 | `http_req_duration: avg<400` e `http_req_failed: rate<0.01`, que é o SLO do desafio (média até 400 ms e até 1% de erros). |
| **Geração dinâmica de dados únicos** | F, linha 82; A, linha 80 | O e-mail do cadastro combina `exec.vu.idInTest` (id do VU), `exec.vu.iterationInInstance` (iteração do VU) e `Date.now()` (timestamp). A combinação nunca se repete, nem na mesma execução nem entre execuções, e evita o erro 409 "E-mail já cadastrado". |
| **Reaproveitamento de dados de outra request** | F, linhas 98, 118 e 125; F, linhas 74 e 133 | O token extraído da resposta do login (`resLogin.json('token')`) é enviado no header `Authorization: Bearer` das requests de carrinho e pedido. O token gerado no `setup` (linha 74) é reaproveitado no `GET /orders` (linha 133). |
| **Variáveis de ambiente** | `helpers/config.js`, linha 2 | `__ENV.BASE_URL` define a URL da API, passada na execução com `-e BASE_URL=...`. Se não for passada, usa `http://localhost:3000`. |
| **Massa de dados externa com SharedArray (Data Driven Test)** | F e A, linhas 15–17; uso em F, linhas 79 e 85 | `new SharedArray('massa', ...)` lê `fixtures/massa-de-dados.json` (50 nomes). A cada iteração, um nome é sorteado por posição aleatória e usado no cadastro do usuário. |
| **Função setup** | F, linhas 72–75; A, linhas 69–72 | `export function setup()` faz o login do admin uma única vez antes da carga. O token retornado chega na função principal pelo parâmetro `data`. |
| **Métricas customizadas** | F e A, linhas 20–46; alimentação logo após cada request (exemplo: F, linha 87) | Para cada endpoint foram criadas uma `Trend` (`*_duration`, duração), um `Counter` (`*_reqs`, quantidade) e uma `Rate` (`*_failed`, taxa de falha, quando o status é menor que 200 ou maior ou igual a 400). Assim as métricas ficam separadas por endpoint no resumo. |
| **Carga com modelo fechado** | F, linhas 50–61 (executor `ramping-vus`) | A carga é definida pela quantidade de usuários virtuais, que sobe e desce conforme os `stages`. |
| **Carga com modelo aberto** | A, linhas 50–58 (executor `constant-arrival-rate`) | A carga é definida por throughput: `rate: 20` iterações por `timeUnit: '1s'`, durante 1 min. `preAllocatedVUs: 100` reserva VUs no início e `maxVUs: 200` é o limite total, se a API ficar lenta e for preciso mais VUs para manter a taxa. |
| **Modularização** | `helpers/requests/*.js` e `helpers/config.js`; imports em F e A, linhas 6–12 | Cada request fica em um módulo próprio, que exporta uma função (`export default`) e recebe por parâmetro os dados que mudam (token, nome, e-mail etc.). Os testes só importam e chamam essas funções. A URL base fica centralizada em `config.js`. |

## Endpoints acima do SLO (bônus)

SLO: latência média de até 400 ms e até 1% de erros.

No modelo aberto (`constant-arrival-rate`, 20 iterações/s, cerca de 130 req/s), 2 endpoints ficaram fora do SLO:

| Endpoint | Problema | Medido |
|---|---|---|
| `GET /products` | Latência | média 2318 ms |
| `POST /orders` | Erros | 90,17% de HTTP 503 |

Evidências completas: [Evidencias-Bonus-2-endpoints.pdf](Evidencias-Bonus-2-endpoints.pdf). Os relatórios HTML do Web Dashboard estão na pasta `resultados/`.
