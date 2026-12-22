// Servidor do Criô HUB (Cloudflare Workers, plano gratuito).
// - Trello global: a chave de API e o token do Trello ficam guardados aqui (KV), nunca no navegador, no código ou no GitHub.
//   Os aparelhos do HUB falam com /trello/1/... e este servidor repassa para api.trello.com com o cabeçalho OAuth.
// - Lembretes do iPhone: o atalho do app Atalhos envia os lembretes das listas escolhidas para /reminders/sync com uma
//   chave própria, que só dá acesso a esta rota. O servidor mescla com as Tarefas do HUB (regras em ios.mjs, as mesmas do
//   HUB) e grava no mesmo Gist que o HUB já usa, relendo para confirmar.
// Autenticação do HUB: cada aparelho já tem o token do GitHub (o mesmo do Gist). O servidor confere com a API do GitHub se
// ele pertence à conta OWNER_LOGIN; nada além disso é aceito.
// Segredos (wrangler secret put …, nunca em arquivo): GIST_TOKEN. Variáveis: GIST_ID, OWNER_LOGIN, ALLOWED_ORIGIN. KV: KV.
import IOS from "./ios.mjs";

const GH = "https://api.github.com";
const FILE = "criohub-dados.json";
const authCache = new Map(); // hash do token → validade (memória do servidor, alguns minutos)

const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra } });
async function sha256(s) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""); }
function randomKey() { const b = new Uint8Array(24); crypto.getRandomValues(b); return "crh_" + [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); }
function eqSafe(a, b) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }

function cors(req, env) {
  const origin = req.headers.get("Origin");
  if (!origin) return {};
  const allowed = String(env.ALLOWED_ORIGIN || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!allowed.includes(origin)) return null;
  return { "Access-Control-Allow-Origin": origin, "Vary": "Origin", "Access-Control-Allow-Headers": "X-Criohub-Auth, Content-Type", "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS", "Access-Control-Max-Age": "600" };
}

/** O token do GitHub enviado pelo aparelho pertence à conta dona do HUB? */
async function hubAuth(req, env) {
  const tok = req.headers.get("X-Criohub-Auth") || "";
  if (!tok || tok.length > 400) return false;
  const h = await sha256(tok);
  const until = authCache.get(h);
  if (until && until > Date.now()) return true;
  const r = await fetch(GH + "/user", { headers: { Authorization: "Bearer " + tok, Accept: "application/vnd.github+json", "User-Agent": "criohub-api", "X-GitHub-Api-Version": "2022-11-28" } });
  if (!r.ok) return false;
  const u = await r.json();
  if (!env.OWNER_LOGIN || String(u.login || "").toLowerCase() !== String(env.OWNER_LOGIN).toLowerCase()) return false;
  authCache.set(h, Date.now() + 10 * 60 * 1000);
  return true;
}

