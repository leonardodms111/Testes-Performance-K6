import http from 'k6/http';
import { BASE_URL } from '../config.js';

// A API não exige body nesta rota; seguimos o mesmo formato de POST da aula
// com um objeto vazio no body.
export default function criarPedido(token) {
  return http.post(
    `${BASE_URL}/orders`,
    JSON.stringify({}),
    { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } }
  );
}
