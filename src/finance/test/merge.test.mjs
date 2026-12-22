// Testes da mescla entre aparelhos (src/hub/14-merge-core.js) — dados fictícios.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const MG = new Function(readFileSync(new URL("../../hub/14-merge-core.js", import.meta.url), "utf8") + "\nreturn MG;")();
let n = 0; const t = (name, fn) => { fn(); n++; };
const C = (id, name, o = {}) => ({ id, name, fee: null, email: "", ...o });
const base = { clients: [C("a", "Cliente A"), C("b", "Cliente B")], tasks: [{ id: "t1", title: "Revisar", done: false }], settings: { theme: "dark", accent: "#F1E9D5" } };
const cp = (o) => JSON.parse(JSON.stringify(o));
t("só local mudou", () => { const l = cp(base); l.clients[0].fee = 900; const r = MG.merge(base, l, cp(base)); assert.equal(r.data.clients[0].fee, 900); });
t("aparelhos editam clientes diferentes", () => { const l = cp(base), rm = cp(base); l.clients[0].fee = 900; rm.clients[1].email = "b@ex.com"; const r = MG.merge(base, l, rm); assert.equal(r.data.clients[0].fee, 900); assert.equal(r.data.clients[1].email, "b@ex.com"); assert.equal(r.conflicts.length, 0); });
t("mesmo cliente, campos diferentes", () => { const l = cp(base), rm = cp(base); l.clients[0].fee = 900; rm.clients[0].email = "a@ex.com"; const r = MG.merge(base, l, rm); assert.deepEqual([r.data.clients[0].fee, r.data.clients[0].email], [900, "a@ex.com"]); });
t("mesmo campo: vence o mais recente", () => { const l = cp(base), rm = cp(base); l.clients[0].fee = 900; rm.clients[0].fee = 1200;
  assert.equal(MG.merge(base, l, rm, { clients: 10 }, { clients: 20 }).data.clients[0].fee, 1200);
  assert.equal(MG.merge(base, l, rm, { clients: 30 }, { clients: 20 }).data.clients[0].fee, 900); });
t("apagado aqui e intocado na nuvem → some", () => { const l = cp(base); l.tasks = []; assert.equal(MG.merge(base, l, cp(base)).data.tasks.length, 0); });
t("apagado aqui e editado na nuvem → mantém", () => { const l = cp(base), rm = cp(base); l.tasks = []; rm.tasks[0].done = true; const r = MG.merge(base, l, rm); assert.equal(r.data.tasks.length, 1); assert.equal(r.data.tasks[0].done, true); });
t("dois aparelhos criam tarefas → as duas, sem duplicar", () => { const l = cp(base), rm = cp(base); l.tasks.push({ id: "t2", title: "Gravar" }); rm.tasks.push({ id: "t3", title: "Editar" }); const r = MG.merge(base, l, rm); assert.deepEqual(r.data.tasks.map((x) => x.id).sort(), ["t1", "t2", "t3"]); });
t("rodar de novo não muda nada (idempotente)", () => { const l = cp(base), rm = cp(base); l.tasks.push({ id: "t2", title: "Gravar" }); const r1 = MG.merge(base, l, rm).data; const r2 = MG.merge(r1, r1, r1).data; assert.deepEqual(r1, r2); });
t("1ª mescla: mesmo cliente com ids diferentes não duplica e completa vazios", () => {
  const nuvem = { clients: [C("x1", "Loja Exemplo Teste", { fee: 1500 }), C("x2", "Loja Teste")] };
  const aparelho = { clients: [C("y1", "Loja Exemplo Teste", { email: "contato@ex.com" }), C("y9", "Só Aqui Teste")] };
  const r = MG.merge(null, aparelho, nuvem); const names = r.data.clients.map((c) => c.name);
  assert.equal(names.length, 3); assert.equal(r.dedup, 1);
  const cpz = r.data.clients.find((c) => c.name === "Loja Exemplo Teste"); assert.equal(cpz.id, "x1"); assert.equal(cpz.fee, 1500); assert.equal(cpz.email, "contato@ex.com"); });
t("ordem alterada só aqui é preservada", () => { const l = cp(base); l.clients.reverse(); assert.deepEqual(MG.merge(base, l, cp(base)).data.clients.map((c) => c.id), ["b", "a"]); });
t("configurações: campos diferentes nos dois lados", () => { const l = cp(base), rm = cp(base); l.settings.theme = "light"; rm.settings.accent = "#000000"; const r = MG.merge(base, l, rm).data.settings; assert.deepEqual(r, { theme: "light", accent: "#000000" }); });
t("área nova num lado só", () => { const l = cp(base); l["hours-2026-12"] = [{ id: "h1", dur: 3600000 }]; assert.equal(MG.merge(base, l, cp(base)).data["hours-2026-12"].length, 1); });
t("resumo de diferenças", () => { const s = MG.diffSummary({ clients: [C("a", "A"), C("z", "Z")] }, { clients: [C("q", "A"), C("w", "W")] }); assert.deepEqual(s[0], { k: "clients", local: 2, remote: 2, same: 1, onlyLocal: 1, onlyRemote: 1 }); });
console.log(`mescla: ${n} testes ok`);
