/* ================= PERSONALIZAR LAYOUT — todas as páginas (mesmo padrão do Financeiro) =================
   Cada página tem seus próprios blocos e preferências (S.layout.pages[página]; o Início continua em S.layout.home).
   O modo só liga pelo botão "Personalizar" e desliga em "Concluir". Enquanto ele está ligado, o conteúdo dos blocos
   fica inerte (nada é clicado ou arrastado sem querer — no Conteúdos, nenhum cartão do Trello se move).
   Blocos essenciais não podem ser ocultados. Grade de 12 colunas, com largura mínima por bloco; no celular os
   blocos ocupam a largura toda, na ordem escolhida. Tudo é salvo e sincronizado como qualquer dado do HUB. */
const LY={edit:null,drag:null};
const LY_SPANS=[3,4,5,6,7,8,9,12];
const LY_PAGES={inicio:'Início',conteudos:'Conteúdos',calendario:'Calendário',clientes:'Clientes',propostas:'Propostas',horas:'Horas'};
const LY_DEF={
  inicio:()=>defaults().layout.home.map(b=>({id:b.id,title:HOME_BLOCKS[b.id],span:b.span,min:4})),
  conteudos:()=>[{id:'filters',title:'Busca e filtros',span:12,min:6},{id:'board',title:'Quadro de conteúdos',span:12,min:8,essential:true}],
  calendario:()=>[{id:'side',title:'Minicalendário e filtros',span:3,min:3},{id:'main',title:'Calendário',span:9,min:6,essential:true}],
  clientes:()=>[{id:'stats',title:'Indicadores',span:12,min:6},{id:'filters',title:'Busca e filtros',span:12,min:6},{id:'list',title:'Clientes',span:12,min:6,essential:true}],
  propostas:()=>[{id:'hero',title:'Valor em negociação',span:4,min:3},{id:'stats',title:'Indicadores',span:8,min:5},{id:'filters',title:'Filtro por status',span:12,min:6},{id:'list',title:'Propostas',span:12,min:6,essential:true}],
  horas:()=>[{id:'timer',title:'Sessão de trabalho',span:7,min:5,essential:true},{id:'kpis',title:'Resumo de horas',span:5,min:4},{id:'chart',title:'Últimos 14 dias',span:8,min:5},{id:'split',title:'Por atividade e cliente',span:4,min:3},{id:'ret',title:'Retorno por hora',span:5,min:4},{id:'rent',title:'Rentabilidade por cliente',span:7,min:5},{id:'hist',title:'Histórico de trabalho',span:12,min:8,essential:true}],
};
/* Abas internas que podem ser reordenadas/ocultadas (pelo menos uma fica visível). */
const LY_TABS={
  conteudos:[{id:'trello',label:'Trello'},{id:'kanban',label:'Kanban'},{id:'list',label:'Lista'},{id:'hist',label:'Publicados'}],
  calendario:[{id:'month',label:'Mês'},{id:'week',label:'Semana'},{id:'day',label:'Dia'}],
  clientes:[{id:'cards',label:'Cards'},{id:'list',label:'Lista'}],
};
function lyStore(page){if(page==='inicio')return S.layout.home;if(!S.layout.pages)S.layout.pages={};return S.layout.pages[page]||[]}
function lyPut(page,list){const clean=list.map(b=>({id:b.id,span:b.span,on:b.on!==false,...(b.h&&b.h!=='md'?{h:b.h}:{})}));if(page==='inicio')S.layout.home=clean;else{if(!S.layout.pages)S.layout.pages={};S.layout.pages[page]=clean}save('layout')}
/** Lista resolvida: preferências salvas + blocos novos no fim, sempre dentro dos limites de cada bloco. */
function lyList(page){const defs=LY_DEF[page]();const saved=lyStore(page)||[];const out=[];
  for(const s of saved){const d=defs.find(x=>x.id===s.id);if(!d||out.some(o=>o.id===s.id))continue;const span=LY_SPANS.includes(s.span)?Math.max(d.min,s.span):d.span;out.push({...d,span,on:d.essential?true:s.on!==false,h:['sm','md','lg'].includes(s.h)?s.h:'md'})}
  for(const d of defs)if(!out.some(o=>o.id===d.id))out.push({...d,on:true,h:'md'});return out}
function lyTabs(page){const defs=LY_TABS[page]||[];const saved=(S.layout.tabs&&S.layout.tabs[page])||[];const out=[];
  for(const s of saved){const d=defs.find(x=>x.id===s.id);if(d&&!out.some(o=>o.id===d.id))out.push({...d,on:s.on!==false})}
  for(const d of defs)if(!out.some(o=>o.id===d.id))out.push({...d,on:true});if(!out.some(t=>t.on))out[0].on=true;return out}
