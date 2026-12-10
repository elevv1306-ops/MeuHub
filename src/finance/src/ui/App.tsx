import React, { useEffect, useRef, useState } from "react";
import { LuSettings, LuPlus, LuChevronLeft, LuChevronRight, LuCloud, LuHardDrive, LuLoader, LuTriangleAlert, LuCloudOff, LuLayoutDashboard, LuListOrdered, LuRepeat, LuLayers, LuCreditCard, LuTarget, LuCalendarDays, LuChartPie, LuLayoutGrid, LuTrendingUp, LuTrendingDown, LuFlaskConical, LuCheck, LuWallet } from "./icons";
import { AppProvider, useApp } from "./state";
import { Button, Segmented, Toasts, cls } from "./components";
import { ModalHost } from "./forms";
import { Dashboard } from "./dashboard";
import { HistoryPage, RecurringPage, InstallmentsPage, CardsPage, GoalsPage } from "./pages";
import { CalendarPage } from "./calendar";
import { ReportsPage } from "./reports";
import { FlowPage } from "./flows";
import { NavEditor, EditLayoutBar, resolveNav } from "./layout";
import { SortMenu } from "./sort";
import { mergeData } from "../core/storage";
import { addMonths, monthLabel, monthOf, MONTH_NAMES, makeMonth, monthParts } from "../core/dates";

const ROUTES = [
  { id: "dashboard", label: "Dashboard", icon: <LuLayoutDashboard /> },
  { id: "entradas", label: "Entradas", icon: <LuTrendingUp /> },
  { id: "saidas", label: "Saídas", icon: <LuTrendingDown /> },
  { id: "lancamentos", label: "Lançamentos", icon: <LuListOrdered /> },
  { id: "fixas", label: "Contas fixas", icon: <LuRepeat /> },
  { id: "parcelamentos", label: "Parcelamentos", icon: <LuLayers /> },
  { id: "cartoes", label: "Cartões", icon: <LuCreditCard /> },
  { id: "metas", label: "Metas", icon: <LuTarget /> },
  { id: "calendario", label: "Calendário", icon: <LuCalendarDays /> },
  { id: "relatorios", label: "Relatórios", icon: <LuChartPie /> },
] as const;
type Route = (typeof ROUTES)[number]["id"];
/** Relatórios saiu do menu: agora é uma visualização dentro do Dashboard (#fin-relatorios continua funcionando). */
const MENU_ROUTES = ROUTES.filter((r) => r.id !== "relatorios");

