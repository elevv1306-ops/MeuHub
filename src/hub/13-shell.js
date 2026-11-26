/* ================= Shell + roteamento ================= */
const PAGES={};
const route=()=>{const h=(location.hash||'').slice(1);if(h==='financeiro'||h.startsWith('fin-'))return{page:'financeiro',arg:null};const m=h.match(/^(cliente|proposta)-(.+)$/);if(m)return{page:m[1],arg:m[2]};return{page:PAGES[h]?h:firstTab(),arg:null}};
const firstTab=()=>(S.settings.tabs.find(t=>t.on)||{id:'inicio'}).id;
const navOf=p=>p==='cliente'?'clientes':p==='proposta'?'propostas':p;
ACT.go=el=>{closePop();const to=el.dataset.to;OPEN.slice().forEach(m=>m.close());if(location.hash==='#'+to)render();else location.hash=to};
const go=to=>{if(location.hash==='#'+to)render();else location.hash=to};
function shell(){
  document.body.insertAdjacentHTML('afterbegin',`<div class="bgline"></div><div class="shell"><header class="top" id="top"></header><main id="main"></main></div><div class="toasts" id="toasts"></div>`);
}
function brandHTML(){const s=S.settings,u=fileUrl(s.logo);const nm=(s.appName||'ELEV HUB').trim();const sp1=nm.lastIndexOf(' ');
  return `<a class="brand" href="#inicio" aria-label="${esc(nm)}"><span class="brand-mark">${u?`<img src="${esc(u)}" alt="">`:LOGO}</span><b>${sp1>0?esc(nm.slice(0,sp1))+' <span>'+esc(nm.slice(sp1+1))+'</span>':esc(nm)}</b></a>`}
const LOGO=`<svg viewBox="0 0 34 34" width="34" height="34" aria-hidden="true"><defs><linearGradient id="lg1" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><rect x="9" y="21" width="16" height="3.2" rx="1.6" fill="url(#lg1)" opacity=".7"/><rect x="9" y="15.4" width="12" height="3.2" rx="1.6" fill="url(#lg1)" opacity=".85"/><rect x="9" y="9.8" width="16" height="3.2" rx="1.6" fill="#fff"/><path d="M23.5 15.2 27 12l-.2 4.6" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/></svg>`;
function renderTop(){const r=route(),cur=navOf(r.page),s=S.settings,pr=s.profile,ph=fileUrl(pr.photo);
  const tabs=s.tabs.filter(t=>t.on).map(t=>TABS.find(x=>x.id===t.id)).filter(Boolean);
  $('#top').innerHTML=`${brandHTML()}<nav class="nav" aria-label="Navegação principal">${tabs.map(t=>`<a href="#${t.id}" class="${cur===t.id?'on':''}">${ic(t.icon,'sm')}<span>${t.label}</span></a>`).join('')}</nav>
  <div class="top-r"><span id="sync" class="sync"><i></i></span><span id="tpill"></span>
  <button class="ibtn" id="bell" data-a="bell" aria-label="Notificações">${ic('bell')}</button>
  <button class="ibtn ${cur==='ajustes'?'on':''}" data-a="go" data-to="ajustes" aria-label="Configurações">${ic('gear')}</button>
  <button class="avatar" data-a="profileMenu" aria-label="Perfil">${ph?`<img src="${esc(ph)}" alt="">`:esc(initials(pr.name||'ELEV'))}</button></div>`;
  setSync(SYNC.state,SYNC.msg);renderTimerPill();renderBell();const on=$('#top .nav a.on');if(on){const n=on.parentNode;if(n.scrollWidth>n.clientWidth)n.scrollLeft=on.offsetLeft-n.clientWidth/2+on.offsetWidth/2}}
ACT.profileMenu=el=>{const pr=S.settings.profile;popover(el,`<div style="padding:16px" class="row">${$('.avatar').outerHTML.replace('data-a="profileMenu"','')}<div class="grow"><b>${esc(pr.name||'Seu perfil')}</b><div class="muted xs ell">${esc(pr.email||'Complete seu perfil nas configurações')}</div></div></div><div class="menu" style="border-top:1px solid var(--line)"><button data-a="settingsAt" data-sec="perfil">${ic('user','sm')}Editar perfil</button><button data-a="settingsAt" data-sec="aparencia">${ic('palette','sm')}Aparência</button><button data-a="settingsAt" data-sec="dados">${ic('cloud','sm')}Dados e backup</button><hr><button data-a="themeCycle">${ic(S.settings.theme==='light'?'sun':S.settings.theme==='dark'?'moon':'auto','sm')}Tema: ${S.settings.theme==='light'?'claro':S.settings.theme==='dark'?'escuro':'automático'}</button></div>`)};
ACT.themeCycle=()=>{const o=['dark','light','auto'];S.settings.theme=o[(o.indexOf(S.settings.theme)+1)%3];save('settings');applyTheme();closePop();render()};
let lastPage='';
function render(){const r=route();if(!PAGES[r.page]){location.hash=firstTab();return}
  closePop();renderTop();const main=$('#main');const pg=PAGES[r.page];
  const key=r.page+(r.arg||'');
  // O Financeiro é um módulo próprio (React): navega internamente e não é reconstruído a cada atualização do HUB.
  if(pg.keep&&key===lastPage&&window.ElevFinance&&window.ElevFinance.isMounted()){tick();return}
  if(r.page!=='financeiro'&&window.ElevFinance)window.ElevFinance.unmount();if(key!==lastPage){main.style.animation='none';main.offsetHeight;main.style.animation='';if(lastPage)window.scrollTo({top:0})}lastPage=key;
  try{main.innerHTML=pg.render(r.arg);pg.mount&&pg.mount(r.arg)}catch(err){console.error(err);main.innerHTML=`<div class="card">${empty('alert','Algo deu errado ao abrir esta página',esc(err.message))}</div>`}
  tick()}
let pendingRender=false;
function softRender(){if(route().page==='financeiro'){renderTop();return}const a=document.activeElement;if(a&&$('#main')?.contains(a)&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)){pendingRender=true;return}if(POP){pendingRender=true;return}render()}
document.addEventListener('focusout',()=>{if(pendingRender)setTimeout(()=>{const a=document.activeElement;if(!(a&&$('#main')?.contains(a)&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))&&!POP){pendingRender=false;render()}},120)});
window.addEventListener('hashchange',render);
window.addEventListener('storage',e=>{if(e.key===LS&&!SYNC.db){loadLocal();applyTheme();softRender();refreshTimers()}});
const phead=(kicker,title,acts='',sub='')=>`<div class="phead"><div><div class="kicker">${kicker}</div><h1>${title}</h1>${sub?`<p class="muted" style="margin-top:6px">${sub}</p>`:''}</div><div class="acts">${acts}</div></div>`;