/* ---------------- Gist ---------------- */
async function gh(env, method, body) {
  const r = await fetch(`${GH}/gists/${env.GIST_ID}`, { method, headers: { Authorization: "Bearer " + env.GIST_TOKEN, Accept: "application/vnd.github+json", "User-Agent": "criohub-api", "X-GitHub-Api-Version": "2022-11-28", ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error("GitHub respondeu " + r.status);
  return r.json();
}
async function readDoc(env) {
  const g = await gh(env, "GET");
  const f = g.files && g.files[FILE];
  if (!f) throw new Error("O arquivo de dados do HUB ainda não existe no Gist. Abra o HUB conectado ao GitHub primeiro.");
  let txt = f.content || "";
  if (f.truncated && f.raw_url) { const rr = await fetch(f.raw_url); if (!rr.ok) throw new Error("Não foi possível baixar o arquivo completo"); txt = await rr.text(); }
  const doc = JSON.parse(txt);
  if (!doc || doc.app !== "criohub" || !doc.data) throw new Error("Arquivo de dados do HUB com formato inesperado");
  return doc;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---------------- Trello ---------------- */
let credCache = { at: 0, v: null }; // evita ler o KV a cada chamada (limite gratuito); some ao desconectar
async function trelloCred(env) { if (Date.now() - credCache.at < 60000) return credCache.v; const v = await env.KV.get("trello", "json"); credCache = { at: Date.now(), v: v && v.key && v.token ? v : null }; return credCache.v; }
async function trelloProxy(req, env, url, h) {
  const cred = await trelloCred(env);
  if (!cred) return json({ error: "Trello não conectado no servidor" }, 409, h);
  const target = new URL("https://api.trello.com" + url.pathname.slice("/trello".length));
  for (const [k, v] of url.searchParams) if (k !== "key" && k !== "token") target.searchParams.append(k, v);
  if (!target.pathname.startsWith("/1/")) return json({ error: "Caminho inválido" }, 400, h);
  const init = { method: req.method, headers: { Authorization: `OAuth oauth_consumer_key="${cred.key}", oauth_token="${cred.token}"` } };
  if (!["GET", "HEAD"].includes(req.method)) { const ct = req.headers.get("Content-Type"); if (ct) init.headers["Content-Type"] = ct; init.body = await req.arrayBuffer(); }
  const r = await fetch(target.toString(), init);
  const out = new Headers(h); out.set("Cache-Control", "no-store");
  const ct = r.headers.get("Content-Type"); if (ct) out.set("Content-Type", ct);
  return new Response(r.body, { status: r.status, headers: out });
}

/* ---------------- Lembretes do iPhone ---------------- */
async function remStatus(env) { return (await env.KV.get("rem:status", "json")) || {}; }
async function remLog(env, patch, line) {
  const st = await remStatus(env); const log = Array.isArray(st.log) ? st.log : [];
  if (line) log.unshift({ at: Date.now(), ...line });
  await env.KV.put("rem:status", JSON.stringify({ ...st, ...patch, log: log.slice(0, 20) }));
}
async function remSync(req, env) {
  const auth = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const stored = await env.KV.get("rem:key");
  if (!stored || !auth || !eqSafe(await sha256(auth), stored)) return json({ error: "Chave do atalho inválida ou desconectada. Gere outra em Configurações › Integrações › Lembretes do iPhone." }, 401);
  // Aceita {"items":[...]}, uma lista JSON ou um lembrete (dicionário) por linha — o formato mais simples de montar no app Atalhos.
  const raw = (await req.text()).slice(0, 2_000_000);
  let items = [];
  try { const j = JSON.parse(raw); items = Array.isArray(j) ? j : Array.isArray(j.items) ? j.items : j && typeof j === "object" ? [j] : []; }
  catch { for (const line of raw.split(/\r?\n/)) { const t = line.trim(); if (!t) continue; try { items.push(JSON.parse(t)); } catch { return json({ error: "Envio inválido: cada linha deve ser um lembrete em formato de dicionário" }, 400); } } }
  items = items.slice(0, 1000);
  try {
    let lastPlan = null;
    for (let round = 0; round < 3; round++) {
      const doc = await readDoc(env);
      const cfg = (doc.data.settings && doc.data.settings.iosReminders) || {};
      if (!cfg.enabled) { await remLog(env, { at: Date.now(), state: "off" }, { type: "aviso", msg: "O atalho rodou, mas a sincronização está desligada no HUB" }); return json({ error: "Sincronização desligada no HUB (Configurações › Integrações › Lembretes do iPhone).", create: [], update: [], assign: [] }, 409); }
      const now = Date.now();
      const plan = IOS.plan(doc.data.tasks || [], items, cfg, now, () => now.toString(36) + Math.random().toString(36).slice(2, 7));
      lastPlan = plan;
      if (!same(plan.tasks, doc.data.tasks || [])) {
        const next = { ...doc, updatedAt: new Date().toISOString(), by: "Lembretes do iPhone", ts: { ...(doc.ts || {}), tasks: now }, data: { ...doc.data, tasks: plan.tasks } };
        await gh(env, "PATCH", { files: { [FILE]: { content: JSON.stringify(next) } } });
        const check = await readDoc(env); // confirma: se outro aparelho gravou junto, refaz com a versão nova
        if (!same(check.data.tasks || [], plan.tasks)) continue;
      }
      await remLog(env, { at: now, state: "ok", stats: plan.stats, lists: cfg.lists || ["Criô HUB"] }, { type: "ok", msg: `Recebidos ${plan.stats.received}; novos do iPhone ${plan.stats.newFromPhone}; enviados ao iPhone ${plan.stats.newToPhone + plan.stats.toPhone}; conflitos ${plan.stats.conflicts}` });
      for (const m of plan.log.slice(0, 5)) await remLog(env, {}, { type: "aviso", msg: m });
      return json({ create: plan.create, update: plan.update, assign: plan.assign, stats: plan.stats });
    }
    await remLog(env, { state: "error" }, { type: "erro", msg: "Outro aparelho gravou ao mesmo tempo três vezes — rode o atalho de novo" });
    return json({ error: "Muitas alterações simultâneas; rode o atalho de novo.", create: [], update: [], assign: [], stats: lastPlan && lastPlan.stats }, 503);
  } catch (e) {
    await remLog(env, { state: "error" }, { type: "erro", msg: String(e.message || e) });
    return json({ error: String(e.message || e), create: [], update: [], assign: [] }, 502);
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname.replace(/\/+$/, "") || "/";
    // Rota do atalho do iPhone (sem navegador, sem CORS): só aceita a chave dos lembretes.
    if (p === "/reminders/sync" && req.method === "POST") return remSync(req, env);

    const h = cors(req, env);
    if (h === null) return new Response("Origem não permitida", { status: 403 });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (p === "/health") return json({ ok: true, app: "criohub-api" }, 200, h);
    if (!(await hubAuth(req, env))) return json({ error: "Acesso negado: use o token do GitHub da conta dona do HUB" }, 403, h);

    if (p === "/trello/status") { const c = await trelloCred(env); return json({ connected: !!c, member: c ? c.member || "" : "", at: c ? c.at : null }, 200, h); }
    if (p === "/trello/connect" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      if (!/^[a-f0-9]{32}$/i.test(b.key || "") || !/^[a-z0-9]{32,128}$/i.test(b.token || "")) return json({ error: "Chave ou token do Trello em formato inválido" }, 400, h);
      const r = await fetch("https://api.trello.com/1/members/me?fields=fullName,username", { headers: { Authorization: `OAuth oauth_consumer_key="${b.key}", oauth_token="${b.token}"` } });
      if (!r.ok) return json({ error: "O Trello recusou a autorização (" + r.status + ")" }, 400, h);
      const me = await r.json();
      await env.KV.put("trello", JSON.stringify({ key: b.key, token: b.token, member: me.fullName || me.username || "", at: Date.now() }));
      credCache = { at: 0, v: null };
      return json({ connected: true, member: me.fullName || me.username || "" }, 200, h);
    }
    if (p === "/trello/disconnect" && req.method === "POST") { await env.KV.delete("trello"); credCache = { at: 0, v: null }; return json({ connected: false }, 200, h); }
    if (p.startsWith("/trello/1/")) return trelloProxy(req, env, url, h);

    if (p === "/reminders/status") { const st = await remStatus(env); return json({ ...st, keySet: !!(await env.KV.get("rem:key")) }, 200, h); }
    if (p === "/reminders/key" && req.method === "POST") { const k = randomKey(); await env.KV.put("rem:key", await sha256(k)); await remLog(env, { state: "waiting" }, { type: "ok", msg: "Nova chave do atalho gerada (a anterior deixou de funcionar)" }); return json({ key: k }, 200, h); }
    if (p === "/reminders/disconnect" && req.method === "POST") { await env.KV.delete("rem:key"); await remLog(env, { state: "off" }, { type: "aviso", msg: "Lembretes do iPhone desconectados: a chave do atalho foi revogada" }); return json({ keySet: false }, 200, h); }
    return json({ error: "Rota não encontrada" }, 404, h);
  },
};
