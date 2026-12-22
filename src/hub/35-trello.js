/* ================= TRELLO — espelho fiel em Conteúdos =================
   Conexão própria do HUB com a API do Trello (funciona no GitHub Pages).
   Segurança: a chave de API e o token ficam só neste navegador (localStorage), nunca no código, no repositório,
   no backup ou na sincronização. As chamadas vão para api.trello.com com o cabeçalho Authorization (OAuth);
   imagens protegidas são baixadas com esse cabeçalho e exibidas como blob — o token nunca vai para um <img src>.
   O Secret do Trello nunca é usado. Desconectar só esquece o token aqui: nada é apagado no Trello. */
const TR_LS='criohub:trello',TR_BOARD_LS='criohub:trello:board',TR_CACHE_LS='criohub:trello:cache:';
const TR={cfg:null,boards:null,board:null,sync:{state:'idle',at:0,err:''},lastAct:'',busy:null,imgs:new Map(),imgQ:[],imgRun:0,authMode:'header',drag:null,poll:null};
function trCfg(){if(!TR.cfg){try{TR.cfg=JSON.parse(lsGet(TR_LS)||'null')||{}}catch(e){TR.cfg={}}}return TR.cfg}
function trSaveCfg(p){TR.cfg={...trCfg(),...p};for(const k in TR.cfg)if(TR.cfg[k]==null)delete TR.cfg[k];lsSet(TR_LS,JSON.stringify(TR.cfg))}
/* Conexão global: com o servidor do Criô HUB configurado, o token do Trello fica lá e vale para todos os aparelhos. */
const TR_SRV_LS='criohub:trello:srv';
TR.srv=(()=>{try{const j=JSON.parse(lsGet(TR_SRV_LS)||'null');return j&&j.state==='on'?{state:'on',member:j.member||'',stale:true}:{state:'unknown'}}catch(e){return{state:'unknown'}}})();
const trSrvOn=()=>TR.srv.state==='on'&&!!srvUrl()&&!!hubTok();
const trLocalOn=()=>{const c=trCfg();return !!(c.key&&c.token)};
const trOn=()=>TR.demo||trSrvOn()||trLocalOn();
/* O quadro escolhido também sincroniza entre aparelhos (fica nas configurações do HUB). */
const trBoardId=()=>TR.demo?'DEMO':(S.settings.trello&&S.settings.trello.boardId)||lsGet(TR_BOARD_LS)||'';
function trSetBoard(id){lsSet(TR_BOARD_LS,id);if(!S.settings.trello)S.settings.trello={};if(S.settings.trello.boardId!==id){S.settings.trello.boardId=id;save('settings')}}

