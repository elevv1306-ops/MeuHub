// Testes das regras dos lembretes (dados fictícios). Não chama nenhuma API.
import assert from "node:assert/strict";
import LB from "../../../server/lembretes-whatsapp/src/core.mjs";
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok -", name); };
const cfg = (o = {}) => LB.cfg({ enabled: true, name: "Responsável Teste", phone: "62 99999-0001", consent: { phone: "5562999990001", at: "2026-12-01T12:00:00Z", how: "teste" }, ...o });
const charges = [
  { mk: "2026-12", dueDate: "2026-12-10", amountCents: 150000, status: "paid", paidDate: "2026-12-10" },
  { mk: "2027-01", dueDate: "2027-01-10", amountCents: 150000, status: "pending" },
  { mk: "2027-02", dueDate: "2027-02-10", amountCents: 150000, status: "pending" },
];
const base = (o = {}) => ({ clientId: "cp", recId: "r1", clientName: "Central Parafusos", cfg: cfg(), charges, at: "2027-01-10T09:00", pix: "chave-teste@exemplo.com", sent: new Set(), integration: { ready: true, label: "ok" }, ...o });
const fail = (d) => d.checks.filter((x) => !x.ok).map((x) => x.label);

t("envia no dia do vencimento às 9h quando tudo está ok", () => { const d = LB.decide(base({ cfg: cfg({ template: { name: "x", status: "approved", approvedText: LB.DEFAULT_TEXT } }) })); assert.equal(d.verdict, "send", fail(d).join()); assert.match(d.text, /10\/01\/2027/); assert.match(d.text, /R\$\s?1\.500,00/); assert.equal(d.chargeKey, "cp|r1|2027-01"); });
t("sem modelo aprovado: regras ok, mas bloqueia (Meta)", () => { const d = LB.decide(base()); assert.equal(d.verdict, "block"); assert.equal(d.rulesOk, true); assert.deepEqual(fail(d), ["Modelo aprovado pela Meta"]); });
t("antes das 9h ainda não envia", () => { const d = LB.decide(base({ at: "2027-01-10T08:59" })); assert.ok(fail(d).includes("Dia e horário do aviso")); });
t("pagamento já baixado bloqueia", () => { const d = LB.decide(base({ at: "2026-12-10T09:30" })); assert.ok(fail(d).includes("Mensalidade em aberto")); });
t("troca de número invalida a autorização", () => { const d = LB.decide(base({ cfg: cfg({ phone: "62 98888-0002" }) })); assert.ok(fail(d).includes("Autorização do destinatário")); assert.match(d.checks.find((x) => x.label === "Autorização do destinatário").detail, /número mudou/); });
t("grupo nunca envia automático", () => { const d = LB.decide(base({ cfg: cfg({ target: "group", group: { name: "Grupo CP", authorized: true } }) })); assert.ok(fail(d).includes("Destinatário compatível com envio automático")); });
t("dia/horário personalizado e ajuste de fevereiro", () => {
  const c = cfg({ when: { mode: "day", day: 31, time: "14:30" } });
  assert.deepEqual(LB.sendDateFor(c, charges[2]), { date: "2027-02-28", adjusted: true, want: 31 });
  const d = LB.decide(base({ cfg: c, at: "2027-02-28T14:30" })); assert.equal(d.charge.mk, "2027-02"); assert.equal(d.rulesOk, true, fail(d).join());
  assert.match(d.text, /vencimento em 10\/02\/2027/); // a data real do vencimento, nunca "vence hoje"
  assert.equal(charges[2].dueDate, "2027-02-10"); // vencimento não muda
});
t("tentativa duplicada é bloqueada, mesmo mudando número e horário", () => {
  const d = LB.decide(base({ sent: new Set(["cp|r1|2027-01"]), cfg: cfg({ phone: "62 98888-0002", consent: { phone: "5562988880002", at: "2027-01-10T10:00:00Z" }, when: { mode: "due", day: 10, time: "10:00" } }), at: "2027-01-10T10:05" }));
  assert.ok(fail(d).includes("Apenas um aviso por cobrança"));
});
t("sem envio retroativo depois do dia do aviso", () => { const d = LB.decide(base({ at: "2027-01-11T09:00" })); assert.ok(fail(d).includes("Sem envio retroativo")); });
t("dados faltando não são inventados", () => { const d = LB.decide(base({ pix: "" })); assert.match(d.text, /\[chave não cadastrado\]/); assert.ok(fail(d).includes("Dados da mensagem completos")); });
t("modelo da Meta com variáveis numeradas", () => { const x = LB.toTemplate(LB.DEFAULT_TEXT); assert.deepEqual(x.order, ["nome", "vencimento", "valor", "chave"]); assert.match(x.body, /\{\{1\}\}.*\{\{2\}\}.*\{\{3\}\}.*\{\{4\}\}/s); });
t("lembrete desligado bloqueia", () => { const d = LB.decide(base({ cfg: cfg({ enabled: false }) })); assert.ok(fail(d).includes("Lembrete ligado para este cliente")); });
console.log(`\n${n} testes de lembretes passaram`);