/** Abas visíveis, na ordem escolhida. A aba atual continua acessível mesmo se ocultada. */
const lyTabsOn=(page,cur)=>lyTabs(page).filter(t=>t.on||t.id===cur);
const lyFirstTab=page=>(lyTabs(page).find(t=>t.on)||{}).id;
/** Botão que liga o modo (nunca liga sozinho). */
const lyBtn=page=>LY.edit===page?'':`<button class="btn ghost" data-a="lyEdit" data-p="${page}" title="Personalizar layout desta página">${ic('layout','sm')}<span class="hide-sm">Personalizar</span></button>`;
/** Grade de blocos da página. map = {id: () => html}. */
function lyGrid(page,map,cls=''){const L=lyList(page);const ed=LY.edit===page;const vis=L.filter(b=>b.on&&map[b.id]);
  return `${ed?lyBar(page):''}<div class="grid ly-grid ${cls} ${ed?'ly-editing':''}" data-ly="${page}">${vis.map((b,i)=>{const html=map[b.id]();
    return `<section class="lyb s${b.span} ly-h-${b.h} ${ed?'editing':''}" data-lyb="${b.id}">${ed?lyTools(page,b,i,vis.length):''}<div class="lyb-in">${html}</div></section>`}).join('')||`<div class="card s12">${empty('layout','Todos os blocos estão ocultos','Use “Personalizar” para exibir os blocos.')}</div>`}</div>`}
function lyTools(page,b,i,n){const spans=LY_SPANS.filter(v=>v>=b.min);const si=spans.indexOf(b.span);
  return `<div class="ly-tools"><span class="ly-title" data-ly-grip="${b.id}" title="Arraste para mudar de lugar">${ic('grip','sm')}${esc(b.title)}</span><div class="ly-row">
   <span class="ly-group" title="Posição"><button data-a="lyMove" data-p="${page}" data-id="${b.id}" data-d="-1" ${i===0?'disabled':''} aria-label="Mover para trás">${ic('cl','sm')}</button><button data-a="lyMove" data-p="${page}" data-id="${b.id}" data-d="1" ${i===n-1?'disabled':''} aria-label="Mover para frente">${ic('cr','sm')}</button></span>
   <span class="ly-group ly-w" title="Largura (no celular os blocos usam a largura toda)"><button data-a="lySpan" data-p="${page}" data-id="${b.id}" data-v="${spans[Math.max(0,si-1)]}" ${si<=0?'disabled':''} aria-label="Diminuir largura">${ic('minus','sm')}</button><span class="ly-val">${Math.round(b.span/12*100)}%</span><button data-a="lySpan" data-p="${page}" data-id="${b.id}" data-v="${spans[Math.min(spans.length-1,si+1)]}" ${si>=spans.length-1?'disabled':''} aria-label="Aumentar largura">${ic('plus','sm')}</button></span>
   <span class="ly-group" title="Altura">${[['sm','P','Altura pequena (rolagem interna)'],['md','M','Altura natural'],['lg','G','Altura grande']].map(([v,l,t])=>`<button class="${b.h===v?'on':''}" data-a="lyH" data-p="${page}" data-id="${b.id}" data-v="${v}" title="${t}" aria-label="${t}">${l}</button>`).join('')}</span>
   ${b.essential?`<span class="ly-group" title="Bloco essencial: não pode ser ocultado"><button disabled aria-label="Bloco essencial">${ic('lock','sm')}</button></span>`:`<span class="ly-group"><button data-a="lyHide" data-p="${page}" data-id="${b.id}" title="Ocultar" aria-label="Ocultar bloco">${ic('eyeoff','sm')}</button></span>`}</div></div>`}
function lyBar(page){const hidden=lyList(page).filter(b=>!b.on);const tabs=LY_TABS[page]?lyTabs(page):null;
  const hint=page==='conteudos'?'Isto muda só a aparência desta página no HUB. Listas e cartões do Trello não são movidos.':'Arraste pela alça ou use as setas, ajuste largura e altura e oculte o que não usar. As mudanças são salvas e sincronizadas automaticamente.';
  return `<div class="ly-bar"><div class="ly-bar-main"><span class="ly-bar-icon">${ic('layout')}</span><div class="grow" style="min-width:0"><b>Personalizar layout · ${LY_PAGES[page]}</b><p class="muted small">${hint}</p></div>
   <button class="btn sm ghost" data-a="lyReset" data-p="${page}">${ic('refresh','sm')}Restaurar padrão</button><button class="btn sm pri" data-a="lyDone">${ic('check','sm')}Concluir</button></div>
   ${hidden.length?`<div class="ly-hidden"><span class="small muted">Blocos ocultos:</span>${hidden.map(b=>`<button class="chip" data-a="lyShow" data-p="${page}" data-id="${b.id}">${ic('eye','sm')}${esc(b.title)}</button>`).join('')}</div>`:''}
   ${tabs?`<div class="ly-hidden"><span class="small muted">Abas:</span>${tabs.map((t,i)=>`<span class="ly-tab ${t.on?'':'off'}"><button data-a="lyTabMove" data-p="${page}" data-i="${i}" data-d="-1" ${i===0?'disabled':''} aria-label="Mover ${esc(t.label)} para a esquerda">${ic('cl','sm')}</button><b>${esc(t.label)}</b><button data-a="lyTabMove" data-p="${page}" data-i="${i}" data-d="1" ${i===tabs.length-1?'disabled':''} aria-label="Mover ${esc(t.label)} para a direita">${ic('cr','sm')}</button><button data-a="lyTabOn" data-p="${page}" data-i="${i}" title="${t.on?'Ocultar aba':'Mostrar aba'}" aria-label="${t.on?'Ocultar':'Mostrar'} ${esc(t.label)}">${ic(t.on?'eye':'eyeoff','sm')}</button></span>`).join('')}</div>`:''}</div>`}
