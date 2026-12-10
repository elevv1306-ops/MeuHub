// Cobrança recorrente de clientes (ligação Clientes ↔ Financeiro).
// Regras: nada que já foi recebido muda; cobranças pendentes só mudam com escolha explícita;
// alterações valem a partir de uma vigência (mês) e ficam registradas no histórico da recorrência.

import type { AppData, Item, Recurring } from "./types";
import { uid } from "./types";
import { type ISODate, type MonthKey, addMonths, dateInMonth, lastDay, monthOf, todayISO } from "./dates";
import { valueAt, dueDayAt } from "./engine";
import type { Cents } from "./money";

export interface BillingChange {
  from: MonthKey;                 // vigência
  amountCents?: Cents;            // nova mensalidade
  dueDay?: number;                // novo dia de vencimento
  pending: "apply" | "keep";      // cobranças pendentes já emitidas (até o mês atual) dentro da vigência
}

export interface AffectedCharge { mk: MonthKey; date: ISODate; newDate: ISODate; amountCents: Cents; newAmountCents: Cents; overdue: boolean }
export interface BillingPreview { affected: AffectedCharge[]; paidKept: number; futureFollow: number }

const recItems = (items: Item[], id: string) => items.filter((i) => i.source === "rec" && i.refId === id && i.occ);

/** O que muda (sem gravar nada). */
export function billingPreview(data: AppData, items: Item[], recId: string, ch: BillingChange, today = todayISO()): BillingPreview {
  const r = data.recurring[recId];
  if (!r) return { affected: [], paidKept: 0, futureFollow: 0 };
  const cur = monthOf(today);
  const out: AffectedCharge[] = [];
  let paidKept = 0, futureFollow = 0;
  for (const it of recItems(items, recId)) {
    const mk = it.occ as MonthKey;
    if (mk < ch.from) continue;
    if (it.status === "paid") { paidKept++; continue; }
    if (mk > cur) { futureFollow++; continue; }
    const occ = r.occurrences[mk] || {};
    const newAmount = ch.amountCents != null && occ.amountCents == null ? ch.amountCents : it.amountCents;
    const newDate = ch.dueDay != null && !occ.dueDate ? dateInMonth(mk, ch.dueDay) : it.date;
    if (newAmount !== it.amountCents || newDate !== it.date) out.push({ mk, date: it.date, newDate, amountCents: it.amountCents, newAmountCents: newAmount, overdue: it.date < today });
  }
  return { affected: out, paidKept, futureFollow };
}

/** Aplica a alteração de mensalidade e/ou vencimento a partir da vigência. */
export function applyBilling(data: AppData, items: Item[], recId: string, ch: BillingChange, today = todayISO(), stamp = new Date().toISOString()): AppData {
  const r0 = data.recurring[recId];
  if (!r0) return data;
  const cur = monthOf(today);
  const r: Recurring = { ...r0, occurrences: { ...r0.occurrences }, values: [...r0.values] };
  const amountChanges = ch.amountCents != null && ch.amountCents !== valueAt(r0, ch.from);
  const dayChanges = ch.dueDay != null && ch.dueDay !== dueDayAt(r0, ch.from);
  if (!amountChanges && !dayChanges) return data;

  // 1) Congela o que não pode mudar: ocorrências recebidas e (se escolhido) pendentes já emitidas.
  for (const it of recItems(items, recId)) {
    const mk = it.occ as MonthKey;
    if (mk < ch.from) continue;
    const freeze = it.status === "paid" || (ch.pending === "keep" && mk <= cur);
    if (!freeze) continue;
    const o = { ...(r.occurrences[mk] || {}) };
    if (amountChanges && o.amountCents == null) o.amountCents = it.amountCents;
    if (dayChanges && !o.dueDate) o.dueDate = it.date;
    r.occurrences[mk] = o;
  }
  // 2) Novo valor por vigência (o histórico anterior fica).
  if (amountChanges) {
    const startM = monthOf(r.startDate);
    const from = ch.from < startM ? startM : ch.from;
    const before = r.values.filter((v) => v.from < from);
    r.values = [...before, { from, amountCents: ch.amountCents! }];
  }
  // 3) Novo dia de vencimento por vigência.
  if (dayChanges) {
    const startM = monthOf(r.startDate);
    const base = r0.dueDays?.length ? r0.dueDays : [{ from: startM, day: r0.dueDay }];
    const from = ch.from < startM ? startM : ch.from;
    r.dueDays = [...base.filter((e) => e.from < from), { from, day: ch.dueDay! }];
    r.dueDay = ch.dueDay!;
    const nat = dateInMonth(startM, dueDayAt(r, startM));
    if (from === startM && nat < r.startDate && !r.occurrences[startM]?.status) r.startDate = nat;
  }
  r.updatedAt = stamp;
  return { ...data, recurring: { ...data.recurring, [recId]: r } };
}

export interface NewBilling { clientId: string; name: string; amountCents: Cents; dueDay: number; startDate: ISODate; profile?: "elev" | "pessoal"; category?: string; method?: string }

