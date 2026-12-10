// Ponte para a API da loja. Protegida pelo cabeçalho x-admin-key.
// POST /api/shopee/call  {"path":"/api/v2/product/get_item_list","method":"GET","params":{...},"body":{...}}
// Leitura = method GET. Alteração = method POST (ex.: /api/v2/product/update_price).
import { checkAdmin, shopCall, sendErr } from './_lib.js';

export default async function handler(req, res) {
  try {
    checkAdmin(req);
    if (req.method !== 'POST') { res.status(405).json({ ok: false, erro: 'Use POST.' }); return; }
    const { path, method = 'GET', params = {}, body = null } = req.body || {};
    const m = String(method).toUpperCase();
    if (m !== 'GET' && m !== 'POST') throw Object.assign(new Error('method deve ser GET ou POST.'), { status: 400 });
    const r = await shopCall(String(path || ''), { method: m, params, body });
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: !r.error, resposta: r });
  } catch (e) { sendErr(res, e); }
}
