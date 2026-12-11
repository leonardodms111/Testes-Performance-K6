import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import exec from 'k6/execution';
import { Trend, Counter, Rate } from 'k6/metrics';

import realizarLogin from '../helpers/requests/login.js';
import registrarUsuario from '../helpers/requests/registrarUsuario.js';
import listarProdutos from '../helpers/requests/listarProdutos.js';
import buscarProdutos from '../helpers/requests/buscarProdutos.js';
import adicionarItemCarrinho from '../helpers/requests/adicionarItemCarrinho.js';
import criarPedido from '../helpers/requests/criarPedido.js';
import listarPedidos from '../helpers/requests/listarPedidos.js';

// Data Driven Test: massa de dados externa lida com SharedArray
const massa = new SharedArray('massa', function () {
  return JSON.parse(open('../fixtures/massa-de-dados.json'));
});

// Métricas customizadas por endpoint (Trend, Counter e Rate)
const postRegisterDuration = new Trend('post_auth_register_duration');
const postRegisterReqs = new Counter('post_auth_register_reqs');
const postRegisterFailed = new Rate('post_auth_register_failed');

const postLoginDuration = new Trend('post_auth_login_duration');
const postLoginReqs = new Counter('post_auth_login_reqs');
const postLoginFailed = new Rate('post_auth_login_failed');

const getProductsDuration = new Trend('get_products_duration');
const getProductsReqs = new Counter('get_products_reqs');
const getProductsFailed = new Rate('get_products_failed');

const getSearchDuration = new Trend('get_search_products_duration');
const getSearchReqs = new Counter('get_search_products_reqs');
const getSearchFailed = new Rate('get_search_products_failed');

const postCartDuration = new Trend('post_cart_items_duration');
const postCartReqs = new Counter('post_cart_items_reqs');
const postCartFailed = new Rate('post_cart_items_failed');

const postOrdersDuration = new Trend('post_orders_duration');
const postOrdersReqs = new Counter('post_orders_reqs');
const postOrdersFailed = new Rate('post_orders_failed');

const getOrdersDuration = new Trend('get_orders_duration');
const getOrdersReqs = new Counter('get_orders_reqs');
const getOrdersFailed = new Rate('get_orders_failed');

export const options = {
  scenarios: {
    // Modelo fechado: carga baseada em quantidade de usuários virtuais
    modelo_fechado: {
      executor: 'ramping-vus',
      // Ramp up e ramp down
      stages: [
        { duration: '30s', target: 10 },
        { duration: '1m', target: 10 },
        { duration: '30s', target: 30 },
        { duration: '1m', target: 30 },
        { duration: '30s', target: 0 },
      ],
    },
  },
  // SLO do desafio: média até 400 ms e até 1% de erros
  thresholds: {
    http_req_duration: ['avg<400'],
    http_req_failed: ['rate<0.01'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

// setup: executado uma única vez antes do teste; o retorno chega no parâmetro "data"
export function setup() {
  const resLogin = realizarLogin('admin@ecommerce.local', '123456');
  return resLogin.json('token');
}

export default function (data) {
  // Posição aleatória da massa de dados
  const pessoa = massa[Math.floor(Math.random() * massa.length)];

  // Dado único: id do VU + iteração do VU + timestamp
  const email = `user_${exec.vu.idInTest}_${exec.vu.iterationInInstance}_${Date.now()}@teste.com`;

  // 1) Cadastro de usuário
  const resRegister = registrarUsuario(pessoa.nome, email, '123456');
  check(resRegister, { 'POST /auth/register - status 201': (r) => r.status === 201 });
  postRegisterDuration.add(resRegister.timings.duration);
  postRegisterReqs.add(1);
  postRegisterFailed.add(resRegister.status < 200 || resRegister.status >= 400);
  sleep(1);

  // 2) Login com o usuário criado; o token é reaproveitado nas próximas requests
  const resLogin = realizarLogin(email, '123456');
  check(resLogin, { 'POST /auth/login - status 200': (r) => r.status === 200 });
  postLoginDuration.add(resLogin.timings.duration);
  postLoginReqs.add(1);
  postLoginFailed.add(resLogin.status < 200 || resLogin.status >= 400);
  const token = resLogin.json('token');
  sleep(1);

  // 3) Catálogo
  const resProducts = listarProdutos();
  check(resProducts, { 'GET /products - status 200': (r) => r.status === 200 });
  getProductsDuration.add(resProducts.timings.duration);
  getProductsReqs.add(1);
  getProductsFailed.add(resProducts.status < 200 || resProducts.status >= 400);
  sleep(1);

  const resSearch = buscarProdutos();
  check(resSearch, { 'GET /search/products - status 200': (r) => r.status === 200 });
  getSearchDuration.add(resSearch.timings.duration);
  getSearchReqs.add(1);
  getSearchFailed.add(resSearch.status < 200 || resSearch.status >= 400);
  sleep(1);

  // 4) Carrinho e pedido com o token do usuário logado
  const productId = Math.floor(Math.random() * 5000) + 1;
  const resCart = adicionarItemCarrinho(token, productId, 1);
  check(resCart, { 'POST /cart/items - status 201': (r) => r.status === 201 });
  postCartDuration.add(resCart.timings.duration);
  postCartReqs.add(1);
  postCartFailed.add(resCart.status < 200 || resCart.status >= 400);
  sleep(1);

  const resOrder = criarPedido(token);
  check(resOrder, { 'POST /orders - status 201': (r) => r.status === 201 });
  postOrdersDuration.add(resOrder.timings.duration);
  postOrdersReqs.add(1);
  postOrdersFailed.add(resOrder.status < 200 || resOrder.status >= 400);
  sleep(1);

  // 5) Consulta de pedidos com o token vindo do setup
  const resOrders = listarPedidos(data);
  check(resOrders, { 'GET /orders - status 200': (r) => r.status === 200 });
  getOrdersDuration.add(resOrders.timings.duration);
  getOrdersReqs.add(1);
  getOrdersFailed.add(resOrders.status < 200 || resOrders.status >= 400);
  sleep(1);
}
