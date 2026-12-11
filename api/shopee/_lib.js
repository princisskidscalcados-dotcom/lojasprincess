// Biblioteca comum da integração Shopee (Open Platform v2) da Lojas Princess.
// Sem dependências: usa só o que já vem no Node 18+ da Vercel.
import crypto from 'node:crypto';

export const HOSTS = {
  live: 'https://partner.shopeemobile.com',
  sandbox: 'https://openplatform.sandbox.test-stable.shopee.sg',
};

export function cfg() {
  const env = (process.env.SHOPEE_ENV || 'live').toLowerCase() === 'sandbox' ? 'sandbox' : 'live';
  const partnerId = Number(process.env.SHOPEE_PARTNER_ID);
  const partnerKey = process.env.SHOPEE_PARTNER_KEY || '';
  if (!partnerId || !partnerKey) throw new Error('Faltam SHOPEE_PARTNER_ID e/ou SHOPEE_PARTNER_KEY nas variáveis da Vercel.');
  return { env, host: HOSTS[env], partnerId, partnerKey };
}

export const ts = () => Math.floor(Date.now() / 1000);

export function sign(partnerKey, base) {
  return crypto.createHmac('sha256', partnerKey).update(base).digest('hex');
}

// ---------- armazenamento (Upstash Redis via REST, criado pela integração da Vercel) ----------
function kv() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('Falta o banco (Upstash Redis) ligado ao projeto na Vercel.');
  return { url, token };
}

async function kvCmd(args) {
  const { url, token } = kv();
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const j = await r.json();
  if (j.error) throw new Error('Banco: ' + j.error);
  return j.result;
}

const KEY = (env) => `shopee:${env}:token`;

export async function loadToken(env) {
  const v = await kvCmd(['GET', KEY(env)]);
  return v ? JSON.parse(v) : null;
}

export async function saveToken(env, t) {
  await kvCmd(['SET', KEY(env), JSON.stringify(t)]);
}

// ---------- autenticação ----------
export function authLink(redirect, path = '/api/v2/shop/auth_partner') {
  const { host, partnerId, partnerKey } = cfg();
  const t = ts();
  const s = sign(partnerKey, `${partnerId}${path}${t}`);
  return `${host}${path}?partner_id=${partnerId}&timestamp=${t}&sign=${s}&redirect=${encodeURIComponent(redirect)}`;
}

async function publicPost(path, body) {
  const { host, partnerId, partnerKey } = cfg();
  const t = ts();
  const s = sign(partnerKey, `${partnerId}${path}${t}`);
  const r = await fetch(`${host}${path}?partner_id=${partnerId}&timestamp=${t}&sign=${s}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, partner_id: partnerId }),
  });
  const j = await r.json();
  if (j.error) throw new Error(`Shopee ${path}: ${j.error} ${j.message || ''}`.trim());
  return j;
}

export async function exchangeCode(code, shopId) {
  const { env } = cfg();
  const j = await publicPost('/api/v2/auth/token/get', { code, shop_id: Number(shopId) });
  const tok = {
    shop_id: Number(shopId),
    access_token: j.access_token,
    refresh_token: j.refresh_token,
    expire_at: ts() + Number(j.expire_in || 14400),
    refreshed_at: ts(),
  };
  await saveToken(env, tok);
  return tok;
}

export async function refresh(force = false) {
  const { env } = cfg();
  const tok = await loadToken(env);
  if (!tok) throw new Error('Loja ainda não autorizada. Abra /api/shopee/auth-link para autorizar.');
  if (!force && tok.expire_at - ts() > 600) return tok;
  const j = await publicPost('/api/v2/auth/access_token/get', { refresh_token: tok.refresh_token, shop_id: tok.shop_id });
  const novo = {
    ...tok,
    access_token: j.access_token,
    refresh_token: j.refresh_token || tok.refresh_token,
    expire_at: ts() + Number(j.expire_in || 14400),
    refreshed_at: ts(),
  };
  await saveToken(env, novo);
  return novo;
}

// ---------- chamadas da loja ----------
export async function shopCall(path, { method = 'GET', params = {}, body = null } = {}) {
  if (!/^\/api\/v2\/[a-z0-9_]+(\/[a-z0-9_]+)+$/.test(path)) throw Object.assign(new Error('Caminho de API inválido: ' + path), { status: 400 });
  const { host, partnerId, partnerKey } = cfg();
  const tok = await refresh();
  const t = ts();
  const s = sign(partnerKey, `${partnerId}${path}${t}${tok.access_token}${tok.shop_id}`);
  const q = new URLSearchParams({
    partner_id: String(partnerId), timestamp: String(t), sign: s,
    access_token: tok.access_token, shop_id: String(tok.shop_id),
  });
  for (const [k, v] of Object.entries(params || {})) {
    // item_status vai repetido (item_status=NORMAL&item_status=UNLIST); as listas de IDs vão separadas por vírgula.
    if (Array.isArray(v) && k === 'item_status') v.forEach((x) => q.append(k, String(x)));
    else if (Array.isArray(v)) q.set(k, v.join(','));
    else if (v !== undefined && v !== null) q.set(k, String(v));
  }
  const init = { method, headers: { 'Content-Type': 'application/json' } };
  if (method !== 'GET' && body) init.body = JSON.stringify(body);
  const r = await fetch(`${host}${path}?${q}`, init);
  return r.json();
}

// ---------- proteção ----------
export function checkAdmin(req) {
  const want = process.env.ADMIN_KEY || '';
  const got = req.headers['x-admin-key'] || '';
  if (!want || want.length < 16) throw Object.assign(new Error('ADMIN_KEY não configurada (mínimo 16 caracteres).'), { status: 500 });
  const a = Buffer.from(String(got)), b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw Object.assign(new Error('Não autorizado.'), { status: 401 });
}

export function sendErr(res, e) {
  res.status(e.status || 500).json({ ok: false, erro: e.message });
}
