import http from 'k6/http';
import { BASE_URL } from '../config.js';

export default function adicionarItemCarrinho(token, productId, quantidade) {
  return http.post(
    `${BASE_URL}/cart/items`,
    JSON.stringify({ productId: productId, quantity: quantidade }),
    { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } }
  );
}
