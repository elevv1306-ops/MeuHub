import React, { useMemo, useState } from "react";
import { LuCalendarDays, LuChevronLeft, LuChevronRight, LuTrendingUp, LuTrendingDown, LuScale, LuWallet, LuPalette, LuRotateCcw } from "./icons";
import { useListSort, sortList } from "./sort";
import { statusRank } from "./table";
import { useApp } from "./state";
import { Empty, ItemActions, Amount, StatusBadge, cls, Button, Progress, Modal, Segmented } from "./components";
import { TypeIcon } from "./table";
import { matchesProfile, dueState, monthMetrics } from "../core/engine";
import { monthParts, daysInMonth, weekday, pad, formatDateBR, monthLabel, addMonths, monthOf, makeMonth, MONTH_NAMES } from "../core/dates";
import { formatBRL } from "../core/money";
import type { CalValuesPrefs, Item, CalDotsPrefs } from "../core/types";

type Kind = "income" | "fixed" | "inst" | "card" | "overdue" | "paid" | "other";
function kindOf(it: Item, today: string): Kind {
  if (it.status === "paid") return "paid";
  if (it.isCredit) return "card";
  if (it.type !== "income" && dueState(it, today) === "overdue") return "overdue";
  if (it.type === "income") return "income";
  if (it.source === "inst") return "inst";
  if (it.source === "rec") return "fixed";
  return "other";
}
const LABEL: Record<Kind, string> = { income: "Receitas previstas", fixed: "Contas fixas", inst: "Parcelamentos", card: "Cartão de crédito", overdue: "Atrasadas", paid: "Pagas/recebidas", other: "Outras contas" };

/* ---------- Bolinhas por status (padrão) ou por tipo — só aparência ----------
   O status vem do que o Financeiro já calcula: pago/recebido, compra no cartão ainda na fatura,
   atrasado (dueState) ou a vencer. Compra no cartão fica "Na fatura" (azul) até a fatura ser paga,
   mesmo depois do dia da cobrança — ela não vira uma pendência própria. */
type StatusKey = "late" | "due" | "invoice" | "paid";
const STATUS_ORDER: StatusKey[] = ["late", "due", "invoice", "paid"];
const STATUS_LABEL: Record<StatusKey, string> = { paid: "Pago/Recebido", due: "A vencer", late: "Atrasado", invoice: "Na fatura" };
const STATUS_DEFAULT: Record<StatusKey, string> = { paid: "#3DD68C", due: "#F5C451", late: "#F0525F", invoice: "#4C9AFF" };
const TYPE_ORDER: Kind[] = ["income", "fixed", "inst", "card", "overdue", "paid", "other"];
export function statusKeyOf(it: Item, today: string): StatusKey {
  if (it.status === "paid" || it.pre) return "paid";
  if (it.isCredit) return "invoice";
  return dueState(it, today) === "overdue" ? "late" : "due";
}
/** Cor padrão de um tipo = a do tema (lida do CSS), para o seletor de cor começar certo. */
function themeColorOf(k: Kind): string {
  try {
    const el = document.createElement("i"); el.className = `cdot k-${k}`; el.style.position = "absolute"; el.style.opacity = "0";
    (document.querySelector(".fin") || document.body).appendChild(el);
    const c = getComputedStyle(el).backgroundColor; el.remove();
    const m = c.match(/\d+(\.\d+)?/g); if (!m) return "#888888";
    return "#" + m.slice(0, 3).map((x) => Math.round(+x).toString(16).padStart(2, "0")).join("");
  } catch { return "#888888"; }
}
function useDots() {
  const { data, update, today } = useApp();
  const p: CalDotsPrefs = data.settings.calDots || {};
  const mode = p.mode === "type" ? "type" : "status";
  const save = (patch: CalDotsPrefs) => update((d) => ({ ...d, settings: { ...d.settings, calDots: { ...(d.settings.calDots || {}), ...patch } } }));
  const keyOf = (it: Item) => (mode === "status" ? statusKeyOf(it, today) : kindOf(it, today));
  const order = (mode === "status" ? STATUS_ORDER : TYPE_ORDER) as string[];
  const label = (k: string) => (mode === "status" ? STATUS_LABEL[k as StatusKey] : LABEL[k as Kind]);
  const color = (k: string): string | undefined => (mode === "status" ? p.status?.[k] || STATUS_DEFAULT[k as StatusKey] : p.type?.[k]);
  const dot = (k: string, key?: string) => <i key={key} title={label(k)} aria-label={label(k)} className={cls("cdot", mode === "type" && `k-${k}`)} style={color(k) ? { background: color(k) } : undefined} />;
  return { p, mode, save, keyOf, order, label, color, dot };
}