const lyPatch=(page,id,patch)=>{const L=lyList(page).map(b=>b.id===id?{...b,...patch}:b);lyPut(page,L);render()};
ACT.lyEdit=el=>{LY.edit=el.dataset.p;render();window.scrollTo({top:0,behavior:'smooth'})};
ACT.lyDone=()=>{LY.edit=null;render();toast('Layout salvo')};
ACT.lySpan=el=>lyPatch(el.dataset.p,el.dataset.id,{span:+el.dataset.v});
ACT.lyH=el=>lyPatch(el.dataset.p,el.dataset.id,{h:el.dataset.v});
ACT.lyHide=el=>lyPatch(el.dataset.p,el.dataset.id,{on:false});
ACT.lyShow=el=>lyPatch(el.dataset.p,el.dataset.id,{on:true});
ACT.lyMove=el=>{const page=el.dataset.p,L=lyList(page),vis=L.filter(b=>b.on);const vi=vis.findIndex(b=>b.id===el.dataset.id),to=vis[vi+ +el.dataset.d];if(!to)return;
  const a=L.findIndex(b=>b.id===el.dataset.id),b=L.findIndex(x=>x.id===to.id);const [it]=L.splice(a,1);L.splice(b,0,it);lyPut(page,L);render()};
ACT.lyReset=async el=>{const page=el.dataset.p;if(!await confirmDlg('Restaurar o layout de '+LY_PAGES[page]+'?','Ordem, tamanhos, blocos e abas desta página voltam ao padrão. As outras páginas e todos os dados ficam como estão.',{ok:'Restaurar',danger:false}))return;
  if(page==='inicio')S.layout.home=defaults().layout.home;else if(S.layout.pages)delete S.layout.pages[page];if(S.layout.tabs)delete S.layout.tabs[page];save('layout');render();toast('Layout de '+LY_PAGES[page]+' restaurado')};
ACT.lyTabMove=el=>{const page=el.dataset.p,t=lyTabs(page),i=+el.dataset.i,j=i+ +el.dataset.d;if(j<0||j>=t.length)return;[t[i],t[j]]=[t[j],t[i]];lySaveTabs(page,t)};
ACT.lyTabOn=el=>{const page=el.dataset.p,t=lyTabs(page),i=+el.dataset.i;t[i].on=!t[i].on;if(!t.some(x=>x.on)){t[i].on=true;toast('Mantenha pelo menos uma aba visível.','err');return}lySaveTabs(page,t)};
function lySaveTabs(page,t){if(!S.layout.tabs)S.layout.tabs={};S.layout.tabs[page]=t.map(x=>({id:x.id,on:x.on}));save('layout');render()}
/* Arrastar pela alça (mouse e toque), como no Financeiro. */
document.addEventListener('pointerdown',e=>{const g=e.target.closest('[data-ly-grip]');if(!g||!LY.edit)return;e.preventDefault();LY.drag={id:g.dataset.lyGrip,page:LY.edit,over:null};g.closest('.lyb').classList.add('ly-dragging');try{g.setPointerCapture(e.pointerId)}catch(_){}});
document.addEventListener('pointermove',e=>{if(!LY.drag)return;const el=document.elementFromPoint(e.clientX,e.clientY);const t=el&&el.closest('[data-lyb]');const id=t&&t.closest(`[data-ly="${LY.drag.page}"]`)?t.dataset.lyb:null;
  if(id!==LY.drag.over){$$('.lyb.ly-target').forEach(x=>x.classList.remove('ly-target'));LY.drag.over=id&&id!==LY.drag.id?id:null;if(LY.drag.over)$(`[data-lyb="${LY.drag.over}"]`).classList.add('ly-target')}});
document.addEventListener('pointerup',()=>{const d=LY.drag;if(!d)return;LY.drag=null;$$('.ly-dragging,.ly-target').forEach(x=>x.classList.remove('ly-dragging','ly-target'));
  if(d.over){const L=lyList(d.page);const a=L.findIndex(b=>b.id===d.id),b=L.findIndex(x=>x.id===d.over);const [it]=L.splice(a,1);L.splice(b,0,it);lyPut(d.page,L);render()}});
document.addEventListener('pointercancel',()=>{if(LY.drag){LY.drag=null;$$('.ly-dragging,.ly-target').forEach(x=>x.classList.remove('ly-dragging','ly-target'))}});
window.addEventListener('hashchange',()=>{if(LY.edit&&route().page!==LY.edit)LY.edit=null});