/** Categoria e forma de recebimento mais usadas nas mensalidades já cadastradas (para manter o padrão). */
export function billingDefaults(data: AppData): { category: string; method: string } {
  const recs = Object.values(data.recurring).filter((r) => r.kind === "income" && r.profile === "elev");
  const top = (f: (r: Recurring) => string, def: string) => {
    const m = new Map<string, number>();
    for (const r of recs) { const k = f(r); if (k) m.set(k, (m.get(k) || 0) + 1); }
    return [...m].sort((a, b) => b[1] - a[1])[0]?.[0] || def;
  };
  return { category: top((r) => r.category, "Clientes"), method: top((r) => r.method, "Pix") };
}

export function createBilling(data: AppData, b: NewBilling, stamp = new Date().toISOString()): { data: AppData; id: string } {
  const dft = billingDefaults(data);
  const id = uid("rec");
  const startM = monthOf(b.startDate);
  const rec: Recurring = {
    id, kind: "income", description: b.name, category: b.category || dft.category, origin: b.name, method: b.method || dft.method,
    cardId: null, profile: b.profile || "elev", notes: "", dueDay: b.dueDay, clientId: b.clientId,
    startDate: b.startDate, endDate: null, values: [{ from: startM, amountCents: b.amountCents }], occurrences: {}, fixed: false,
    createdAt: stamp, updatedAt: stamp,
  };
  return { data: { ...data, recurring: { ...data.recurring, [id]: rec } }, id };
}

/** Último mês que pode ser o fim sem apagar nada recebido. */
export function minStopMonth(data: AppData, recId: string): MonthKey {
  const r = data.recurring[recId];
  let min = r ? addMonths(monthOf(r.startDate), -1) : "0000-00";
  for (const [mk, o] of Object.entries(r?.occurrences || {})) if (o.status === "paid" && mk > min) min = mk;
  return min;
}

/** Cobranças pendentes que deixariam de existir se a última cobrança for `lastMonth`. */
export function stopPreview(items: Item[], recId: string, lastMonth: MonthKey, today = todayISO()): AffectedCharge[] {
  const cur = monthOf(today);
  return recItems(items, recId).filter((it) => (it.occ as string) > lastMonth && it.status !== "paid" && (it.occ as string) <= cur)
    .map((it) => ({ mk: it.occ as MonthKey, date: it.date, newDate: it.date, amountCents: it.amountCents, newAmountCents: 0, overdue: it.date < today }));
}

/** Interrompe novas cobranças: a última passa a ser `lastMonth`. As anteriores (recebidas ou pendentes) ficam. */
export function stopBilling(data: AppData, recId: string, lastMonth: MonthKey, stamp = new Date().toISOString()): AppData {
  const r = data.recurring[recId];
  if (!r) return data;
  const min = minStopMonth(data, recId);
  const lm = lastMonth < min ? min : lastMonth;
  return { ...data, recurring: { ...data.recurring, [recId]: { ...r, endDate: lastDay(lm), updatedAt: stamp } } };
}

/** Retoma as cobranças a partir de `fromMonth`. Os meses em que esteve parada não geram cobrança. */
export function resumeBilling(data: AppData, recId: string, fromMonth: MonthKey, stamp = new Date().toISOString()): AppData {
  const r = data.recurring[recId];
  if (!r || !r.endDate) return data;
  const occurrences = { ...r.occurrences };
  for (let m = addMonths(monthOf(r.endDate), 1); m < fromMonth; m = addMonths(m, 1)) if (!occurrences[m]) occurrences[m] = { skipped: true };
  return { ...data, recurring: { ...data.recurring, [recId]: { ...r, endDate: null, occurrences, updatedAt: stamp } } };
}

/** Mantém o nome do cliente igual no Financeiro (origem e descrição que usavam o nome antigo). */
export function renameBilling(data: AppData, recId: string, oldName: string, newName: string, stamp = new Date().toISOString()): AppData {
  const r = data.recurring[recId];
  if (!r || !newName.trim() || oldName === newName) return data;
  const desc = oldName && r.description.includes(oldName) ? r.description.split(oldName).join(newName) : r.description;
  const origin = !r.origin || r.origin === oldName ? newName : r.origin;
  if (desc === r.description && origin === r.origin) return data;
  return { ...data, recurring: { ...data.recurring, [recId]: { ...r, description: desc, origin, updatedAt: stamp } } };
}

/** Grava o id do cliente na recorrência (vínculo persistente nos dois lados). */
export function linkBilling(data: AppData, recId: string, clientId: string | null, stamp = new Date().toISOString()): AppData {
  const r = data.recurring[recId];
  if (!r || (r.clientId || null) === clientId) return data;
  const next = { ...r, updatedAt: stamp } as Recurring;
  if (clientId) next.clientId = clientId; else delete next.clientId;
  return { ...data, recurring: { ...data.recurring, [recId]: next } };
}