/** Rotas internas da aba Financeiro: #financeiro (Dashboard) e #fin-<aba>. */
export const finHref = (id: string) => (id === "dashboard" ? "#financeiro" : `#fin-${id}`);
function readRoute(): Route {
  const h = location.hash.replace("#", "");
  const id = h.startsWith("fin-") ? h.slice(4) : "dashboard";
  return (ROUTES.some((r) => r.id === id) ? id : "dashboard") as Route;
}
function useRoute(): Route {
  const [r, setR] = useState<Route>(readRoute);
  useEffect(() => { const f = () => { const h = location.hash.replace("#", ""); if (h !== "financeiro" && !h.startsWith("fin-")) return; setR(readRoute()); window.scrollTo({ top: 0 }); }; window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  return r;
}

function MonthPicker() {
  const { month, setMonth, today } = useApp();
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(monthParts(month).y);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    setYear(monthParts(month).y);
    const f = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", f);
    return () => document.removeEventListener("mousedown", f);
  }, [open]);
  const cur = monthOf(today);
  return (
    <div className="month-picker" ref={ref}>
      <Button variant="ghost" size="sm" icon={<LuChevronLeft />} onClick={() => setMonth(addMonths(month, -1))} aria-label="Mês anterior" />
      <button className="month-label" onClick={() => setOpen(!open)}>{monthLabel(month)}</button>
      <Button variant="ghost" size="sm" icon={<LuChevronRight />} onClick={() => setMonth(addMonths(month, 1))} aria-label="Próximo mês" />
      {month !== cur && <button className="link small today-link" onClick={() => setMonth(cur)}>Hoje</button>}
      {open && (
        <div className="popover">
          <div className="row between align-center"><Button size="xs" variant="ghost" icon={<LuChevronLeft />} onClick={() => setYear(year - 1)} /><strong>{year}</strong><Button size="xs" variant="ghost" icon={<LuChevronRight />} onClick={() => setYear(year + 1)} /></div>
          <div className="months-grid">
            {MONTH_NAMES.map((n, i) => {
              const mk = makeMonth(year, i + 1);
              return <button key={n} className={cls(mk === month && "on", mk === cur && "cur")} onClick={() => { setMonth(mk); setOpen(false); }}>{n.slice(0, 3)}</button>;
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function SaveChip() {
  const { status, demo, open } = useApp();
  let icon: React.ReactNode, text: string, tone = "";
  if (demo) { icon = <LuFlaskConical />; text = "Demonstração · não salva"; tone = "warn"; }
  else if (status.mode === "connecting") { icon = <LuLoader className="spin" />; text = "Conectando…"; }
  else if (status.save === "saving") { icon = <LuLoader className="spin" />; text = "Salvando…"; }
  else if (status.save === "error") { icon = <LuTriangleAlert />; text = "Erro ao salvar"; tone = "danger"; }
  else if (status.save === "offline") { icon = <LuCloudOff />; text = "Sem conexão"; tone = "warn"; }
  else if (status.save === "readonly") { icon = <LuTriangleAlert />; text = "Somente leitura"; tone = "warn"; }
  else if (status.mode === "cloud" || status.mode === "gist") { icon = <LuCloud />; text = "Salvo e sincronizado"; tone = "ok"; }
  else if (status.mode === "local") { icon = <LuHardDrive />; text = "Salvo no navegador"; tone = "ok"; }
  else { icon = <LuTriangleAlert />; text = "Não está salvando"; tone = "danger"; }
  return <button className={cls("save-chip", tone && `t-${tone}`)} title={status.message} onClick={() => open({ kind: "settings", tab: "dados" })}>{icon}<span>{text}</span></button>;
}

function Header() {
  const { view, setView, open, editLayout, setEditLayout } = useApp();
  return (
    <div className="phead fin-head">
      <div>
        <div className="kicker"><LuWallet /><span>Finanças pessoais e da agência</span></div>
        <h1>Financeiro</h1>
      </div>
      <div className="acts fin-acts">
        <Segmented value={view} onChange={setView} options={[{ value: "pessoal", label: "Pessoal" }, { value: "elev", label: "Criô" }, { value: "geral", label: "Visão geral" }]} />
        <MonthPicker />
        <div className="fin-tools">
          <SaveChip />
          <SortMenu />
          <Button variant="ghost" icon={<LuLayoutGrid />} aria-label="Personalizar layout" title="Personalizar layout" className={cls("layout-btn", editLayout && "btn-active")} onClick={() => setEditLayout(!editLayout)}><span className="layout-btn-t">Personalizar</span></Button>
          <Button variant="ghost" icon={<LuSettings />} aria-label="Configurações do Financeiro" title="Configurações do Financeiro" onClick={() => open({ kind: "settings" })} />
          <Button variant="primary" icon={<LuPlus />} className="new-btn" onClick={() => open({ kind: "new" })}>Novo lançamento</Button>
        </div>
      </div>
    </div>
  );
}

/** Grupos do menu: as telas continuam as mesmas (mesmos endereços #fin-…); o menu só as agrupa.
 *  A ordem, os nomes e as telas ocultas salvos em Editar layout continuam valendo. Nada é gravado aqui. */
const NAV_GROUPS: { id: string; label: string | null; icon: React.ReactNode; members: { id: Route; sub?: string }[] }[] = [
  { id: "lanc", label: null, icon: <LuListOrdered />, members: [{ id: "lancamentos", sub: "Todos" }, { id: "entradas" }, { id: "saidas" }] },
  { id: "contas", label: "Contas", icon: <LuRepeat />, members: [{ id: "fixas" }, { id: "parcelamentos" }, { id: "cartoes" }] },
];
const groupOf = (id: string) => NAV_GROUPS.find((g) => g.members.some((m) => m.id === id));

function Nav({ route: r0 }: { route: Route }) {
  let route = r0;
  const { data, editLayout } = useApp();
  if (editLayout) return <NavEditor routes={MENU_ROUTES} />;
  const all = resolveNav(MENU_ROUTES, data.settings.layout);
  if (route === "relatorios") route = "dashboard";
  const visible = (id: string) => { const r = all.find((x) => x.id === id); return !!r && (!r.hidden || r.id === route); };
  const items: { key: string; href: string; label: string; icon: React.ReactNode; on: boolean }[] = [];
  const done = new Set<string>();
  for (const r of all) {
    const g = groupOf(r.id);
    if (!g) { if (visible(r.id)) items.push({ key: r.id, href: finHref(r.id), label: r.label, icon: r.icon, on: route === r.id }); continue; }
    if (done.has(g.id)) continue;
    done.add(g.id);
    const members = g.members.filter((m) => visible(m.id));
    if (!members.length) continue;
    const label = g.label ?? (all.find((x) => x.id === g.members[0].id)?.label || "Lançamentos");
    items.push({ key: g.id, href: finHref(members[0].id), label, icon: g.icon, on: members.some((m) => m.id === route) });
  }
  return (
    <nav className="fin-nav" aria-label="Seções do Financeiro">
      {items.map((it) => <a key={it.key} href={it.href} className={cls(it.on && "on")}>{it.icon}<span>{it.label}</span></a>)}
    </nav>
  );
}

/** Escolha secundária dentro de um grupo (ex.: Todos · Entradas · Saídas). */
function SubNav({ route }: { route: Route }) {
  const { data, editLayout } = useApp();
  const g = groupOf(route);
  if (editLayout || !g) return null;
  const all = resolveNav(ROUTES, data.settings.layout);
  const members = g.members.map((m) => ({ ...m, r: all.find((x) => x.id === m.id)! })).filter((m) => m.r && (!m.r.hidden || m.id === route));
  if (members.length < 2) return null;
  return (
    <div className="fin-subnav seg" role="tablist" aria-label="Visualização">
      {members.map((m) => <a key={m.id} role="tab" aria-selected={route === m.id} href={finHref(m.id)} className={cls(route === m.id && "on")}>{m.r.icon}<span>{m.sub || m.r.label}</span></a>)}
    </div>
  );
}

/** Dashboard com a alternância discreta Dashboard | Relatórios. Os dois usam o perfil e o mês escolhidos no topo. */
function DashHost({ reports }: { reports: boolean }) {
  const { editLayout } = useApp();
  return (
    <>
      {!editLayout && <div className="dash-switch seg seg-sm" role="tablist" aria-label="Visualização do Dashboard">
        <a role="tab" aria-selected={!reports} href="#financeiro" className={cls(!reports && "on")}><LuLayoutDashboard /><span>Dashboard</span></a>
        <a role="tab" aria-selected={reports} href="#fin-relatorios" className={cls(reports && "on")}><LuChartPie /><span>Relatórios</span></a>
      </div>}
      {reports && !editLayout ? <ReportsPage /> : <Dashboard />}
    </>
  );
}

/** Dados que ficaram só no navegador (versão anterior/sem conexão) → oferece trazer para o banco sincronizado. */
function LocalMigrationBar() {
  const { ready, demo, status, store, data, replaceAll } = useApp();
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem("elev-finance:migrated") === "1"; } catch { return false; } });
  if (!ready || demo || hidden || status.mode !== "cloud" || !store?.localHasData) return null;
  const local = store.readLocalBackup();
  if (!local) return null;
  const r = mergeData(data, local);
  if (!r.added) return null;
  const done = () => { try { localStorage.setItem("elev-finance:migrated", "1"); } catch { /* ignora */ } setHidden(true); };
  return (
    <div className="info-bar"><LuHardDrive /> <span className="grow">Encontrei {r.added} registros salvos só neste navegador. Quer levá-los para o armazenamento sincronizado? Nada que já está sincronizado será alterado.</span>
      <button className="link" onClick={() => { replaceAll(r.data, `${r.added} registros enviados para o armazenamento sincronizado`); done(); }}>Trazer</button>
      <button className="link muted" onClick={done}>Agora não</button></div>
  );
}

function Shell() {
  const { ready, demo, setDemo, open, status } = useApp();
  const route = useRoute();
  return (
    <div className="fin-app">
      <Header />
      <Nav route={route} />
      <SubNav route={route} />
      <EditLayoutBar onDashboard={route === "dashboard"} />
      {demo && <div className="demo-bar"><LuFlaskConical /> Modo demonstração: dados de exemplo, isolados e não salvos. <button className="link" onClick={() => setDemo(false)}>Sair</button></div>}
      {status.mode === "local" && !demo && <div className="info-bar"><LuHardDrive /> <span className="grow">Salvando apenas neste navegador. Abra o HUB pelo claude.ai com a sua conta para sincronizar entre computador e celular.</span> <button className="link" onClick={() => open({ kind: "settings", tab: "dados" })}>Detalhes</button></div>}
      <LocalMigrationBar />
      {status.mode === "memory" && <div className="info-bar danger"><LuTriangleAlert /> Nenhum armazenamento disponível: os dados serão perdidos ao fechar. Exporte um backup.</div>}
      <section className="fin-main" key={route}>
        {!ready ? <div className="loading"><LuLoader className="spin" /> <span>Carregando seus dados com segurança…</span></div> :
          route === "dashboard" || route === "relatorios" ? <DashHost reports={route === "relatorios"} /> : route === "entradas" ? <FlowPage kind="income" /> : route === "saidas" ? <FlowPage kind="expense" /> : route === "lancamentos" ? <HistoryPage /> : route === "fixas" ? <RecurringPage /> :
          route === "parcelamentos" ? <InstallmentsPage /> : route === "cartoes" ? <CardsPage /> : route === "metas" ? <GoalsPage /> :
          <CalendarPage />}
      </section>
      <p className="fin-foot muted small">Valores em R$ · {status.mode === "cloud" ? "dados na área privada da sua conta · sincronizado entre dispositivos" : status.mode === "gist" ? "dados no seu Gist do GitHub" : status.mode === "local" ? "dados neste navegador" : ""}</p>
      <button className="fab" aria-label="Novo lançamento" onClick={() => open({ kind: "new" })}><LuPlus /></button>
      {ready && <ModalHost />}
      <Toasts />
      {void LuCheck}
    </div>
  );
}

export function App() {
  return <AppProvider><Shell /></AppProvider>;
}
