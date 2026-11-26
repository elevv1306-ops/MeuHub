// Ponte entre o módulo financeiro (React) e o restante do ELEV HUB.
// Um único Store e um único estado de dados por sessão: a interface pode ser montada e desmontada
// ao entrar e sair da aba Financeiro sem recarregar nada, e as outras abas leem os mesmos dados.
import type { AppData, ProfileView } from "../core/types";
import { emptyData } from "../core/types";
import { Store, type StorageStatus } from "../core/storage";
import { type MonthKey, monthOf, todayISO } from "../core/dates";

export interface HubTheme { primary: string; palette: string[]; anim: boolean; compact: boolean }

const DEFAULT_PALETTE = ["#34E89E", "#5CC8FF", "#FFB547", "#C4A6FF", "#FF6B5E", "#7CFFC4", "#FF8A3D", "#9AA8A1", "#B8F25A", "#2F8F6A"];

type Fn = () => void;

export const bridge = {
  store: null as Store | null,
  data: emptyData() as AppData,
  ready: false,
  status: { mode: "connecting", save: "idle", lastSavedAt: null, lastSyncAt: null, message: "Conectando…", verified: false } as StorageStatus,
  theme: { primary: DEFAULT_PALETTE[0], palette: DEFAULT_PALETTE, anim: true, compact: false } as HubTheme,
  // preferências da sessão (mantidas ao sair e voltar para a aba)
  view: null as ProfileView | null,
  month: monthOf(todayISO()) as MonthKey,
  version: 0,
  private_: { p: null as Promise<void> | null, ui: new Set<Fn>(), hub: new Set<Fn>(), hubTimer: 0 as any },

  init(): Promise<void> {
    if (this.private_.p) return this.private_.p;
    const store = new Store((s) => { this.status = s; this.emitUI(); }, (remote) => { this.data = remote; this.changed(); });
    this.store = store;
    window.addEventListener("beforeunload", (e) => { if (store.hasUnsaved()) e.preventDefault(); });
    this.private_.p = store.init().then((d) => {
      this.data = d;
      if (!this.view) this.view = d.settings.defaultProfile || "geral";
      this.ready = true;
      this.changed();
    });
    return this.private_.p;
  },
  /** Novo estado salvo pela interface financeira. */
  setData(d: AppData) { this.data = d; this.changed(); },
  changed() { this.version++; this.emitUI(); this.emitHub(); },
  emitUI() { for (const f of this.private_.ui) f(); },
  emitHub() {
    clearTimeout(this.private_.hubTimer);
    this.private_.hubTimer = setTimeout(() => { for (const f of this.private_.hub) { try { f(); } catch (e) { console.warn(e); } } }, 120);
  },
  onUI(f: Fn) { this.private_.ui.add(f); return () => { this.private_.ui.delete(f); }; },
  onHub(f: Fn) { this.private_.hub.add(f); return () => { this.private_.hub.delete(f); }; },
  setTheme(t: Partial<HubTheme>) { this.theme = { ...this.theme, ...t }; this.emitUI(); },
};