/* ---- Cores dos valores nos dias (independente das bolinhas) ----
   Entradas/recebimentos, saídas/despesas comuns e cartão de crédito (compras no cartão, pelo vínculo real com o cartão).
   Só aparência: nenhum cálculo muda e a fatura continua fora do calendário (não conta duas vezes). */
type ValKey = "income" | "expense" | "card";
const VAL_ORDER: ValKey[] = ["income", "expense", "card"];
const VAL_LABEL: Record<ValKey, string> = { income: "Entradas e recebimentos", expense: "Saídas e despesas comuns", card: "Cartão de crédito" };
const VAL_SHORT: Record<ValKey, string> = { income: "Entradas", expense: "Saídas", card: "Cartão" };
const VAL_DEFAULT: Record<ValKey, string> = { income: "#3DD68C", expense: "#F0525F", card: "#4C9AFF" };
const VAL_PRESETS = ["#3DD68C", "#F0525F", "#4C9AFF", "#FFFFFF", "#F1E9D5", "#C9D6EA", "#F5C451", "#FF8A3D", "#C4A6FF", "#9AA8A1"];
const HEX = /^#[0-9a-f]{6}$/i;
function useValColors() {
  const { data, update } = useApp();
  const p: CalValuesPrefs = data.settings.calValues || {};
  const color = (k: ValKey) => (p[k] && HEX.test(p[k]!) ? p[k]! : VAL_DEFAULT[k]);
  const set = (k: ValKey, c: string | null) => update((d) => { const bag: CalValuesPrefs = { ...(d.settings.calValues || {}) }; if (c) bag[k] = c.toUpperCase(); else delete bag[k]; return { ...d, settings: { ...d.settings, calValues: bag } }; });
  const reset = () => update((d) => ({ ...d, settings: { ...d.settings, calValues: {} } }));
  return { p, color, set, reset };
}
function ValRow({ k }: { k: ValKey }) {
  const { p, color, set } = useValColors();
  const cur = color(k);
  const [hex, setHex] = useState(cur);
  React.useEffect(() => setHex(cur), [cur]);
  const commit = (el: HTMLInputElement) => { let x = el.value.trim(); if (x && x[0] !== "#") x = "#" + x; if (HEX.test(x)) set(k, x); else { el.value = cur; setHex(cur); } };
  return (
    <li className="val-row">
      <div className="row between align-center" style={{ width: "100%", gap: 10 }}>
        <span className="grow"><b className="small">{VAL_LABEL[k]}</b>{!p[k] && <span className="muted small"> · padrão</span>}</span>
        <input type="color" aria-label={`Cor de ${VAL_LABEL[k]}`} value={cur.toLowerCase()} onChange={(e) => set(k, e.target.value)} />
        <input className="hex-in" aria-label={`Código HEX de ${VAL_LABEL[k]}`} value={hex} maxLength={7} onChange={(e) => setHex(e.target.value)} onBlur={(e) => commit(e.target)} onKeyDown={(e) => { if (e.key === "Enter") commit(e.target as HTMLInputElement); }} />
        <button className="icon-btn" title="Voltar à cor padrão" aria-label="Voltar à cor padrão" disabled={!p[k]} onClick={() => set(k, null)}><LuRotateCcw /></button>
      </div>
      <div className="swatches" role="group" aria-label={`Cores prontas para ${VAL_LABEL[k]}`}>{VAL_PRESETS.map((c) => <button key={c} className={cls("sw", cur.toUpperCase() === c && "on")} style={{ background: c }} title={c} aria-label={c} onClick={() => set(k, c)} />)}</div>
    </li>
  );
}
function ValuesTab() {
  const { color } = useValColors();
  return (
    <>
      <p className="small muted" style={{ margin: "0 0 10px" }}>Cor dos números dentro de cada dia. Quando houver entradas, despesas e cartão no mesmo dia, cada um aparece separado na sua cor. Não muda nenhum cálculo.</p>
      <div className="val-preview" aria-label="Pré-visualização">
        <span className="vp-day">5</span>
        <span className="cal-amt" style={{ color: color("income") }}>+500,00</span>
        <span className="cal-amt" style={{ color: color("expense") }}>−178,95</span>
        <span className="cal-amt" style={{ color: color("card") }}>−34,85</span>
      </div>
      <ul className="dots-list">{VAL_ORDER.map((k) => <ValRow key={k} k={k} />)}</ul>
    </>
  );
}

