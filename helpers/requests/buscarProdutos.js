import http from 'k6/http';
import { BASE_URL } from '../config.js';

export default function buscarProdutos() {
  return http.get(`${BASE_URL}/search/products`);
}
