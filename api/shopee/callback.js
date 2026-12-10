// A Shopee volta para cá depois que a loja autoriza o app.
// Troca o code pelo token de acesso e guarda no banco. Nada de chave aparece na tela.
import { exchangeCode } from './_lib.js';

const page = (titulo, texto, ok) => `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${titulo}</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fde8ee;color:#3b0d1f;font:17px/1.6 system-ui,sans-serif;padding:20px}
main{max-width:520px;background:#fff;border-radius:16px;padding:28px;border:1px solid #f2c2d1}h1{font-size:24px;margin:0 0 10px;color:${ok ? '#1d8f4e' : '#c0392b'}}</style></head>
<body><main><h1>${titulo}</h1><p>${texto}</p></main></body></html>`;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export default async function handler(req, res) {
  const { code, shop_id } = req.query || {};
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (!code || !shop_id) {
    res.status(400).send(page('Autorização incompleta', 'A Shopee não enviou o código ou o ID da loja. Tente autorizar de novo.', false));
    return;
  }
  try {
    const tok = await exchangeCode(String(code), String(shop_id));
    res.status(200).send(page('Loja conectada', `A loja ${esc(tok.shop_id)} foi autorizada e a integração está ativa. Pode fechar esta página.`, true));
  } catch (e) {
    res.status(500).send(page('Não deu certo', esc(e.message), false));
  }
}
