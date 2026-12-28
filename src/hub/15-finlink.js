/* ================= Vínculo com o Financeiro (ELEV FINANCE integrado) =================
   Os dados financeiros têm uma única fonte: o módulo Financeiro. As outras abas só leem.
   Mensalidades: cada cliente é ligado à receita recorrente correspondente (pela origem/nome, ou escolha manual),
   então o valor e o dia de pagamento não são cadastrados duas vezes. */
const FIN=()=>window.ElevFinance&&window.ElevFinance.ready?window.ElevFinance:null;
const normName=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/&/g,' e ').replace(/[^a-z0-9]+/g,' ').trim();
const cents=v=>(v||0)/100;
const fmtC=c=>brl(cents(c));
function finIncomeRecs(){const F=FIN();return F?Object.values(F.data().recurring||{}).filter(r=>r.kind==='income'):[]}
const recActive=(r,mk=today().slice(0,7))=>!r.endDate||r.endDate.slice(0,7)>=mk;
/** Receita recorrente do Financeiro ligada ao cliente (ou null). */
function finRecFor(c){if(!c||c.finRec==='none')return null;const F=FIN();if(!F)return null;const all=F.data().recurring||{};
  const direct=all[c.finRec];
  if(direct&&direct.kind==='income'&&(!direct.clientId||direct.clientId===c.id))return direct;
  const owned=finIncomeRecs().filter(r=>r.clientId===c.id);
  if(owned.length)return owned.find(r=>!r.endDate)||owned[0];
  if(c.finRec)return null;
  const n=normName(c.name);if(!n)return null;
  const taken=new Set(S.clients.filter(x=>x!==c&&x.finRec&&x.finRec!=='none').map(x=>x.finRec));
  const cand=finIncomeRecs().filter(r=>!r.clientId&&!taken.has(r.id)&&(normName(r.origin)===n||(!r.origin&&normName(r.description).startsWith(n+' '))));
  return cand.length===1?cand[0]:null}
/** Cliente dono de uma receita do Financeiro (pela ligação ou pela origem). */
function clientForFin(origin,recId){if(recId){const c=S.clients.find(c=>{const r=finRecFor(c);return r&&r.id===recId});if(c)return c}const n=normName(origin);return n?S.clients.find(c=>normName(c.name)===n)||null:null}
/** Mensalidade contratada (R$) — do Financeiro quando ligado, senão o valor cadastrado no cliente. */
function feeOf(c){const r=finRecFor(c);if(r){const F=FIN();const mk=today().slice(0,7);const from=r.startDate.slice(0,7);return cents(F.engine.valueAt(r,mk<from?from:mk))}return c?.fee??null}
function payDayOf(c){const r=finRecFor(c);return r?r.dueDay:c?.payDay??null}
/** Receita prevista do cliente no mês (R$), respeitando início, fim e valor específico do mês. */
function revenueOf(c,mk){const r=finRecFor(c);if(r){const from=r.startDate.slice(0,7);if(mk<from||(r.endDate&&r.endDate.slice(0,7)<mk))return 0;const o=(r.occurrences||{})[mk]||{};if(o.skipped)return 0;return cents(o.amountCents??FIN().engine.valueAt(r,mk))}
  return isBilledHub(c)?c.fee:0}
const isBilledHub=c=>c&&!c.free&&c.status==='ativo'&&c.fee>0;
/** Ocorrências financeiras do cliente (receitas ligadas + lançamentos com a mesma origem). */
function finItemsOfClient(c,a,b){const F=FIN();if(!F||!c)return[];const r=finRecFor(c);const n=normName(c.name);
  return F.items(b).filter(it=>it.date>=a&&it.date<=b&&it.type==='income'&&((r&&it.source==='rec'&&it.refId===r.id)||(it.source!=='rec'&&normName(it.origin)===n))).sort((x,y)=>y.date.localeCompare(x.date))}
/** Custos da agência no mês (R$): valor informado em Configurações ou, sem ele, despesas do perfil Criô no Financeiro. */
function agencyCosts(mk){const f=S.settings.costs.fixed;if(f!=null)return{v:f,src:'config'};const F=FIN();if(!F)return{v:null,src:'none'};
  const m=F.monthMetrics('elev',mk);return{v:cents(m.expenseTotal),src:'fin'}}
/** Itens do Financeiro para calendário/alertas: receitas, despesas a pagar (fora do cartão) e faturas. */
function finDueItems(a,b){const F=FIN();if(!F)return[];return F.items(b).filter(it=>it.date>=a&&it.date<=b&&it.type!=='transfer'&&!it.pre&&(it.type==='income'||it.type==='invoice'||(it.type==='expense'&&!it.isCredit)))}
const finState=it=>{if(it.status==='paid')return'paid';return it.date<today()?'late':'open'};
const finTag=it=>{const s=finState(it),inc=it.type==='income';return s==='paid'?`<span class="tag g">${inc?'Recebido':'Pago'}</span>`:s==='late'?`<span class="tag r">Atrasado</span>`:`<span class="tag">${inc?'A receber':'A pagar'}</span>`};
