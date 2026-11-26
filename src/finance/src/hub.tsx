// Ponto de entrada do módulo financeiro dentro do ELEV HUB (substitui o main.tsx da versão independente).
// Expõe window.ElevFinance para o HUB: montar/desmontar a interface, ler os dados e usar o motor de cálculo.
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { App } from "./ui/App";
import { bridge } from "./ui/bridge";
import { storageConfig, makeBackup } from "./core/storage";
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
};

(window as any).ElevFinance = api;
