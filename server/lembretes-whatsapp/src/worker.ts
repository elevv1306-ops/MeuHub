/**
 * Rotina dos lembretes de pagamento (WhatsApp Cloud API oficial da Meta) — PREPARADA, NÃO PUBLICADA.
 *
 * Segurança: todas as credenciais vêm de "secrets" do Cloudflare (wrangler secret put …).
 * Nada de token no navegador, no código versionado ou no chat.
 *
 * Trava principal: se SEND_ENABLED não for exatamente "true", a rotina só registra no log e não envia nada.
 *
 * A cada execução (cron), para cada cliente configurado:
 *  1. lê a mensalidade NA HORA no Financeiro (o mesmo Gist que o HUB usa) — só o perfil Criô;
 *  2. aplica exatamente as mesmas regras da prévia do HUB (core.mjs, gerado de src/hub/17-lembretes-core.js);
 *  3. reserva a cobrança no banco D1 (chave única por cliente+mensalidade+mês) ANTES de enviar —
 *     se a reserva já existir, não envia de novo, mesmo que o número, o horário ou a rotina mudem;
 *  4. envia o modelo aprovado e grava "enviado" ou "falha". Falha não é reenviada automaticamente.
 */
import LB from "./core.mjs";
import { buildItems, horizonFor } from "../../../src/finance/src/core/engine";
import { docsToData } from "../../../src/finance/src/core/storage";
import { monthOf } from "../../../src/finance/src/core/dates";

export interface Env {
  DB: D1Database;               // banco D1 (schema.sql)
  SEND_ENABLED?: string;        // "true" liga o envio real. Qualquer outro valor: só registra no log.
  GIST_ID: string;              // secret: Gist do Financeiro
  GIST_TOKEN: string;           // secret: token do GitHub com permissão só de Gist (leitura basta)
  WA_TOKEN: string;             // secret: token permanente de usuário do sistema (Meta Business)
  WA_PHONE_NUMBER_ID: string;   // secret: ID do número no WhatsApp Business
  GRAPH_VERSION: string;        // ex.: a versão atual da Graph API indicada pela Meta
}

const FIN_FILE = "elev-finance.json";        // arquivo do Financeiro no Gist (o mesmo do HUB)
const CFG_FILE = "criohub-lembretes.json";   // configuração dos lembretes (a ser gravada pelo HUB numa próxima etapa)

/** Momento atual em Brasília no formato 'AAAA-MM-DDTHH:MM'. */
export function spNow(d = new Date()): string {
  const p: Record<string, string> = {};
  for (const x of new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d)) p[x.type] = x.value;
  return `${p.year}-${p.month}-${p.day}T${p.hour === "24" ? "00" : p.hour}:${p.minute}`;
}

async function readGist(env: Env, fetcher = fetch) {
  const r = await fetcher(`https://api.github.com/gists/${env.GIST_ID}`, { headers: { Authorization: `Bearer ${env.GIST_TOKEN}`, Accept: "application/vnd.github+json", "User-Agent": "criohub-lembretes" } });
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  return r.json() as Promise<any>;
}

async function sendTemplate(env: Env, to: string, tpl: { name: string; lang: string; approvedText: string }, values: Record<string, string>, fetcher = fetch) {
  const order = LB.toTemplate(tpl.approvedText).order as string[];
  const body = {
    messaging_product: "whatsapp", to, type: "template",
    template: { name: tpl.name, language: { code: tpl.lang || "pt_BR" }, components: [{ type: "body", parameters: order.map((k) => ({ type: "text", text: values[k] })) }] },
  };
  const r = await fetcher(`https://graph.facebook.com/${env.GRAPH_VERSION}/${env.WA_PHONE_NUMBER_ID}/messages`, { method: "POST", headers: { Authorization: `Bearer ${env.WA_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.message || `Meta ${r.status}`);
  return j?.messages?.[0]?.id || "";
}

export async function run(env: Env, now = new Date(), fetcher: typeof fetch = fetch) {
  const log: string[] = [];
  if (env.SEND_ENABLED !== "true") { log.push("SEND_ENABLED não está ligado: nenhuma mensagem é enviada."); return log; }
  const at = spNow(now);
  const gist = await readGist(env, fetcher);
  const finRaw = gist?.files?.[FIN_FILE]?.content;
  const cfgRaw = gist?.files?.[CFG_FILE]?.content;
  if (!finRaw || !cfgRaw) { log.push("Gist sem Financeiro ou sem configuração de lembretes."); return log; }
  const data = docsToData(JSON.parse(finRaw));
  const conf = JSON.parse(cfgRaw) as { pix?: string; clients: { clientId: string; clientName: string; recId: string; reminder: any }[] };
  const items = buildItems(data, horizonFor(monthOf(at.slice(0, 10))));
  for (const cl of conf.clients || []) {
    const rec = data.recurring[cl.recId];
    if (!rec || rec.profile !== "elev") { log.push(`${cl.clientName}: sem mensalidade do perfil Criô.`); continue; }
    const charges = items.filter((i) => i.source === "rec" && i.refId === rec.id && i.occ)
      .map((i) => ({ mk: i.occ!, dueDate: i.date, amountCents: i.amountCents, status: i.status === "paid" ? "paid" : "pending", paidDate: i.paidDate || null }));
    const cfg = LB.cfg(cl.reminder);
    const sentRows = await env.DB.prepare("SELECT charge_key FROM envios WHERE client_id = ?").bind(cl.clientId).all<{ charge_key: string }>();
    const sent = new Set((sentRows.results || []).map((r) => r.charge_key));
    const d = LB.decide({ clientId: cl.clientId, recId: rec.id, clientName: cl.clientName, cfg, charges, at, pix: conf.pix || "", sent, integration: { ready: true, label: "WhatsApp Cloud API" } });
    if (d.verdict !== "send") { log.push(`${cl.clientName}: não envia — ${d.checks.filter((x: any) => !x.ok).map((x: any) => x.label).join("; ")}`); continue; }
    // Reserva atômica: a chave primária garante no máximo um aviso por cobrança.
    const ins = await env.DB.prepare("INSERT OR IGNORE INTO envios (charge_key, client_id, mk, to_phone, status, created_at) VALUES (?, ?, ?, ?, 'reservado', ?)")
      .bind(d.chargeKey, cl.clientId, d.charge.mk, d.to.phone, new Date().toISOString()).run();
    if (!ins.meta.changes) { log.push(`${cl.clientName}: já havia envio para ${d.charge.mk}.`); continue; }
    const values = { nome: cfg.name, valor: LB.fmtBRL(d.charge.amountCents), vencimento: LB.fmtDate(d.charge.dueDate), chave: conf.pix || "" };
    try {
      const id = await sendTemplate(env, d.to.phone, cfg.template, values, fetcher);
      await env.DB.prepare("UPDATE envios SET status = 'enviado', message_id = ? WHERE charge_key = ?").bind(id, d.chargeKey).run();
      log.push(`${cl.clientName}: enviado (${d.charge.mk}).`);
    } catch (e: any) {
      await env.DB.prepare("UPDATE envios SET status = 'falha', error = ? WHERE charge_key = ?").bind(String(e?.message || e).slice(0, 500), d.chargeKey).run();
      log.push(`${cl.clientName}: falha — ${e?.message || e}`);
    }
  }
  return log;
}

export default {
  async scheduled(_evt: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(run(env).then((l) => console.log(l.join("\n"))).catch((e) => console.error("Erro na rotina:", e)));
  },
};