function DotsModal({ onClose, initialTab = "dots" }: { onClose: () => void; initialTab?: "dots" | "values" }) {
  const { p, mode, save } = useDots();
  const keys: string[] = mode === "status" ? STATUS_ORDER : TYPE_ORDER;
  const cur = (k: string) => (mode === "status" ? p.status?.[k] || STATUS_DEFAULT[k as StatusKey] : p.type?.[k] || themeColorOf(k as Kind));
  const isCustom = (k: string) => !!(mode === "status" ? p.status?.[k] : p.type?.[k]);
  const setColor = (k: string, c: string | null) => {
    const bag = { ...((mode === "status" ? p.status : p.type) || {}) };
    if (c) bag[k] = c; else delete bag[k];
    save(mode === "status" ? { status: bag } : { type: bag });
  };
  const vals = useValColors();
  const [tab, setTab] = useState<"dots" | "values">(initialTab);
  return (
    <Modal title="Personalizar cores" subtitle="Só muda a aparência do calendário. Nenhum lançamento é alterado." icon={<LuPalette />} onClose={onClose} width={500}
      footer={<div className="row between" style={{ width: "100%" }}>
        <Button variant="ghost" icon={<LuRotateCcw />} onClick={() => (tab === "values" ? vals.reset() : save(mode === "status" ? { status: {} } : { type: {} }))}>Restaurar cores padrão</Button>
        <Button onClick={onClose}>Concluir</Button></div>}>
      <div style={{ marginBottom: 12 }}><Segmented value={tab} onChange={(v) => setTab(v as any)} options={[{ value: "dots", label: "Bolinhas" }, { value: "values", label: "Valores" }]} /></div>
      {tab === "values" ? <ValuesTab /> : <>
      <div className="dots-mode">
        <span className="small muted">Colorir por</span>
        <Segmented size="sm" value={mode} onChange={(v) => save({ mode: v })} options={[{ value: "status", label: "Status" }, { value: "type", label: "Tipo" }]} />
      </div>
      <p className="small muted" style={{ margin: "4px 0 12px" }}>{mode === "status" ? "Cada bolinha mostra a situação da movimentação. Compras no cartão ficam “Na fatura” até a fatura ser paga." : "Cada bolinha mostra o tipo da movimentação, como antes."}</p>
      <ul className="dots-list">{keys.map((k) => (
        <li key={k}>
          <i className="cdot lg" style={{ background: cur(k) }} />
          <span className="grow">{mode === "status" ? STATUS_LABEL[k as StatusKey] : LABEL[k as Kind]}{!isCustom(k) && <span className="muted small"> · padrão</span>}</span>
          <input type="color" aria-label={`Cor de ${mode === "status" ? STATUS_LABEL[k as StatusKey] : LABEL[k as Kind]}`} value={cur(k)} onChange={(e) => setColor(k, e.target.value)} />
          <button className="icon-btn" title="Voltar à cor padrão" aria-label="Voltar à cor padrão" disabled={!isCustom(k)} onClick={() => setColor(k, null)}><LuRotateCcw /></button>
        </li>))}</ul>
      </>}
    </Modal>
  );
}

