// Mostra se a loja está conectada (sem revelar nenhuma chave).
import { cfg, loadToken, ts, sendErr } from './_lib.js';

export default async function handler(req, res) {
  try {
    const { env, partnerId } = cfg();
    const tok = await loadToken(env);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      ambiente: env,
      partner_id: partnerId,
      conectada: !!tok,
      shop_id: tok ? tok.shop_id : null,
      acesso_expira_em_min: tok ? Math.round((tok.expire_at - ts()) / 60) : null,
      ultima_renovacao: tok ? new Date(tok.refreshed_at * 1000).toISOString() : null,
    });
  } catch (e) { sendErr(res, e); }
}
