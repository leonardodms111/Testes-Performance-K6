import http from 'k6/http';
import { BASE_URL } from '../config.js';

export default function listarProdutos() {
  return http.get(`${BASE_URL}/products`);
}