/* Retorno da autorização: https://…/#token=…  → guarda e limpa a URL antes de qualquer outra coisa. */
(function trCatchToken(){const h=location.hash||'';const m=h.match(/^#token=([a-f0-9]{32,128})$/i);
  if(m){trSaveCfg({token:m[1],member:null});TR.justConnected=true;history.replaceState(null,'',location.pathname+location.search+'#ajustes');}
  else if(/^#(error|token=)/.test(h)){history.replaceState(null,'',location.pathname+location.search+'#ajustes');TR.authError=true}})();

/* ---------- API ---------- */
class TrErr extends Error{constructor(msg,status){super(msg);this.status=status}}
async function trFetch(url,opt={}){if(trSrvOn())return trSrvFetch(url,opt);const c=trCfg();const u=new URL(url);const auth=`OAuth oauth_consumer_key="${c.key}", oauth_token="${c.token}"`;
  const go=mode=>{const uu=new URL(u);const h={...(opt.headers||{})};if(mode==='header')h.Authorization=auth;else{uu.searchParams.set('key',c.key);uu.searchParams.set('token',c.token)}
    return fetch(uu.toString(),{method:opt.method||'GET',headers:h,body:opt.body,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})};
  let res;try{res=await go(TR.authMode)}catch(e){ // falha de rede/CORS com o cabeçalho → tenta o modo de parâmetros (também HTTPS, direto para a API)
    if(TR.authMode==='header'){try{res=await go('query');TR.authMode='query'}catch(e2){throw new TrErr('Sem conexão com o Trello',0)}}else throw new TrErr('Sem conexão com o Trello',0)}
  if(res.status===401)throw new TrErr('Autorização do Trello inválida ou revogada',401);
  if(res.status===429)throw new TrErr('Muitas requisições ao Trello — tentando de novo em instantes',429);
  if(!res.ok)throw new TrErr('O Trello respondeu com erro '+res.status,res.status);return res}
async function trApi(path,{method='GET',params=null,json=true}={}){if(TR.demo)return trDemoApi(path,method,params||{});const u=new URL('https://api.trello.com/1'+path);
  if(params)for(const[k,v]of Object.entries(params))if(v!=null)u.searchParams.set(k,String(v));
  const r=await trFetch(u.toString(),{method});return json?r.json():r}

const TR_CARD_FIELDS='name,desc,pos,idList,idLabels,due,dueComplete,start,cover,badges,shortUrl,url,dateLastActivity,closed,idAttachmentCover';
async function trFetchBoard(id){
  const b=await trApi('/boards/'+id,{params:{fields:'name,url,shortLink,dateLastActivity,prefs',lists:'open',list_fields:'name,pos,closed',labels:'all',label_fields:'name,color',
    cards:'open',card_fields:TR_CARD_FIELDS,card_attachments:'true',card_attachment_fields:'name,url,mimeType,previews,isUpload,bytes,date,fileName',card_checklists:'all',checklists:'all',checklist_fields:'name,idCard,pos,checkItems'}});
  return trNormalize(b)}
function trNormalize(b){const labels={};for(const l of b.labels||[])labels[l.id]={id:l.id,name:l.name||'',color:l.color||null};
  const checklists={};for(const cl of b.checklists||[])(checklists[cl.idCard]=checklists[cl.idCard]||[]).push({id:cl.id,name:cl.name,pos:cl.pos,items:(cl.checkItems||[]).sort((a,b)=>a.pos-b.pos).map(i=>({id:i.id,name:i.name,state:i.state}))});
  const lists=(b.lists||[]).filter(l=>!l.closed).sort((a,b)=>a.pos-b.pos).map(l=>({id:l.id,name:l.name,pos:l.pos}));
  const cards=(b.cards||[]).filter(c=>!c.closed).sort((a,b)=>a.pos-b.pos).map(c=>({id:c.id,name:c.name||'',desc:c.desc||'',pos:c.pos,idList:c.idList,idLabels:c.idLabels||[],due:c.due,dueComplete:!!c.dueComplete,start:c.start,
    cover:c.cover||{},badges:c.badges||{},url:c.shortUrl||c.url,act:c.dateLastActivity,attachments:(c.attachments||[]).map(a=>({id:a.id,name:a.name,url:a.url,mime:a.mimeType||'',isUpload:!!a.isUpload,fileName:a.fileName||a.name,previews:(a.previews||[]).map(p=>({url:p.url,w:p.width,h:p.height}))})),
    checklists:(checklists[c.id]||[]).sort((a,b)=>a.pos-b.pos)}));
  return{id:b.id,name:b.name,url:b.url,shortLink:b.shortLink,act:b.dateLastActivity,bg:b.prefs&&(b.prefs.backgroundColor||b.prefs.backgroundBottomColor)||null,labels,lists,cards,at:Date.now()}}

/** Mesma chamada, mas pelo servidor do Criô HUB: o navegador nunca vê o token do Trello. */
async function trSrvFetch(url,opt={}){const u=new URL(url.replace(/^https:\/\/trello\.com\/1\//,'https://api.trello.com/1/'));u.searchParams.delete('key');u.searchParams.delete('token');
  let res;try{res=await srvFetch('/trello'+u.pathname+u.search,{method:opt.method||'GET',raw:opt.body})}catch(e){throw new TrErr(e.message||'Sem conexão com o servidor do Criô HUB',0)}
  if(res.status===403)throw new TrErr('O servidor do Criô HUB recusou este aparelho (confira o GitHub conectado)',403);
  if(res.status===409){TR.srv={state:'off'};lsSet(TR_SRV_LS,'null');throw new TrErr('O Trello foi desconectado no servidor',401)}
  if(res.status===401)throw new TrErr('Autorização do Trello inválida ou revogada',401);
  if(res.status===429)throw new TrErr('Muitas requisições ao Trello — tentando de novo em instantes',429);
  if(!res.ok)throw new TrErr('O Trello respondeu com erro '+res.status,res.status);return res}
async function trSrvCheck(){if(!srvUrl()||!hubTok()){TR.srv={state:'off'};return TR.srv}
  try{const r=await srvFetch('/trello/status');if(!r.ok)throw new Error(r.status===403?'Servidor recusou este aparelho':'Servidor respondeu '+r.status);const j=await r.json();
    const was=TR.srv.state;TR.srv=j.connected?{state:'on',member:j.member||'',at:j.at}:{state:'off'};lsSet(TR_SRV_LS,JSON.stringify(TR.srv.state==='on'?{state:'on',member:TR.srv.member}:null));
    if(was!==TR.srv.state){if(CV.auto)CV.view=null;if(route().page==='conteudos'||route().page==='ajustes')render()}}
  catch(e){if(TR.srv.state!=='on'||!TR.srv.stale)TR.srv={state:'error',err:e.message};else TR.srv.err=e.message}
  return TR.srv}
/** Leva a conexão para o servidor (uma vez) e esquece o token neste navegador. */
async function trSrvAdopt(key,token,quiet){try{const r=await srvFetch('/trello/connect',{method:'POST',body:{key,token}});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('Servidor respondeu '+r.status));
    trSaveCfg({token:null,member:j.member||null});TR.srv={state:'on',member:j.member||''};lsSet(TR_SRV_LS,JSON.stringify(TR.srv));TR.authError=false;await trLoadBoards();if(!quiet)toast('Trello conectado em todos os aparelhos');return true}
  catch(e){toast('Não foi possível guardar a conexão no servidor: '+e.message,'err');return false}finally{if(route().page==='ajustes')render()}}
ACT.trSrvMove=async()=>{const c=trCfg();if(!c.key||!c.token){toast('Conecte o Trello primeiro.','err');return}await trSrvAdopt(c.key,c.token)};
ACT.trSrvDisconnect=async()=>{if(!await confirmDlg('Desconectar o Trello em todos os aparelhos?','O servidor do Criô HUB apaga o token do Trello. <b>O computador, o notebook e o iPhone param de mostrar e de enviar alterações ao Trello</b> até você conectar de novo. Nada é apagado no Trello — quadros, listas e cartões continuam como estão.',{ok:'Desconectar em todos',danger:true}))return;
  try{const r=await srvFetch('/trello/disconnect',{method:'POST'});if(!r.ok)throw new Error('Servidor respondeu '+r.status);TR.srv={state:'off'};lsSet(TR_SRV_LS,'null');TR.boards=null;TR.board=null;TR.sync={state:'idle',at:0,err:''};toast('Trello desconectado em todos os aparelhos')}
  catch(e){toast('Não foi possível desconectar: '+e.message,'err')}render()};
/* ---------- Sincronização (leitura) ---------- */
function trStatusText(){const s=TR.sync;if(!trOn())return'Trello não conectado';if(!trBoardId())return'Escolha um quadro';
  if(s.state==='syncing')return'Sincronizando…';if(s.state==='error')return'Trello indisponível'+(TR.board?' · dados de '+trWhen(TR.board.at):'');
  return TR.board?'Sincronizado · '+trWhen(TR.board.at):'Conectado'}
function trWhen(ts){if(!ts)return'—';const d=new Date(ts);const k=dkey(d);return (k===today()?'':fmtDS(k)+' ')+d.toTimeString().slice(0,5)}
function trLoadCache(id){try{const j=JSON.parse(lsGet(TR_CACHE_LS+id)||'null');return j&&j.id===id?j:null}catch(e){return null}}
function trStoreCache(b){if(TR.demo||b.id==="DEMO")return;try{localStorage.setItem(TR_CACHE_LS+b.id,JSON.stringify(b))}catch(e){/* cache é opcional */}}
/** Busca o quadro. quick=true: primeiro confere se houve atividade (chamada leve) antes de baixar tudo. */
async function trSync({quick=false,silent=false}={}){const id=trBoardId();if(!trOn()||!id)return null;if(TR.busy)return TR.busy;
  TR.busy=(async()=>{const prevState=TR.sync.state;if(!silent){TR.sync={...TR.sync,state:'syncing'};trPaintStatus()}
    try{if(quick&&TR.board&&TR.board.id===id){const h=await trApi('/boards/'+id,{params:{fields:'dateLastActivity'}});if(h.dateLastActivity===TR.board.act){TR.board.at=Date.now();TR.sync={state:'ok',at:Date.now(),err:''};trPaintStatus();return TR.board}}
      const b=await trFetchBoard(id);const changed=!TR.board||TR.board.id!==b.id||TR.board.act!==b.act||JSON.stringify(TR.board.cards)!==JSON.stringify(b.cards)||JSON.stringify(TR.board.lists)!==JSON.stringify(b.lists);
      const wasErr=prevState==='error';TR.board=b;trStoreCache(b);TR.sync={state:'ok',at:Date.now(),err:''};if(changed||wasErr)trRepaint();else trPaintStatus();return b}
    catch(e){const wasErr=prevState==='error';TR.sync={state:'error',at:Date.now(),err:e.message||'Erro'};if(e.status===401&&!trSrvOn()){trSaveCfg({token:null});toast('A autorização do Trello expirou ou foi revogada. Conecte de novo em Configurações › Integrações.','err')}if(!TR.board||!wasErr)trRepaint();else trPaintStatus();throw e}
    finally{TR.busy=null}})();
  return TR.busy.catch(()=>null)}
function trEnsureBoard(){const id=trBoardId();if(!id)return;if(!TR.board||TR.board.id!==id){TR.board=trLoadCache(id);}}
function trStartPolling(){if(TR.poll)return;
  TR.poll=setInterval(()=>{if(document.hidden||!trOn()||!trBoardId())return;const onPage=route().page==='conteudos'&&CV.view==='trello';
    const age=Date.now()-(TR.sync.at||0);if(onPage?age>20000:age>180000)trSync({quick:true,silent:true})},10000);
  window.addEventListener('focus',()=>{if(trOn()&&trBoardId()&&route().page==='conteudos')trSync({quick:true,silent:true})});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&trOn()&&trBoardId()&&route().page==='conteudos')trSync({quick:true,silent:true})})}

/* ---------- Cores do Trello ---------- */
const TR_COLORS={green:'#4BCE97',yellow:'#F5CD47',orange:'#FEA362',red:'#F87168',purple:'#9F8FEF',blue:'#579DFF',sky:'#6CC3E0',lime:'#94C748',pink:'#E774BB',black:'#8590A2',
  green_dark:'#1F845A',yellow_dark:'#946F00',orange_dark:'#C25100',red_dark:'#C9372C',purple_dark:'#6E5DC6',blue_dark:'#0C66E4',sky_dark:'#227D9B',lime_dark:'#5B7F24',pink_dark:'#AE4787',black_dark:'#626F86',
  green_light:'#BAF3DB',yellow_light:'#F8E6A0',orange_light:'#FEDEC8',red_light:'#FFD5D2',purple_light:'#DFD8FD',blue_light:'#CCE0FF',sky_light:'#C6EDFB',lime_light:'#D3F1A7',pink_light:'#FDD0EC',black_light:'#DCDFE4'};
const trColor=c=>TR_COLORS[c]||null;
const trInk=c=>/_dark$/.test(c||'')?'#fff':'#172B4D';

/* ---------- Imagens (capas) ---------- */
function trCoverSrc(card){const cv=card.cover||{};
  if(cv.idAttachment){const a=card.attachments.find(x=>x.id===cv.idAttachment);if(!a)return null;
    const pv=[...a.previews].sort((x,y)=>x.w-y.w);const p=pv.find(x=>x.w>=520)||pv[pv.length-1];const url=p?p.url:a.url;
    return{key:a.id+(p?':'+p.w:''),url,auth:a.isUpload||/trello\.com\/1\/cards\//.test(url)}}
  if(cv.idUploadedBackground&&cv.scaled&&cv.scaled.length){const s=[...cv.scaled].sort((x,y)=>x.width-y.width);const p=s.find(x=>x.width>=520)||s[s.length-1];return{key:'bg:'+cv.idUploadedBackground,url:p.url,auth:false}}
  return null}
const trApiUrl=u=>u.replace(/^https:\/\/trello\.com\/1\//,'https://api.trello.com/1/');
function trImg(src){let e=TR.imgs.get(src.key);if(!e){e={state:'idle',url:null,src};TR.imgs.set(src.key,e)}return e}
function trQueueImg(src){const e=trImg(src);if(e.state!=='idle')return;e.state='loading';
  if(!src.auth){e.url=src.url;e.state='ok';return}
  TR.imgQ.push(src);trPumpImgs()}
function trPumpImgs(){while(TR.imgRun<4&&TR.imgQ.length){const src=TR.imgQ.shift();TR.imgRun++;
  trFetch(trApiUrl(src.url)).then(r=>r.blob()).then(b=>{if(!/^image\//.test(b.type)&&b.size<200)throw new Error('não é imagem');const e=trImg(src);e.url=URL.createObjectURL(b);e.state='ok'})
   .catch(()=>{trImg(src).state='err'}).finally(()=>{TR.imgRun--;trPaintImg(src.key);trPumpImgs()})}}
function trPaintImg(key){const e=TR.imgs.get(key);$$(`[data-img="${CSS.escape(key)}"]`).forEach(el=>trApplyImg(el,e))}
function trApplyImg(el,e){if(!e)return;el.classList.remove('loading','err');
  if(e.state==='ok'){el.innerHTML=`<img src="${esc(e.url)}" alt="" loading="lazy" draggable="false">`}
  else if(e.state==='err'){el.classList.add('err');el.innerHTML=`<span>${ic('alert','sm')}Imagem indisponível</span><button class="btn xs" data-a="trImgRetry" data-k="${esc(e.src.key)}">Tentar de novo</button>`}
  else el.classList.add('loading')}
function trHydrateImgs(root=document){$$('[data-img]',root).forEach(el=>{const card=trCardById(el.dataset.card);const src=card&&trCoverSrc(card);if(!src)return;const e=trImg(src);if(e.state==='idle')trQueueImg(src);trApplyImg(el,trImg(src))})}
ACT.trImgRetry=el=>{const e=TR.imgs.get(el.dataset.k);if(!e)return;if(e.url&&e.url.startsWith('blob:'))URL.revokeObjectURL(e.url);e.state='idle';e.url=null;trQueueImg(e.src);trPaintImg(e.src.key)};
/** Para o PDF: devolve a capa como dataURL (ou null). */
async function trCoverDataURL(card){const src=trCoverSrc(card);if(!src)return null;const e=trImg(src);
  if(e.state!=='ok'){trQueueImg(src);for(let i=0;i<60&&!['ok','err'].includes(trImg(src).state);i++)await new Promise(r=>setTimeout(r,150))}
  const ee=trImg(src);if(ee.state!=='ok')return null;
  try{const blob=await (await fetch(ee.url)).blob();return await new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.onerror=rej;fr.readAsDataURL(blob)})}catch(e){return null}}

/* ---------- Render do quadro ---------- */
const trCardById=id=>(TR.board&&TR.board.cards.find(c=>c.id===id))||(typeof RT!=='undefined'&&RT.board&&RT.board.cards.find(c=>c.id===id))||null;
function trDueTag(c){if(!c.due)return'';const d=dkey(new Date(c.due));const td=today();const cls=c.dueComplete?'ok':d<td?'late':d===td||diffDays(td,d)<=1?'soon':'';
  return `<span class="tr-badge due ${cls}" title="Data de entrega">${ic(c.dueComplete?'check':'clock','sm')}${fmtDS(d)}</span>`}
function trCardHTML(c){const L=TR.board.labels;const cv=c.cover||{};const src=trCoverSrc(c);const full=cv.size==='full';
  const ck=c.checklists.reduce((a,cl)=>{a.t+=cl.items.length;a.d+=cl.items.filter(i=>i.state==='complete').length;return a},{t:0,d:0});
  const labels=c.idLabels.map(id=>L[id]).filter(Boolean);const bg=cv.color?trColor(cv.color):null;
  const cover=src?`<div class="tr-cover ${full?'full':''}" data-img="${esc(src.key)}" data-card="${c.id}" ${bg?`style="background:${bg}"`:''}></div>`:bg?`<div class="tr-cover color ${full?'full':''}" style="background:${bg}"></div>`:'';
  const title=`<b class="tr-title">${esc(c.name)}</b>`;
  if(full&&(src||bg))return `<article class="tr-card full-cover" draggable="true" data-tcard="${c.id}" data-a="trOpen" data-id="${c.id}">${cover}<div class="tr-full-title" ${src?'':`style="color:${trInk(cv.color)}"`}>${title}</div></article>`;
  return `<article class="tr-card" draggable="true" data-tcard="${c.id}" data-a="trOpen" data-id="${c.id}">${cover}<div class="tr-body">
   ${labels.length?`<div class="tr-labels">${labels.map(l=>`<span class="tr-label ${l.name?'':'bare'}" style="background:${trColor(l.color)||'var(--sub2)'};color:${trInk(l.color)}" title="${esc(l.name||l.color||'')}">${esc(l.name)}</span>`).join('')}</div>`:''}
   ${title}<div class="tr-badges">${c.dueComplete&&!c.due?`<span class="tr-badge due ok">${ic('check','sm')}Concluído</span>`:''}${trDueTag(c)}${c.desc?`<span class="tr-badge" title="Tem descrição">${ic('list','sm')}</span>`:''}${c.badges.comments?`<span class="tr-badge" title="Comentários">${ic('note','sm')}${c.badges.comments}</span>`:''}${c.attachments.length?`<span class="tr-badge" title="Anexos">${ic('clip','sm')}${c.attachments.length}</span>`:''}${ck.t?`<span class="tr-badge ${ck.d===ck.t?'ok':''}" title="Checklist">${ic('check','sm')}${ck.d}/${ck.t}</span>`:''}</div></div></article>`}
function trBoardHTML(){const b=TR.board;if(!b)return '';
  return `<div class="tr-board" id="tr-board">${b.lists.map(l=>{const cards=b.cards.filter(c=>c.idList===l.id);
   return `<section class="tr-list" data-tlist="${l.id}"><header class="tr-lhead"><b title="${esc(l.name)}">${esc(l.name)}</b><span class="kcount">${cards.length}</span></header><div class="tr-cards" data-tdrop="${l.id}">${cards.map(trCardHTML).join('')}</div></section>`}).join('')}</div>`}
function trViewHTML(){const c=trCfg();
  if(!trOn())return `<div class="card">${empty('trello','Trello não conectado','Conecte sua conta em Configurações › Integrações › Trello para ver aqui os seus quadros, com listas, capas e etiquetas.',`<div class="row wrap" style="gap:8px;justify-content:center"><button class="btn pri" data-a="settingsAt" data-sec="integracoes">${ic('link','sm')}Conectar o Trello</button><button class="btn" data-a="trDemo">${ic('eye','sm')}Ver demonstração</button></div>`)}</div>`;
  trEnsureBoard();
  const opts=(TR.boards||[]).map(b=>`<option value="${b.id}" ${b.id===trBoardId()?'selected':''}>${esc(b.name)}</option>`).join('');
  const bar=`<div class="toolbar tr-bar"><select class="in" style="width:auto;min-width:220px;height:38px" data-c="trBoard" aria-label="Quadro do Trello">${trBoardId()?'':'<option value="">Escolha um quadro…</option>'}${opts||(TR.board?`<option value="${TR.board.id}" selected>${esc(TR.board.name)}</option>`:'')}</select>
   <span class="tr-status ${TR.sync.state}" id="tr-status" title="${esc(TR.sync.err||'')}"><i></i><span>${esc(trStatusText())}</span></span><button class="btn sm ghost icon-only" data-a="trRefresh" title="Atualizar agora" aria-label="Atualizar agora">${ic('refresh','sm')}</button>
   ${TR.board?`<a class="btn sm ghost" href="${esc(TR.board.url)}" target="_blank" rel="noopener">${ic('ext','sm')}Abrir no Trello</a><button class="btn sm pri" data-a="rtOpen">${ic('doc','sm')}Gerar PDF de roteiros</button>`:''}</div>`;
  if(TR.demo)return `<div class="note y" style="margin-bottom:12px">${ic('info','sm')}<span><b>Demonstração</b> com um quadro de exemplo (dados inventados). Nada é enviado ao Trello e nada fica salvo. Teste mover cartões, abrir um cartão e o <b>Gerar PDF de roteiros</b>.</span><button class="btn xs" data-a="trDemoOff">Sair da demonstração</button></div>`+bar+trBoardHTML();
  if(!trBoardId())return bar+`<div class="card">${empty('board','Escolha um quadro','Selecione acima qual quadro do Trello mostrar aqui.')}</div>`;
  if(!TR.board)return bar+`<div class="card">${TR.sync.state==='error'?empty('alert','Não foi possível carregar o quadro',esc(TR.sync.err)+'. Confira a conexão e tente de novo.',`<button class="btn" data-a="trRefresh">Tentar de novo</button>`):`<p class="muted" style="padding:20px">${ic('refresh','sm')} Carregando o quadro do Trello…</p>`}</div>`;
  return bar+(TR.sync.state==='error'?`<div class="note y" style="margin-bottom:12px">${ic('alert','sm')}<span>O Trello não respondeu agora (${esc(TR.sync.err)}). Você está vendo a última cópia, de ${trWhen(TR.board.at)}. Alterações ficam bloqueadas até reconectar.</span></div>`:'')+trBoardHTML()}
function trPaintStatus(){const el=$('#tr-status');if(!el)return;el.className='tr-status '+TR.sync.state;el.title=TR.sync.err||'';$('span',el).textContent=trStatusText()}
/** Redesenha só o quadro, mantendo a rolagem; nunca durante um arraste ou com o editor do cartão aberto. */
function trRepaint(){if(route().page!=='conteudos'||CV.view!=='trello')return;if(TR.drag||$('.modal .tr-modal')){TR.repaintLater=true;return}
  const bd=$('#tr-board');const sx=bd?bd.scrollLeft:0;const sy={};$$('.tr-cards').forEach(el=>sy[el.dataset.tdrop]=el.scrollTop);
  const v=$('#cview');if(!v)return;v.innerHTML=trViewHTML();const nb=$('#tr-board');if(nb){nb.scrollLeft=sx;$$('.tr-cards').forEach(el=>{if(sy[el.dataset.tdrop])el.scrollTop=sy[el.dataset.tdrop]})}trMount()}
function trMount(){trHydrateImgs($('#cview')||document);trDnd();trStartPolling();
  if(trOn()&&!TR.boards)trLoadBoards();
  if(trOn()&&trBoardId()&&Date.now()-(TR.sync.at||0)>15000&&!TR.busy)trSync({quick:!!TR.board})}
async function trLoadBoards(){try{TR.boards=await trApi('/members/me/boards',{params:{filter:'open',fields:'name,url,shortLink,dateLastActivity'}});TR.boards.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  if(!trBoardId()){const def=TR.boards.find(b=>/central de opera/i.test(b.name))||null;if(def)trSetBoard(def.id)}trRepaint()}catch(e){TR.boards=TR.boards||null}}
CH.trBoard=el=>{if(!el.value)return;trSetBoard(el.value);TR.board=trLoadCache(el.value);TR.sync={state:'idle',at:0,err:''};trRepaint();trSync()};
ACT.trRefresh=()=>{trSync().then(b=>{if(b)toast('Quadro atualizado');else toast('Não foi possível falar com o Trello agora.','err')})};

/* ---------- Mover cartões (arrastar) — grava no Trello ---------- */
function trDnd(){const k=$('#tr-board');if(!k||TR.sync.state==='error')return;
  k.addEventListener('dragstart',e=>{const el=e.target.closest('[data-tcard]');if(!el)return;TR.drag={el,from:el.parentElement.dataset.tdrop,id:el.dataset.tcard};el.classList.add('drag-ghost');e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',el.dataset.tcard)}catch(_){}});
  k.addEventListener('dragover',e=>{if(!TR.drag)return;const body=e.target.closest('[data-tdrop]');if(!body)return;e.preventDefault();$$('.tr-cards').forEach(b=>b.classList.toggle('drop-hint',b===body));
    const after=[...body.querySelectorAll('[data-tcard]:not(.drag-ghost)')].find(c=>{const r=c.getBoundingClientRect();return e.clientY<r.top+r.height/2});body.insertBefore(TR.drag.el,after||null)});
  k.addEventListener('dragend',async()=>{const d=TR.drag;if(!d)return;d.el.classList.remove('drag-ghost');$$('.tr-cards').forEach(b=>b.classList.remove('drop-hint'));
    const body=d.el.closest('[data-tdrop]');const sib=[...body.querySelectorAll('[data-tcard]')].map(x=>x.dataset.tcard);const i=sib.indexOf(d.id);
    const card=trCardById(d.id);const prev=trCardById(sib[i-1]),next=trCardById(sib[i+1]);
    const pos=!prev&&!next?'bottom':!prev?(next.pos/2):!next?(prev.pos+65536):(prev.pos+next.pos)/2;
    TR.drag=null;if(body.dataset.tdrop===d.from&&((prev?prev.pos:0)<card.pos)&&(next?next.pos>card.pos:true)){trFlushRepaint();return}
    await trMoveCard(card,body.dataset.tdrop,pos)})}
function trFlushRepaint(){if(TR.repaintLater){TR.repaintLater=false;trRepaint()}}
async function trMoveCard(card,idList,pos){const old={idList:card.idList,pos:card.pos};card.idList=idList;if(typeof pos==='number')card.pos=pos;
  TR.board.cards.sort((a,b)=>a.pos-b.pos);
  try{const r=await trApi('/cards/'+card.id,{method:'PUT',params:{idList,pos}});card.pos=r.pos;card.idList=r.idList;TR.board.cards.sort((a,b)=>a.pos-b.pos);trStoreCache(TR.board);trRepaint();trSync({quick:false,silent:true})}
  catch(e){Object.assign(card,old);TR.board.cards.sort((a,b)=>a.pos-b.pos);trRepaint();toast('Não foi possível mover no Trello: '+e.message,'err')}}

/* ---------- Abrir cartão ---------- */
function trMd(t){// descrição do Trello (markdown simples) → HTML seguro, sem reescrever o texto
  return esc(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/(^|[^*])\*(?!\s)(.+?)\*/g,'$1<i>$2</i>').replace(/\\#/g,'#').replace(/^#{1,3} (.+)$/gm,'<b>$1</b>')
   .replace(/(https?:\/\/[^\s<]+)/g,u=>`<a href="${u}" target="_blank" rel="noopener">${u}</a>`).replace(/\n/g,'<br>')}
ACT.trOpen=el=>{if(TR.drag)return;const c=trCardById(el.dataset.id);if(c)trCardModal(c)};
function trCardModal(c){const b=TR.board,L=b.labels,src=trCoverSrc(c),ro=TR.sync.state==='error';const list=b.lists.find(l=>l.id===c.idList);
  const m=modal({title:esc(c.name)||'Cartão',sub:esc(b.name+' · '+(list?list.name:'')),cls:'wide',body:`<div class="tr-modal">
   ${src?`<div class="tr-cover big" data-img="${esc(src.key)}" data-card="${c.id}"></div>`:c.cover.color?`<div class="tr-cover color big" style="background:${trColor(c.cover.color)}"></div>`:''}
   <div class="form-grid"><label class="f full">Título<input class="in" name="name" value="${esc(c.name)}" ${ro?'disabled':''}></label>
    <label class="f">Lista<select class="in" name="idList" ${ro?'disabled':''}>${b.lists.map(l=>`<option value="${l.id}" ${l.id===c.idList?'selected':''}>${esc(l.name)}</option>`).join('')}</select></label>
    <label class="f">Entrega<input class="in" type="date" name="due" value="${c.due?dkey(new Date(c.due)):''}" ${ro?'disabled':''}></label></div>
   <label class="row small" style="gap:8px;margin:6px 0 12px"><input type="checkbox" name="dueComplete" ${c.dueComplete?'checked':''} ${ro?'disabled':''}>Marcado como concluído</label>
   ${c.idLabels.length?`<div class="tr-labels" style="margin-bottom:12px">${c.idLabels.map(id=>L[id]).filter(Boolean).map(l=>`<span class="tr-label" style="background:${trColor(l.color)||'var(--sub2)'};color:${trInk(l.color)}">${esc(l.name||'')}</span>`).join('')}</div>`:''}
   <div class="row between"><b class="small">Descrição</b><button class="btn xs ghost" data-tredit ${ro?'disabled':''}>${ic('edit','sm')}Editar</button></div>
   <div class="tr-desc" data-trdesc>${c.desc?trMd(c.desc):'<span class="muted">Sem descrição.</span>'}</div><textarea class="in" name="desc" rows="10" hidden>${esc(c.desc)}</textarea>
   ${c.checklists.map(cl=>`<div class="tr-ck"><b class="small">${esc(cl.name)}</b>${cl.items.map(i=>`<label class="row small"><input type="checkbox" data-ck="${i.id}" ${i.state==='complete'?'checked':''} ${ro?'disabled':''}><span>${esc(i.name)}</span></label>`).join('')}</div>`).join('')}
   ${c.attachments.length?`<div class="tr-att"><b class="small">Anexos</b>${c.attachments.map(a=>`<div class="kv"><span class="ell">${ic('clip','sm')} ${esc(a.name||a.fileName)}</span>${a.isUpload?`<a href="${esc(c.url)}" target="_blank" rel="noopener">abrir no Trello</a>`:`<a href="${esc(safeUrl(a.url)||'#')}" target="_blank" rel="noopener">abrir</a>`}</div>`).join('')}</div>`:''}
   </div>`,foot:`<div class="row between" style="width:100%"><a class="btn ghost" href="${esc(c.url)}" target="_blank" rel="noopener">${ic('ext','sm')}Abrir no Trello</a><div class="r"><button class="btn ghost" data-x2>Fechar</button><button class="btn pri" data-ok ${ro?'disabled':''}>Salvar no Trello</button></div></div>`,onClose:()=>trFlushRepaint()});
  trHydrateImgs(m);const orig={name:c.name,desc:c.desc,idList:c.idList,due:c.due?dkey(new Date(c.due)):'',dueComplete:c.dueComplete};
  $('[data-x2]',m).onclick=()=>m.close();
  $('[data-tredit]',m).onclick=()=>{$('[data-trdesc]',m).hidden=true;$('textarea[name=desc]',m).hidden=false;$('textarea[name=desc]',m).focus()};
  $$('[data-ck]',m).forEach(el=>el.onchange=async()=>{try{await trApi(`/cards/${c.id}/checkItem/${el.dataset.ck}`,{method:'PUT',params:{state:el.checked?'complete':'incomplete'}});for(const cl of c.checklists)for(const i of cl.items)if(i.id===el.dataset.ck)i.state=el.checked?'complete':'incomplete';TR.repaintLater=true}catch(e){el.checked=!el.checked;toast('Não foi possível atualizar o checklist: '+e.message,'err')}});
  $('[data-ok]',m).onclick=async()=>{const v=vals(m);const p={};if(v.name&&v.name!==orig.name)p.name=v.name;if(v.desc!==orig.desc&&!$('textarea[name=desc]',m).hidden)p.desc=v.desc;if(v.dueComplete!==orig.dueComplete)p.dueComplete=v.dueComplete;
    if(v.due!==orig.due)p.due=v.due?new Date(v.due+'T12:00:00').toISOString():'';if(v.idList!==orig.idList){p.idList=v.idList;p.pos='bottom'}
    if(!Object.keys(p).length){m.close();return}
    try{// confere se o cartão mudou no Trello enquanto estava aberto aqui (evita sobrescrever sem avisar)
      const fresh=await trApi('/cards/'+c.id,{params:{fields:'name,desc,dateLastActivity'}});
      if(fresh.dateLastActivity!==c.act&&((p.desc!=null&&fresh.desc!==orig.desc)||(p.name&&fresh.name!==orig.name))){
        if(!await confirmDlg('Este cartão mudou no Trello','Alguém alterou o título ou a descrição no Trello depois que você abriu. Salvar agora substitui a versão do Trello pela sua.',{ok:'Substituir mesmo assim'}))return}
      const r=await trApi('/cards/'+c.id,{method:'PUT',params:p});Object.assign(c,{name:r.name,desc:r.desc||'',idList:r.idList,pos:r.pos,due:r.due,dueComplete:!!r.dueComplete,act:r.dateLastActivity});
      TR.board.cards.sort((a,b)=>a.pos-b.pos);trStoreCache(TR.board);m.close();toast('Cartão salvo no Trello');trRepaint();trSync({silent:true})}
    catch(e){toast('Não foi possível salvar no Trello: '+e.message,'err')}}}

/* ---------- Configurações › Integrações › Trello ---------- */
function trSettingsHTML(){const c=trCfg();const srv=trSrvOn();const on=srv||trLocalOn();const here=/^https?:/.test(location.protocol);
  const member=srv?TR.srv.member:c.member;const boards=TR.boards||[];
  const glob=srv?`<div class="note g" style="margin:10px 0">${ic('cloud','sm')}<span><b>Conexão global ativa.</b> O token do Trello está guardado no servidor do Criô HUB e vale para o computador, o notebook e o iPhone. Este navegador não guarda o token.</span></div>`
   :!srvUrl()?`<div class="note" style="margin:10px 0">${ic('info','sm')}<span>Hoje a conexão vale só para o aparelho em que foi feita. Para conectar uma vez e usar em todos, configure o <b>Servidor do Criô HUB</b> (gratuito) logo abaixo.</span></div>`
   :!hubTok()?`<div class="note y" style="margin:10px 0">${ic('alert','sm')}<span>Para usar o servidor neste aparelho, conecte o GitHub em Financeiro › Configurações › Dados (o mesmo token dos outros aparelhos).</span></div>`
   :TR.srv.state==='error'?`<div class="note y" style="margin:10px 0">${ic('alert','sm')}<span>Servidor do Criô HUB indisponível: ${esc(TR.srv.err||'')}.</span></div>`
   :trLocalOn()?`<div class="note y" style="margin:10px 0">${ic('info','sm')}<span>Conectado só neste aparelho. Leve esta conexão para o servidor e ela passa a valer em todos os aparelhos.</span><button class="btn xs pri" data-a="trSrvMove">Usar em todos os aparelhos</button></div>`
   :`<div class="note" style="margin:10px 0">${ic('info','sm')}<span>Servidor configurado: ao conectar abaixo, a autorização vai direto para ele e vale em todos os aparelhos.</span></div>`;
  return `<div class="card integ s12 tr-set"><div class="chead"><h3>${ic('trello','sm')}Trello</h3>${on?`<span class="tag g">Conectado${member?' · '+esc(member):''}</span>`:'<span class="tag">Não conectado</span>'}</div>
   <p class="muted small">Espelha seus quadros em Conteúdos (listas, capas, etiquetas, checklists) e grava no Trello o que você mover ou editar aqui. O token nunca vai para o código, o GitHub, URLs ou backups.</p>${glob}
   ${on?`<div class="kv"><span>Quadro mostrado em Conteúdos</span><b>${esc((boards.find(b=>b.id===trBoardId())||{}).name||(TR.board&&TR.board.name)||'—')}</b></div>
    <div class="kv"><span>Situação</span><b>${esc(trStatusText())}</b></div>
    <div class="row wrap" style="gap:8px;margin-top:10px"><button class="btn sm" data-a="trTest">${ic('refresh','sm')}Testar conexão</button>${srv?`<button class="btn sm ghost danger" data-a="trSrvDisconnect">${ic('x','sm')}Desconectar em todos os aparelhos</button>`:`<button class="btn sm ghost danger" data-a="trDisconnect">${ic('x','sm')}Desconectar deste aparelho</button>`}</div>`
   :`<ol class="tr-steps small"><li>Abra <a href="https://trello.com/power-ups/admin" target="_blank" rel="noopener">trello.com/power-ups/admin</a>, crie (ou abra) um Power-Up e copie a <b>Chave de API</b>. Não use o “Secret”.</li><li>Em “Origens permitidas” da chave, adicione <code>${esc(here?location.origin:'https://elevv1306-ops.github.io')}</code>.</li><li>Cole a chave abaixo e clique em Conectar. O Trello pede sua autorização e volta para cá.</li></ol>
    <div class="row wrap" style="gap:8px"><input class="in" id="tr-key" placeholder="Chave de API do Trello" value="${esc(c.key||'')}" autocomplete="off" spellcheck="false" style="flex:1;min-width:240px"><button class="btn pri" data-a="trConnect">${ic('link','sm')}Conectar</button></div>
    <details style="margin-top:10px"><summary class="muted xs">Não voltou automaticamente? Colar o token manualmente</summary><div class="row wrap" style="gap:8px;margin-top:8px"><button class="btn sm" data-a="trConnect" data-manual="1">Gerar token no Trello</button><input class="in" id="tr-token" type="password" placeholder="Cole o token aqui" autocomplete="off" style="flex:1;min-width:200px"><button class="btn sm" data-a="trSaveToken">Salvar token</button></div></details>`}
   ${TR.authError?`<div class="note y" style="margin-top:10px">${ic('alert','sm')}<span>A autorização não foi concluída. Tente de novo.</span></div>`:''}</div>`}
const trKeyOk=k=>/^[a-f0-9]{32}$/i.test(k||'');
ACT.trConnect=el=>{const k=($('#tr-key')||{}).value?.trim()||trCfg().key;if(!trKeyOk(k)){toast('A chave de API do Trello tem 32 caracteres (letras a–f e números).','err');return}trSaveCfg({key:k});
  const manual=el.dataset.manual||!/^https?:/.test(location.protocol);const p=new URLSearchParams({expiration:'never',name:(S.settings.appName||'Criô HUB'),scope:'read,write',response_type:'token',key:k});
  if(!manual){p.set('callback_method','fragment');p.set('return_url',location.origin+location.pathname)}
  const url='https://trello.com/1/authorize?'+p.toString();if(manual){window.open(url,'_blank','noopener');toast('Autorize no Trello, copie o token e cole aqui.','info')}else location.href=url};
ACT.trSaveToken=async()=>{const t=($('#tr-token')||{}).value?.trim();if(!/^[a-z0-9]{32,128}$/i.test(t||'')){toast('Token inválido.','err');return}trSaveCfg({token:t});await trVerify()};
async function trVerify(){try{const me=await trApi('/members/me',{params:{fields:'fullName,username'}});trSaveCfg({member:me.fullName||me.username});TR.authError=false;await trLoadBoards();toast('Trello conectado');}
  catch(e){if(e.status===401)trSaveCfg({token:null});toast('Não foi possível conectar: '+e.message,'err')}
  if(route().page==='ajustes')render()}
ACT.trTest=async()=>{if(srvUrl()&&hubTok())await trSrvCheck();await trVerify();if(trBoardId())trSync()};
ACT.trDisconnect=async()=>{if(!await confirmDlg('Desconectar o Trello deste navegador?','O HUB esquece a chave e o token guardados aqui e para de sincronizar. Nada é apagado no Trello — seus quadros, listas e cartões continuam como estão. Você pode conectar de novo quando quiser.',{ok:'Desconectar',danger:true}))return;
  trSaveCfg({token:null,member:null});TR.boards=null;TR.board=null;TR.sync={state:'idle',at:0,err:''};for(const e of TR.imgs.values())if(e.url&&e.url.startsWith('blob:'))URL.revokeObjectURL(e.url);TR.imgs.clear();
  try{for(const k of Object.keys(localStorage))if(k.startsWith(TR_CACHE_LS))localStorage.removeItem(k)}catch(e){}
  toast('Trello desconectado deste navegador');render()};
// Volta da autorização: com servidor configurado, a conexão vai direto para ele (vale em todos os aparelhos).
if(TR.justConnected)setTimeout(()=>{const c=trCfg();if(srvUrl()&&hubTok()&&c.key&&c.token)trSrvAdopt(c.key,c.token);else trVerify()},300);
setTimeout(()=>{if(srvUrl()&&hubTok())trSrvCheck()},1200);
/* O endereço do servidor pode chegar depois, pela sincronização: confere de novo quando as configurações mudam,
   ao voltar para o app e a cada 5 minutos. O quadro escolhido antes (só neste aparelho) passa para as configurações. */
let trSrvLastUrl='';
function trSrvWatch(){const u=srvUrl();if(!u||!hubTok())return;if(u!==trSrvLastUrl||TR.srv.state==='unknown'||TR.srv.state==='error'){trSrvLastUrl=u;trSrvCheck()}
  const lb=lsGet(TR_BOARD_LS);if(lb&&!(S.settings.trello&&S.settings.trello.boardId))trSetBoard(lb)}
setInterval(trSrvWatch,3000);setInterval(()=>{if(srvUrl()&&hubTok()&&!document.hidden)trSrvCheck()},300000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&srvUrl()&&hubTok())trSrvCheck()});

/* ---------- Demonstração (quadro de exemplo, só em memória; nada vai para o Trello) ---------- */
function trDemoCover(lines,c1,c2){const cv=document.createElement('canvas');cv.width=600;cv.height=750;const g=cv.getContext('2d');const gr=g.createLinearGradient(0,0,600,750);gr.addColorStop(0,c1);gr.addColorStop(1,c2);g.fillStyle=gr;g.fillRect(0,0,600,750);
  g.globalAlpha=.18;g.fillStyle='#fff';g.beginPath();g.arc(520,90,190,0,7);g.fill();g.globalAlpha=1;g.fillStyle='#fff';g.textAlign='center';
  lines.forEach((t,i)=>{g.font=(i===0?'800 64px':'600 34px')+' Manrope, Arial, sans-serif';g.fillText(t,300,360+i*70)});return cv.toDataURL('image/png')}
function trDemoBuild(){const act=new Date().toISOString();let n=0;
  const L=[{id:'dl1',name:'Falta Editar',color:'red_dark'},{id:'dl2',name:'Falta legenda',color:'orange'},{id:'dl3',name:'Aprovado',color:'green'},{id:'dl4',name:'Gravar',color:'purple'}];
  const pal=[['#0E4D33','#34E89E'],['#1D3557','#5CC8FF'],['#5B2A86','#C4A6FF'],['#7A3E00','#FFB547']];
  const card=(list,name,desc,o={})=>{const id='dc'+(++n);const cover=o.cover?{idAttachment:'da'+id,size:'normal'}:o.color?{color:o.color,size:'normal'}:{};
    return{id,idList:list,pos:n*1000,name,desc,idLabels:o.labels||[],due:o.due||null,dueComplete:!!o.done,start:null,closed:false,cover,badges:{comments:0},shortUrl:'#',url:'#',dateLastActivity:act,
      attachments:o.cover?[{id:'da'+id,name:'capa.png',url:o.cover,mimeType:'image/png',isUpload:false,fileName:'capa.png',previews:[{url:o.cover,width:600,height:750}]}]:[]}};
  const lists=[{id:'dw1',name:'.',pos:1},{id:'dw2',name:'-',pos:2},{id:'dw3',name:'.',pos:3},{id:'dw4',name:'Semana 04',pos:4}];
  const R=(a,b)=>a+'\n\n'+b;const cards=[];
  lists.forEach((l,i)=>{cards.push(card(l.id,'.','',{cover:trDemoCover(['SEMANA','0'+(i+1)],pal[i][0],pal[i][1])}))});
  cards.push(card('dw1','REELS - Produtos para o seu carro',R('**Abertura**\nVocê sabia que dá para deixar o carro brilhando sem sair de casa?','Aqui na Loja Exemplo você encontra cera, flanela de microfibra, aromatizantes e tudo para cuidar do seu carro.\n\n- Mostrar a prateleira de limpeza\n- Close na cera aplicada no capô\n- Antes e depois do painel')+'\n\nPasse aqui e monte o seu kit!\n\nOBS: não falar o preço da cera (combinado com o cliente)',{cover:trDemoCover(['REELS','Carro'],'#0B3D2C','#2BC486'),labels:['dl1','dl2'],due:'2027-01-08T15:00:00.000Z'}));
  cards.push(card('dw1','POST - Promoção de janeiro','Legenda do post estático da promoção.',{color:'sky'}));
  cards.push(card('dw1','REELS - Kit pintura',R('Quer economizar tempo e dinheiro na reforma? Então vem comigo!','Aqui você encontra rolos, pincéis, fitas e tintas para deixar tudo do seu jeito.\n\nJá salva esse vídeo para não esquecer!'),{cover:trDemoCover(['REELS','Pintura'],'#3B1F6B','#9F8FEF'),labels:['dl3'],done:true}));
  cards.push(card('dw2','REELS - Loja que tem de tudo','',{labels:['dl4']}));
  cards.push(card('dw2','Carrossel - 5 dicas de iluminação','Slide 1: capa\nSlide 2: dica um',{color:'yellow'}));
  cards.push(card('dw2','VÍDEO - Depoimento de cliente',R('**Pergunta 1**\nComo você conheceu a loja?','**Pergunta 2**\nO que mais gosta no atendimento?\n\nFechamento: logo da loja + endereço.'),{cover:trDemoCover(['VÍDEO','Depoimento'],'#123047','#5CC8FF')}));
  cards.push(card('dw3','REELS - Ralo com vedação',R('Chega de mau cheiro voltando pelo ralo!','Temos ralos com tampa automática, que fecha sozinha quando a água para, e modelos com fechamento manual. Práticos e eficientes para a sua casa.'),{labels:['dl1']}));
  cards.push(card('dw3','MEME - Segunda-feira','',{}));
  cards.push(card('dw4','REELS - Bastidores da gravação','Mostrar a equipe montando o cenário, a luz e a câmera. Terminar com a frase: "tudo isso para você".',{cover:trDemoCover(['REELS','Bastidores'],'#6B3A00','#FFB547'),labels:['dl2']}));
  return{id:'DEMO',name:'Demonstração — Cliente Exemplo',url:'#',shortLink:'DEMO',dateLastActivity:act,prefs:{},labels:L,lists,cards,
    checklists:[{id:'dck1',idCard:'dc5',name:'Produção',pos:1,checkItems:[{id:'dci1',name:'Roteiro',state:'complete',pos:1},{id:'dci2',name:'Gravação',state:'incomplete',pos:2},{id:'dci3',name:'Edição',state:'incomplete',pos:3}]}]}}
async function trDemoApi(path,method,params){const B=TR.demoRaw;const clone=o=>JSON.parse(JSON.stringify(o));
  if(path==='/members/me')return{fullName:'Demonstração',username:'demo'};
  if(path==='/members/me/boards')return[{id:'DEMO',name:B.name,url:'#',shortLink:'DEMO'}];
  if(path==='/boards/DEMO')return params.fields==='dateLastActivity'?{id:'DEMO',dateLastActivity:B.dateLastActivity}:clone(B);
  let m=path.match(/^\/cards\/(\w+)$/);if(m){const c=B.cards.find(x=>x.id===m[1]);if(!c)throw new TrErr('Cartão não encontrado',404);
    if(method==='PUT'){for(const[k,v]of Object.entries(params)){if(k==='pos')c.pos=v==='bottom'?Math.max(...B.cards.map(x=>x.pos))+1000:+v;else if(k==='dueComplete')c.dueComplete=v===true||v==='true';else if(k==='due')c.due=v||null;else c[k]=v}c.dateLastActivity=B.dateLastActivity=new Date().toISOString()}
    return clone(c)}
  m=path.match(/^\/cards\/(\w+)\/checkItem\/(\w+)$/);if(m){for(const cl of B.checklists)for(const it of cl.checkItems)if(it.id===m[2])it.state=params.state;return{ok:1}}
  throw new TrErr('Indisponível na demonstração',400)}
ACT.trDemo=()=>{TR.demoRaw=trDemoBuild();TR.demo=true;TR.boards=[{id:'DEMO',name:TR.demoRaw.name}];TR.board=null;TR.sync={state:'idle',at:0,err:''};CV.view='trello';render();trSync()};
ACT.trDemoOff=()=>{TR.demo=false;TR.demoRaw=null;TR.board=null;TR.boards=null;TR.sync={state:'idle',at:0,err:''};for(const[k,e]of TR.imgs)if(e.url&&e.url.startsWith('data:'))TR.imgs.delete(k);render()};
