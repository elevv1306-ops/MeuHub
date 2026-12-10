import assert from "node:assert/strict";
import { buildItems } from "../src/core/engine";
import { emptyData, type AppData } from "../src/core/types";
import { applyBilling, billingPreview, createBilling, stopBilling, resumeBilling, stopPreview, renameBilling, minStopMonth } from "../src/core/billing";

let n = 0;
const t = (name: string, fn: () => void) => { fn(); n++; console.log("ok -", name); };
const TODAY = "2026-12-10";
function base(): { d: AppData; id: string } {
  const d0 = emptyData();
  const r = createBilling(d0, { clientId: "c1", name: "Cliente Teste", amountCents: 100000, dueDay: 10, startDate: "2026-09-10" }, "2026-09-01T00:00:00Z");
  const d = r.data;
  d.recurring[r.id].occurrences["2026-09"] = { status: "paid", paidDate: "2026-09-10" };
  d.recurring[r.id].occurrences["2026-10"] = { status: "paid", paidDate: "2026-10-12" };
  return { d, id: r.id };
}
const occ = (d: AppData, id: string, mk: string) => buildItems(d, "2027-12").find((i) => i.key === `rec:${id}:${mk}`)!;

t("nova mensalidade vale da vigência em diante; recebidos não mudam", () => {
  const { d, id } = base();
  const items = buildItems(d, "2027-12");
  const pv = billingPreview(d, items, id, { from: "2026-10", amountCents: 120000, pending: "apply" }, TODAY);
  assert.equal(pv.paidKept, 1);                 // outubro já recebido
  assert.deepEqual(pv.affected.map((a) => a.mk), ["2026-11", "2026-12"]); // pendentes emitidas
  const n2 = applyBilling(d, items, id, { from: "2026-10", amountCents: 120000, pending: "apply" }, TODAY);
  assert.equal(occ(n2, id, "2026-09").amountCents, 100000);
  assert.equal(occ(n2, id, "2026-10").amountCents, 100000); // recebido continua igual
  assert.equal(occ(n2, id, "2026-11").amountCents, 120000);
  assert.equal(occ(n2, id, "2027-03").amountCents, 120000);
  assert.equal(d.recurring[id].values.length, 1);          // original não foi tocado (imutável)
});

t("manter pendentes no valor antigo", () => {
  const { d, id } = base();
  const n2 = applyBilling(d, buildItems(d, "2027-12"), id, { from: "2026-11", amountCents: 120000, pending: "keep" }, TODAY);
  assert.equal(occ(n2, id, "2026-11").amountCents, 100000);
  assert.equal(occ(n2, id, "2026-12").amountCents, 100000);
  assert.equal(occ(n2, id, "2027-01").amountCents, 120000);
});

t("novo dia de vencimento só a partir da vigência", () => {
  const { d, id } = base();
  const n2 = applyBilling(d, buildItems(d, "2027-12"), id, { from: "2027-01", dueDay: 25, pending: "apply" }, TODAY);
  assert.equal(occ(n2, id, "2026-09").date, "2026-09-10");
  assert.equal(occ(n2, id, "2026-12").date, "2026-12-10");
  assert.equal(occ(n2, id, "2027-01").date, "2027-01-25");
  assert.equal(n2.recurring[id].dueDay, 25);
  // dia menor que o do início não apaga o primeiro mês
  const n3 = applyBilling(d, buildItems(d, "2027-12"), id, { from: "2026-12", dueDay: 5, pending: "apply" }, TODAY);
  assert.equal(occ(n3, id, "2026-09").date, "2026-09-10");
  assert.equal(occ(n3, id, "2026-12").date, "2026-12-05");
});

t("inativar mantém passadas e pendentes; reativar pula o período parado", () => {
  const { d, id } = base();
  assert.equal(minStopMonth(d, id), "2026-10");
  assert.equal(stopPreview(buildItems(d, "2027-12"), id, "2026-12", TODAY).length, 0);
  assert.deepEqual(stopPreview(buildItems(d, "2027-12"), id, "2026-11", TODAY).map((a) => a.mk), ["2026-12"]);
  const s = stopBilling(d, id, "2026-12");
  assert.ok(occ(s, id, "2026-11")); assert.ok(occ(s, id, "2026-12")); assert.equal(occ(s, id, "2027-01"), undefined);
  assert.equal(stopBilling(d, id, "2026-08").recurring[id].endDate, "2026-10-31"); // nunca apaga recebido
  const r = resumeBilling(s, id, "2027-04");
  assert.equal(occ(r, id, "2027-01"), undefined); assert.equal(occ(r, id, "2027-03"), undefined);
  assert.equal(occ(r, id, "2027-04").amountCents, 100000);
});

t("renomear cliente atualiza origem e descrição", () => {
  const { d, id } = base();
  const n2 = renameBilling(d, id, "Cliente Teste", "Cliente Novo");
  assert.equal(n2.recurring[id].origin, "Cliente Novo");
  assert.equal(n2.recurring[id].description, "Cliente Novo");
  assert.equal(n2.recurring[id].clientId, "c1");
});

console.log(`\n${n} testes de cobrança passaram`);
