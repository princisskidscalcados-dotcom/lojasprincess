// Executado 1x por dia pela Vercel: renova o acesso para o refresh token (30 dias) nunca vencer.
// As chamadas normais também renovam sozinhas quando o acesso (4 h) está perto de vencer.
import { refresh, sendErr } from './_lib.js';

export default async function handler(req, res) {
  try {
    const secret = process.env.CRON_SECRET;
    if (secret && req.headers.authorization !== `Bearer ${secret}`) { res.status(401).json({ ok: false }); return; }
    const tok = await refresh(true);
    res.json({ ok: true, shop_id: tok.shop_id, renovado: new Date(tok.refreshed_at * 1000).toISOString() });
  } catch (e) { sendErr(res, e); }
}
