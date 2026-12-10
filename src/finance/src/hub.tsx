// Ponto de entrada do módulo financeiro dentro do ELEV HUB (substitui o main.tsx da versão independente).
// Expõe window.ElevFinance para o HUB: montar/desmontar a interface, ler os dados e usar o motor de cálculo.
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { App } from "./ui/App";
import { bridge } from "./ui/bridge";
import { storageConfig, makeBackup, diffData } from "./core/storage";
import * as billing from "./core/billing";
import type { AppData } from "./core/types";
import * as engine from "./core/engine";
import * as dates from "./core/dates";
import { formatBRL } from "./core/money";
import type { Item } from "./core/types";

storageConfig.collectionFor = (uid) => "data/users/" + uid + "/finance/docs";

let root: Root | null = null;
let host: HTMLElement | null = null;
let cache: { v: number; h: string; items: Item[] } | null = null;

function items(horizon: string): Item[] {
  if (cache && cache.v === bridge.version && cache.h === horizon) return cache.items;
  const list = engine.buildItems(bridge.data, horizon);
  cache = { v: bridge.version, h: horizon, items: list };
  return list;
}

/** Grava uma alteração vinda de outra aba do HUB pelo mesmo caminho da interface financeira
 *  (mesmo Store, mesma sincronização — banco da conta ou Gist). Só os registros alterados são enviados. */
function mutate(fn: (d: AppData) => AppData): boolean {
  if (!bridge.ready || !bridge.store) return false;
  const prev = bridge.data;
  const next = fn(prev);
  if (next === prev) return false;
  const changes = diffData(prev, next);
  if (!changes.length) return false;
  bridge.setData(next);
  bridge.store.save(changes, next);
  return true;
}
const H = () => items(engine.horizonFor(dates.monthOf(dates.todayISO())));

const api = {
  init: () => bridge.init(),
  mount(el: HTMLElement) {
    if (root && host === el) return;
    api.unmount();
    host = el;
    root = createRoot(el);
    root.render(<App />);
  },
  unmount() { if (root) { root.unmount(); root = null; host = null; } },
  isMounted: () => !!root && !!host && document.body.contains(host),
  get ready() { return bridge.ready; },
  get status() { return bridge.status; },
  data: () => bridge.data,
  version: () => bridge.version,
  onChange: (f: () => void) => bridge.onHub(f),
  setTheme: (t: Parameters<typeof bridge.setTheme>[0]) => bridge.setTheme(t),
  /** Ocorrências (lançamentos, recorrências, parcelas e faturas) até o mês `to`, geradas pelo motor original. */
  items: (to: string) => items(engine.horizonFor(to.slice(0, 7))),
  monthMetrics: (view: "pessoal" | "elev" | "geral", mk: string) => engine.monthMetrics(bridge.data, items(engine.horizonFor(mk)), view, mk),
  backupJSON: () => makeBackup(bridge.data),
  engine, dates, formatBRL,
  /** Cobrança recorrente dos clientes: prévia sem gravar e operações que gravam pela sincronização existente. */
  billing: {
    defaults: () => billing.billingDefaults(bridge.data),
    preview: (recId: string, ch: billing.BillingChange) => billing.billingPreview(bridge.data, H(), recId, ch),
    apply: (recId: string, ch: billing.BillingChange, clientId?: string) => mutate((d) => { let n = billing.applyBilling(d, H(), recId, ch); if (clientId) n = billing.linkBilling(n, recId, clientId); return n; }),
    create: (b: billing.NewBilling) => { let id = ""; const ok = mutate((d) => { const r = billing.createBilling(d, b); id = r.id; return r.data; }); return ok ? id : null; },
    minStop: (recId: string) => billing.minStopMonth(bridge.data, recId),
    stopPreview: (recId: string, lastMonth: string) => billing.stopPreview(H(), recId, lastMonth),
    stop: (recId: string, lastMonth: string) => mutate((d) => billing.stopBilling(d, recId, lastMonth)),
    resume: (recId: string, fromMonth: string) => mutate((d) => billing.resumeBilling(d, recId, fromMonth)),
    rename: (recId: string, oldName: string, newName: string) => mutate((d) => billing.renameBilling(d, recId, oldName, newName)),
    link: (recId: string, clientId: string | null) => mutate((d) => billing.linkBilling(d, recId, clientId)),
  },
};

(window as any).ElevFinance = api;
