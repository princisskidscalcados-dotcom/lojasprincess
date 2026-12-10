// Gera o link de autorização da loja e redireciona para a Shopee.
// Uso: abrir https://lojasprincess.com.br/api/shopee/auth-link
import { authLink, sendErr } from './_lib.js';

export default function handler(req, res) {
  try {
    const redirect = `https://${req.headers.host}/api/shopee/callback`;
    res.writeHead(302, { Location: authLink(redirect) });
    res.end();
  } catch (e) { sendErr(res, e); }
}