export function CalendarPage() {
  const { data, items, view, month, setMonth, today } = useApp();
  const ls = useListSort();
  const { y, m } = monthParts(month);
  const dim = daysInMonth(y, m);
  const first = weekday(`${month}-01`);
  const [sel, setSel] = useState<string | null>(month === today.slice(0, 7) ? today : null);
  const dots = useDots();
  const vc = useValColors();
  const [dotsOpen, setDotsOpen] = useState(false);
  const byDay = useMemo(() => {
    const map = new Map<string, Item[]>();
    for (const it of items) {
      if (!matchesProfile(it, view) || it.type === "transfer" || it.type === "invoice" || it.pre) continue;
      if (!it.date.startsWith(month)) continue;
      (map.get(it.date) || map.set(it.date, []).get(it.date)!).push(it);
    }
    return map;
  }, [items, view, month]);
  const selected = sel && sel.startsWith(month) ? sel : null;
  const list = sortList(selected ? byDay.get(selected) || [] : [], ls, {
    date: (i) => i.date, alpha: (i) => i.description, amount: (i) => i.amountCents, category: (i) => i.category,
    type: (i) => (i.type === "income" ? 0 : 1), status: (i) => statusRank(i, today),
  });
  const sumOf = (l: Item[]) => l.reduce((s, it) => s + it.amountCents, 0);
  // Totais do mês (as mesmas movimentações que aparecem no calendário)
  const monthItems = [...byDay.values()].flat();
  const ins = monthItems.filter((it) => it.type === "income");
  const outs = monthItems.filter((it) => it.type !== "income");
  const inTotal = sumOf(ins), inDone = sumOf(ins.filter((i) => i.status === "paid"));
  const outTotal = sumOf(outs), outDone = sumOf(outs.filter((i) => i.status === "paid"));
  const result = inTotal - outTotal;
  const mm = monthMetrics(data, items, view, month, today);
  const isPast = month < monthOf(today);
  const endBalance = isPast ? mm.balanceEndOfMonth : mm.projectedEnd;
  const dayIn = list.filter((i) => i.type === "income"), dayOut = list.filter((i) => i.type !== "income");
  const goMonth = (m: string) => { setMonth(m); setSel(m === monthOf(today) ? today : null); };
  const cells: (string | null)[] = [...Array(first).fill(null), ...Array.from({ length: dim }, (_, i) => `${month}-${pad(i + 1)}`)];
  while (cells.length % 7) cells.push(null);
  return (
    <div className="page">
      <div className="page-head"><div><h2>Calendário financeiro</h2><p className="muted small">{monthLabel(month)} · clique num dia para ver e pagar as movimentações.</p></div></div>
      <CalMonthBar month={month} today={today} onChange={goMonth} />
      <div className="cal-legend-row">
        <div className="legend cal-legend">{dots.order.map((k) => <span key={k}>{dots.dot(k)}{dots.label(k)}</span>)}
          <span className="val-legend" aria-label="Cores dos valores">{VAL_ORDER.map((k) => <span key={k} style={{ color: vc.color(k) }}>{k === "income" ? "+" : "−"} {VAL_SHORT[k]}</span>)}</span></div>
        <Button size="sm" variant="ghost" icon={<LuPalette />} onClick={() => setDotsOpen(true)}>Personalizar cores</Button>
      </div>
      {dotsOpen && <DotsModal onClose={() => setDotsOpen(false)} />}
      <div className="cal-wrap">
        <section className="panel cal">
          <div className="cal-grid head">{["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => <div key={d}>{d}</div>)}</div>
          <div className="cal-grid">
            {cells.map((d, i) => {
              if (!d) return <div key={"e" + i} className="cal-cell empty" />;
              const its = byDay.get(d) || [];
              const present = new Set(its.map((it) => dots.keyOf(it)));
              const kinds = dots.order.filter((k) => present.has(k));
              const tin = its.filter((it) => it.type === "income").reduce((s, it) => s + it.amountCents, 0);
              const tout = its.filter((it) => it.type !== "income" && !it.isCredit).reduce((s, it) => s + it.amountCents, 0);
              const tcard = its.filter((it) => it.type !== "income" && it.isCredit).reduce((s, it) => s + it.amountCents, 0);
              return (
                <button key={d} className={cls("cal-cell", d === today && "today", d === selected && "sel", its.length && "has")} onClick={() => setSel(d)}>
                  <span className="cal-day">{Number(d.slice(8))}</span>
                  <span className="cal-dots">{kinds.map((k) => dots.dot(k, k))}</span>
                  {tin > 0 && <span className="cal-amt pos" title="Entradas e recebimentos" style={{ color: vc.color("income") }}>+{formatBRL(tin).replace("R$", "").trim()}</span>}
                  {tout > 0 && <span className="cal-amt neg" title="Saídas e despesas" style={{ color: vc.color("expense") }}>−{formatBRL(tout).replace("R$", "").trim()}</span>}
                  {tcard > 0 && <span className="cal-amt cc" title="Cartão de crédito" style={{ color: vc.color("card") }}>−{formatBRL(tcard).replace("R$", "").trim()}</span>}
                </button>
              );
            })}
          </div>
        </section>
        <section className="panel cal-side">
          <header className="panel-head"><span className="panel-icon"><LuCalendarDays /></span><h3>{selected ? formatDateBR(selected) : "Selecione um dia"}</h3></header>
          {selected && list.length > 0 && (
            <div className="day-sum">
              <div><span>Receber no dia</span><b className="pos">{formatBRL(sumOf(dayIn))}</b></div>
              <div><span>Pagar no dia</span><b className="neg">{formatBRL(sumOf(dayOut))}</b></div>
              <div><span>Saldo do dia</span><b className={sumOf(dayIn) - sumOf(dayOut) < 0 ? "neg" : "pos"}>{formatBRL(sumOf(dayIn) - sumOf(dayOut))}</b></div>
            </div>
          )}
          {!selected ? <Empty title="Nenhum dia selecionado" /> : !list.length ? <Empty title="Sem movimentações neste dia" /> : (
            <ul className="day-list">{list.map((it) => (
              <li key={it.key}>
                <div className="row gap align-center"><TypeIcon it={it} /><div className="grow minw0"><div className="ellipsis">{it.description}</div><div className="small muted">{it.category}</div></div><Amount item={it} /></div>
                <div className="row between align-center"><span className="row gap align-center">{dots.dot(dots.keyOf(it))}<StatusBadge item={it} /></span><ItemActions item={it} compact /></div>
              </li>
            ))}</ul>
          )}
        </section>
      </div>

      <div className="cal-totals">
        <div className="cal-total t-in">
          <div className="ct-top"><span className="ct-icon"><LuTrendingUp /></span><span>Total a receber em {monthLabel(month).split(" ")[0].toLowerCase()}</span></div>
          <strong className="pos">{formatBRL(inTotal)}</strong>
          <Progress value={inTotal ? (inDone / inTotal) * 100 : 0} tone="ok" />
          <div className="ct-sub"><span>Recebido <b>{formatBRL(inDone)}</b></span><span>Falta <b>{formatBRL(inTotal - inDone)}</b></span></div>
        </div>
        <div className="cal-total t-out">
          <div className="ct-top"><span className="ct-icon"><LuTrendingDown /></span><span>Total a pagar em {monthLabel(month).split(" ")[0].toLowerCase()}</span></div>
          <strong className="neg">{formatBRL(outTotal)}</strong>
          <Progress value={outTotal ? (outDone / outTotal) * 100 : 0} tone="danger" />
          <div className="ct-sub"><span>Pago <b>{formatBRL(outDone)}</b></span><span>Falta <b>{formatBRL(outTotal - outDone)}</b></span></div>
        </div>
        <div className={cls("cal-total", result >= 0 ? "t-pos" : "t-neg")}>
          <div className="ct-top"><span className="ct-icon"><LuScale /></span><span>{result >= 0 ? "Sobra no mês" : "Falta no mês"}</span></div>
          <strong className={result >= 0 ? "pos" : "neg"}>{formatBRL(result)}</strong>
          <div className="ct-sub"><span>{result >= 0 ? "Você fecha o mês no positivo" : "Você fecha o mês no negativo"} (a receber − a pagar)</span></div>
        </div>
        <div className="cal-total t-bal">
          <div className="ct-top"><span className="ct-icon"><LuWallet /></span><span>{isPast ? "Saldo no fim do mês" : "Saldo previsto no fim do mês"}</span></div>
          <strong className={endBalance < 0 ? "neg" : ""}>{formatBRL(endBalance)}</strong>
          <div className="ct-sub"><span>{isPast ? "Saldo em conta no último dia" : "Saldo em conta + o que falta receber − o que falta pagar (inclui atrasados)"}</span></div>
        </div>
      </div>
      <p className="muted small">Gastos no cartão de crédito aparecem um a um, no dia da compra ou da cobrança. A fatura (a soma deles) não é contada de novo — ela fica na aba Cartões.</p>
    </div>
  );
}

/** Seletor compacto de mês (usado em Entradas e Saídas). */
export function MonthSelect({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const { y } = monthParts(month);
  const opts: string[] = [];
  for (let yy = y - 2; yy <= y + 2; yy++) for (let mm = 1; mm <= 12; mm++) opts.push(makeMonth(yy, mm));
  return (
    <div className="month-select">
      <button aria-label="Mês anterior" onClick={() => onChange(addMonths(month, -1))}><LuChevronLeft /></button>
      <select aria-label="Escolher mês" value={month} onChange={(e) => onChange(e.target.value)}>
        {opts.map((m) => { const { y: yy, m: mo } = monthParts(m); return <option key={m} value={m}>{MONTH_NAMES[mo - 1][0].toUpperCase() + MONTH_NAMES[mo - 1].slice(1)} {yy}</option>; })}
      </select>
      <button aria-label="Próximo mês" onClick={() => onChange(addMonths(month, 1))}><LuChevronRight /></button>
    </div>
  );
}

/** Troca de mês do calendário: setas, menu de meses e atalho para hoje. */
function CalMonthBar({ month, today, onChange }: { month: string; today: string; onChange: (m: string) => void }) {
  const cur = monthOf(today);
  const { y } = monthParts(month);
  const opts: string[] = [];
  for (let yy = y - 2; yy <= y + 2; yy++) for (let mm = 1; mm <= 12; mm++) opts.push(makeMonth(yy, mm));
  return (
    <div className="cal-monthbar">
      <Button size="sm" variant="ghost" icon={<LuChevronLeft />} onClick={() => onChange(addMonths(month, -1))}>{monthLabel(addMonths(month, -1)).split(" ")[0]}</Button>
      <select aria-label="Escolher mês" value={month} onChange={(e) => onChange(e.target.value)}>
        {opts.map((m) => { const { y: yy, m: mo } = monthParts(m); return <option key={m} value={m}>{MONTH_NAMES[mo - 1][0].toUpperCase() + MONTH_NAMES[mo - 1].slice(1)} {yy}</option>; })}
      </select>
      <Button size="sm" variant="ghost" onClick={() => onChange(addMonths(month, 1))}>{monthLabel(addMonths(month, 1)).split(" ")[0]} <LuChevronRight /></Button>
      {month !== cur && <Button size="sm" variant="soft" onClick={() => onChange(cur)}>Mês atual</Button>}
    </div>
  );
}
