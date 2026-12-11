import http from 'k6/http';
import { BASE_URL } from '../config.js';

export default function listarPedidos(token) {
  return http.get(`${BASE_URL}/orders`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}
