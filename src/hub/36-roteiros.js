/* ================= Gerar PDF de roteiros (a partir do Trello) =================
   Etapas: 1 origem (cliente, quadro, período, listas) → 2 seleção dos vídeos → 3 revisão → 4 prévia e exportação.
   O texto vem do Trello sem ser reescrito; edições feitas aqui valem só para o PDF e nunca voltam para o Trello. */
const RT={};
let pdfLibP=null;
function loadPdfLib(){if(window.PDFLib)return Promise.resolve(window.PDFLib);if(pdfLibP)return pdfLibP;
  pdfLibP=new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js';s.onload=()=>res(window.PDFLib);s.onerror=()=>{pdfLibP=null;rej(new Error('lib'))};document.head.appendChild(s)});return pdfLibP}

/* ---------- Classificação dos cartões ---------- */
const rtIsHeader=c=>{const n=(c.name||'').trim();return !n||/^[.\-–—_·•*\s]+$/.test(n)};
function rtFormat(c,board){if(RT.forced&&RT.forced[c.id]!=null)return RT.forced[c.id]?'Vídeo':'Outro';
  if(rtIsHeader(c))return 'Capa da semana';const labels=c.idLabels.map(id=>(board.labels[id]||{}).name||'').join(' ');const t=c.name+' '+labels;
  if(/roteiro\s+de\s+v[íi]deo/i.test(t))return 'Vídeo';if(/\breels?\b/i.test(t))return 'Reels';if(/\bv[íi]deos?\b/i.test(t))return 'Vídeo';
  if(/carross?el|carousel/i.test(t))return 'Carrossel';if(/\bstor(y|ies)\b/i.test(t))return 'Stories';if(/\bposts?\b|est[áa]tic|\barte\b|\bmeme\b/i.test(t))return 'Post';return 'Outro'}
const rtIsVideo=f=>f==='Reels'||f==='Vídeo';
function rtWeekLabel(board,listId){const sel=board.lists.filter(l=>RT.lists.has(l.id));const i=sel.findIndex(l=>l.id===listId);const l=board.lists.find(x=>x.id===listId);
  return l&&/[\p{L}\p{N}]/u.test(l.name)?l.name:'Semana '+pad(i+1)}
/** Tira do roteiro só os parágrafos marcados como internos (Obs., Nota interna…). Nada mais é alterado. */
function rtCleanDesc(t){const paras=String(t||'').replace(/\r/g,'').split(/\n{2,}/);const keep=[],removed=[];
  for(const p of paras){if(/^\s*(\*\*|__)?\s*(obs\.?|observa[çc](ão|ões)|notas?\s+internas?|interno|anota[çc](ão|ões)\s+internas?|briefing\s+interno|n[ãa]o\s+(publicar|incluir))\b/i.test(p))removed.push(p);else keep.push(p)}
  return{text:keep.join('\n\n').trim(),removed}}
const rtMes=m=>{const n=MES[m-1];return n[0].toUpperCase()+n.slice(1)};
const rtSlug=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-+|-+$/g,'');

/* ---------- Abrir ---------- */
ACT.rtOpen=()=>{if(!trOn()){toast('Conecte o Trello primeiro.','err');return}
  const td=today();let y=+td.slice(0,4),m=+td.slice(5,7);if(+td.slice(8,10)>=20){m++;if(m>12){m=1;y++}}
  const bid=trBoardId();const bname=(TR.board&&TR.board.name)||'';
  const guess=S.clients.find(c=>c.trello&&TR.board&&(c.trello.includes('/b/'+TR.board.shortLink)))||S.clients.find(c=>bname&&normName(bname).includes(normName(c.name)))||null;
  Object.assign(RT,{step:1,boardId:bid,board:null,fetchedAt:0,clientId:guess?guess.id:'',clientName:guess?guess.name:(TR.demo?'Cliente Exemplo':''),month:m,year:y,period:rtMes(m)+' '+y,periodEdited:false,title:'ROTEIROS',
    lists:null,sel:new Set(),forced:{},items:[],removedSel:new Set()});
  RT.m=modal({title:'Gerar PDF de roteiros',sub:'Com base no Trello · as edições valem só para o PDF',cls:'wide rt-modal',body:'<div id="rt-body"></div>',foot:'<div id="rt-foot" style="width:100%"></div>',onClose:()=>{if(RT.pdfUrl)URL.revokeObjectURL(RT.pdfUrl);RT.pdfUrl=null;RT.m=null}});
  rtDraw()};
function rtSteps(){const st=['Origem','Vídeos','Revisão','Prévia'];return `<div class="rt-steps">${st.map((s,i)=>`<span class="${RT.step===i+1?'on':RT.step>i+1?'done':''}"><b>${i+1}</b>${s}</span>`).join('')}</div>`}
function rtDraw(){if(!RT.m)return;const b=$('#rt-body',RT.m),f=$('#rt-foot',RT.m);const fn=[null,rtStep1,rtStep2,rtStep3,rtStep4][RT.step];const r=fn();b.innerHTML=rtSteps()+r.body;f.innerHTML=r.foot;r.mount&&r.mount();$('.mbody',RT.m).scrollTop=0}

/* ---------- 1. Origem ---------- */
function rtStep1(){const boards=TR.boards||(TR.board?[{id:TR.board.id,name:TR.board.name}]:[]);const brd=RT.board&&RT.board.id===RT.boardId?RT.board:TR.board&&TR.board.id===RT.boardId?TR.board:trLoadCache(RT.boardId);
  if(brd&&!RT.lists)RT.lists=new Set(brd.lists.map(l=>l.id));
  const body=`<div class="form-grid"><label class="f">Cliente<select class="in" data-rt="clientId"><option value="">— outro (digitar) —</option>${S.clients.filter(c=>c.status!=='inativo').sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(c=>`<option value="${c.id}" ${c.id===RT.clientId?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
   <label class="f">Nome no PDF<input class="in" data-rt="clientName" value="${esc(RT.clientName)}" placeholder="Nome do cliente"></label>
   <label class="f full">Quadro do Trello<select class="in" data-rt="boardId">${boards.map(x=>`<option value="${x.id}" ${x.id===RT.boardId?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
   <label class="f">Mês<select class="in" data-rt="month">${MES.map((n,i)=>`<option value="${i+1}" ${i+1===RT.month?'selected':''}>${rtMes(i+1)}</option>`).join('')}</select></label>
   <label class="f">Ano<input class="in" type="number" min="2020" max="2100" data-rt="year" value="${RT.year}"></label>
   <label class="f full">Período escrito no PDF <span class="hint">pode digitar outro</span><input class="in" data-rt="period" value="${esc(RT.period)}"></label></div>
   <div class="row between" style="margin-top:6px"><b class="small">Listas (semanas)</b>${brd?`<span class="row" style="gap:6px"><button class="btn xs ghost" data-rtl="all">Todas</button><button class="btn xs ghost" data-rtl="none">Nenhuma</button></span>`:''}</div>
   ${brd?`<div class="rt-lists">${brd.lists.map((l,i)=>{const n=brd.cards.filter(c=>c.idList===l.id).length;return `<label class="rt-list ${RT.lists.has(l.id)?'on':''}"><input type="checkbox" data-rtlist="${l.id}" ${RT.lists.has(l.id)?'checked':''}><span><b>${esc(/[\p{L}\p{N}]/u.test(l.name)?l.name:'Lista '+(i+1)+' (“'+l.name+'”)')}</b><span class="muted xs">${n} cartões</span></span></label>`}).join('')}</div>`:`<p class="muted small">As listas aparecem depois de carregar o quadro.</p>`}
   <p class="muted xs" style="margin-top:10px">Ao continuar, o HUB busca a versão mais recente do quadro no Trello.</p>`;
  return{body,foot:`<div class="r"><button class="btn ghost" data-rtx>Cancelar</button><button class="btn pri" data-rtgo>${ic('refresh','sm')}Atualizar do Trello e continuar</button></div>`,mount(){const m=RT.m;
    $('[data-rt=boardId]',m).onchange=e=>{RT.boardId=e.target.value;RT.board=null;RT.lists=null;RT.sel=new Set();RT.items=[];rtDraw();rtLoadBoard(false)};
    $$('[data-rt]:not([data-rt=boardId])',m).forEach(el=>el.onchange=el.oninput=()=>{const k=el.dataset.rt;let v=el.value;
      if(k==='month'||k==='year'){RT[k]=+v;if(!RT.periodEdited){RT.period=rtMes(RT.month)+' '+RT.year;$('[data-rt=period]',m).value=RT.period}return}
      if(k==='period'){RT.period=v;RT.periodEdited=true;return}
      if(k==='clientId'){RT.clientId=v;const c=client(v);if(c){RT.clientName=c.name;$('[data-rt=clientName]',m).value=c.name}return}
      RT[k]=v});
    $$('[data-rtlist]',m).forEach(el=>el.onchange=()=>{el.checked?RT.lists.add(el.dataset.rtlist):RT.lists.delete(el.dataset.rtlist);el.closest('.rt-list').classList.toggle('on',el.checked)});
    $$('[data-rtl]',m).forEach(el=>el.onclick=()=>{const brd2=rtBoard();if(!brd2)return;RT.lists=new Set(el.dataset.rtl==='all'?brd2.lists.map(l=>l.id):[]);rtDraw()});
    $('[data-rtx]',m).onclick=()=>m.close();
    $('[data-rtgo]',m).onclick=async()=>{if(!RT.clientName.trim()){toast('Informe o cliente.','err');return}const ok=await rtLoadBoard(true);if(!ok)return;if(!RT.lists.size){toast('Escolha pelo menos uma lista.','err');return}
      if(!RT.sel.size)rtAutoSelect();RT.step=2;rtDraw()};
    if(!brd)rtLoadBoard(false)}}}
const rtBoard=()=>RT.board||(TR.board&&TR.board.id===RT.boardId?TR.board:null)||trLoadCache(RT.boardId);
/** Busca o quadro mais recente. Se o Trello não responder, só usa a cópia guardada com confirmação explícita. */
async function rtLoadBoard(strict){const btn=RT.m&&$('[data-rtgo]',RT.m);if(btn){btn.disabled=true;btn.innerHTML=ic('refresh','sm')+'Buscando no Trello…'}
  try{const b=await trFetchBoard(RT.boardId);RT.board=b;RT.fetchedAt=Date.now();trStoreCache(b);if(TR.board&&TR.board.id===b.id){TR.board=b;trRepaint()}
    if(!RT.lists)RT.lists=new Set(b.lists.map(l=>l.id));else for(const id of [...RT.lists])if(!b.lists.some(l=>l.id===id))RT.lists.delete(id);
    if(!strict)rtDraw();return true}
  catch(e){const cache=rtBoard();if(btn){btn.disabled=false;btn.innerHTML=ic('refresh','sm')+'Atualizar do Trello e continuar'}
    if(!strict){toast('Trello indisponível: '+e.message,'err');return false}
    if(!cache){toast('Não foi possível buscar o quadro no Trello ('+e.message+') e não há cópia salva.','err');return false}
    const ok=await confirmDlg('O Trello não respondeu','Não consegui buscar a versão atual ('+esc(e.message)+'). Posso usar a última cópia salva neste aparelho, de <b>'+trWhen(cache.at)+'</b>. Ela pode estar desatualizada.',{ok:'Usar cópia de '+trWhen(cache.at),danger:false});
    if(!ok)return false;RT.board=cache;RT.fetchedAt=cache.at;RT.stale=true;if(!RT.lists)RT.lists=new Set(cache.lists.map(l=>l.id));return true}}
function rtAutoSelect(){const b=rtBoard();RT.sel=new Set(b.cards.filter(c=>RT.lists.has(c.idList)&&rtIsVideo(rtFormat(c,b))).map(c=>c.id))}

/* ---------- 2. Seleção ---------- */
function rtStep2(){const b=rtBoard();const lists=b.lists.filter(l=>RT.lists.has(l.id));const nv=b.cards.filter(c=>RT.lists.has(c.idList)&&rtIsVideo(rtFormat(c,b))).length;
  const body=`${RT.stale?`<div class="note y">${ic('alert','sm')}<span>Usando a cópia salva de ${trWhen(RT.fetchedAt)} — o Trello não respondeu.</span></div>`:''}
   <div class="row wrap rt-tools"><span class="muted small"><b id="rt-count">${RT.sel.size}</b> selecionados · ${nv} identificados como vídeo</span><span class="grow"></span><button class="btn xs" data-rts="video">Só vídeos</button><button class="btn xs ghost" data-rts="all">Selecionar todos</button><button class="btn xs ghost" data-rts="none">Limpar</button></div>
   ${lists.map(l=>{const cards=b.cards.filter(c=>c.idList===l.id);return `<div class="rt-week"><div class="row between rt-wh"><b>${esc(rtWeekLabel(b,l.id))}</b><span class="row" style="gap:6px"><button class="btn xs ghost" data-rtw="${l.id}" data-on="1">Marcar semana</button><button class="btn xs ghost" data-rtw="${l.id}" data-on="0">Desmarcar</button></span></div>
    ${cards.length?cards.map(c=>{const f=rtFormat(c,b);const src=trCoverSrc(c);const labels=c.idLabels.map(id=>b.labels[id]).filter(Boolean);
     return `<label class="rt-card ${RT.sel.has(c.id)?'on':''}"><input type="checkbox" data-rtc="${c.id}" ${RT.sel.has(c.id)?'checked':''}><span class="rt-thumb" ${src?`data-img="${esc(src.key)}" data-card="${c.id}"`:''}>${src?'':ic('image','sm')}</span>
      <span class="grow minw"><b class="ell">${esc(c.name||'(sem título)')}</b><span class="row wrap" style="gap:4px;margin-top:3px"><span class="tag ${rtIsVideo(f)?'g':''}">${f}</span>${labels.map(x=>`<span class="tr-label" style="background:${trColor(x.color)||'var(--sub2)'};color:${trInk(x.color)}">${esc(x.name)}</span>`).join('')}${c.desc?'':'<span class="tag y">sem roteiro</span>'}</span></span>
      <button class="btn xs ghost" data-rtf="${c.id}" title="Classificar manualmente">${rtIsVideo(f)?'Não é vídeo':'É vídeo'}</button></label>`}).join(''):'<p class="muted small">Lista vazia.</p>'}</div>`}).join('')}`;
  return{body,foot:`<div class="row between" style="width:100%"><button class="btn ghost" data-rtb>${ic('arrowl','sm')}Voltar</button><button class="btn pri" data-rtn>Revisar ${ic('arrowr','sm')}</button></div>`,mount(){const m=RT.m;trHydrateImgs(m);
    const cnt=()=>{$('#rt-count',m).textContent=RT.sel.size};
    $$('[data-rtc]',m).forEach(el=>el.onchange=()=>{el.checked?RT.sel.add(el.dataset.rtc):RT.sel.delete(el.dataset.rtc);el.closest('.rt-card').classList.toggle('on',el.checked);cnt()});
    $$('[data-rts]',m).forEach(el=>el.onclick=()=>{const k=el.dataset.rts;if(k==='video')rtAutoSelect();else RT.sel=new Set(k==='all'?b.cards.filter(c=>RT.lists.has(c.idList)).map(c=>c.id):[]);rtDraw()});
    $$('[data-rtw]',m).forEach(el=>el.onclick=e=>{e.preventDefault();for(const c of b.cards.filter(c=>c.idList===el.dataset.rtw))el.dataset.on==='1'?RT.sel.add(c.id):RT.sel.delete(c.id);rtDraw()});
    $$('[data-rtf]',m).forEach(el=>el.onclick=e=>{e.preventDefault();const c=b.cards.find(x=>x.id===el.dataset.rtf);const isV=rtIsVideo(rtFormat(c,b));RT.forced[c.id]=!isV;if(!isV)RT.sel.add(c.id);rtDraw()});
    $('[data-rtb]',m).onclick=()=>{RT.step=1;rtDraw()};
    $('[data-rtn]',m).onclick=()=>{if(!RT.sel.size){toast('Selecione pelo menos um vídeo.','err');return}rtBuildItems();RT.step=3;rtDraw()}}}}

/* ---------- 3. Revisão ---------- */
function rtBuildItems(){const b=rtBoard();const prev=new Map(RT.items.map(i=>[i.cardId,i]));const out=[];
  for(const l of b.lists)if(RT.lists.has(l.id))for(const c of b.cards.filter(x=>x.idList===l.id&&RT.sel.has(x.id))){
    if(prev.has(c.id)){out.push(prev.get(c.id));continue}
    const cl=rtCleanDesc(c.desc);const nm=rtSplitName(c.name,rtFormat(c,b));out.push({cardId:c.id,kind:nm.kind,title:nm.title,link:rtFindLink(c),week:l.id,roteiro:cl.text,removed:cl.removed,img:trCoverSrc(c)?{kind:'trello'}:{kind:'none'},snapAct:c.act,snapDesc:c.desc,snapName:c.name,changed:false})}
  // mantém a ordem manual de quem já estava na revisão
  const order=RT.items.map(i=>i.cardId);out.sort((x,y)=>{const a=order.indexOf(x.cardId),bb=order.indexOf(y.cardId);return a<0||bb<0?0:a-bb});RT.items=out}
/** "REELS - Produtos para carro" → tipo REELS + título "Produtos para carro" (o texto em si não muda). */
function rtSplitName(name,fmt){const m=String(name||'').match(/^\s*(reels?|v[íi]deos?|roteiro\s+de\s+v[íi]deo)\s*[-–—:|]\s*(.+)$/i);
  const kind=/v[íi]deo/i.test(m?m[1]:fmt)&&!/reels?/i.test(m?m[1]:'')?'VÍDEO':'REELS';return{kind,title:m?m[2].trim():String(name||'').trim()}}
/** Link do vídeo de referência: o que você já usou neste cartão, ou um link de Instagram/Pinterest/TikTok/YouTube que esteja no cartão. */
const RT_LINK_RE=/https?:\/\/[^\s<>()"]*(instagram\.com|pinterest\.|pin\.it|tiktok\.com|youtu\.?be|vimeo\.com|behance\.net|drive\.google\.com)[^\s<>()"]*/i;
function rtFindLink(c){const saved=(S.rtLinks||{})[c.id];if(saved)return saved;const a=(c.attachments||[]).find(x=>!x.isUpload&&RT_LINK_RE.test(x.url||''));if(a)return a.url;const m=String(c.desc||'').match(RT_LINK_RE);return m?m[0]:''}
const rtWeeks=()=>{const b=rtBoard();return b.lists.filter(l=>RT.lists.has(l.id)).map(l=>({id:l.id,label:rtWeekLabel(b,l.id)}))};
function rtOrdered(){const w=rtWeeks().map(x=>x.id);return [...RT.items].sort((a,b)=>w.indexOf(a.week)-w.indexOf(b.week)||RT.items.indexOf(a)-RT.items.indexOf(b))}
const rtHasEmoji=t=>/[^\u0000-ÿ–—‘’“”•…€™\n]/.test(t||'');
function rtStep3(){const b=rtBoard();const weeks=rtWeeks();const items=rtOrdered();let n=0;
  const body=`<div class="form-grid"><label class="f">Título da capa<input class="in" data-rtd="title" value="${esc(RT.title)}"></label><label class="f">Cliente<input class="in" data-rtd="clientName" value="${esc(RT.clientName)}"></label><label class="f full">Mês e ano (capa e última página)<input class="in" data-rtd="period" value="${esc(RT.period)}"></label></div>
   ${weeks.map(w=>{const its=items.filter(i=>i.week===w.id);if(!its.length)return '';return `<div class="rt-week"><div class="rt-wh"><b>${esc(w.label)}</b></div>${its.map(it=>{n++;const c=b.cards.find(x=>x.id===it.cardId);const idx=RT.items.indexOf(it);
    return `<div class="rt-item ${it.roteiro.trim()?'':'missing'} ${it.changed?'changed':''}" data-rti="${idx}"><div class="rt-item-h"><select class="in rt-kind" data-rtf2="kind" title="Tipo">${['REELS','VÍDEO'].map(k=>`<option ${k===it.kind?'selected':''}>${k}</option>`).join('')}</select><span class="rt-num">${pad(n)}</span><input class="in" data-rtf2="title" value="${esc(it.title)}" title="Título"><select class="in" data-rtf2="week" title="Semana">${weeks.map(x=>`<option value="${x.id}" ${x.id===it.week?'selected':''}>${esc(x.label)}</option>`).join('')}</select>
      <span class="row" style="gap:2px"><button class="btn xs ghost icon-only" data-rtm="-1" title="Subir">${ic('cu','sm')}</button><button class="btn xs ghost icon-only" data-rtm="1" title="Descer">${ic('cd','sm')}</button><button class="btn xs ghost icon-only danger" data-rtdel title="Tirar do PDF">${ic('trash','sm')}</button></span></div>
     ${it.changed?`<div class="note y">${ic('alert','sm')}<span>Este cartão mudou no Trello depois que você começou. <button class="btn xs" data-rtupd>Usar texto atual do Trello</button></span></div>`:''}
     <div class="rt-item-b"><div class="rt-img">${it.img.kind==='custom'?`<img src="${esc(it.img.url)}" alt="">`:it.img.kind==='trello'&&c&&trCoverSrc(c)?`<span class="rt-thumb big" data-img="${esc(trCoverSrc(c).key)}" data-card="${c.id}"></span>`:`<span class="rt-noimg">${ic('image')}<span class="xs muted">Sem imagem</span></span>`}
       <div class="row wrap" style="gap:4px;margin-top:6px"><button class="btn xs" data-rtimg>Trocar</button>${it.img.kind!=='none'?'<button class="btn xs ghost" data-rtnoimg>Remover</button>':''}${it.img.kind!=='trello'&&c&&trCoverSrc(c)?'<button class="btn xs ghost" data-rtimgr>Usar a capa</button>':''}</div></div>
      <div class="grow minw"><textarea class="in rt-text" data-rtf2="roteiro" rows="${Math.min(16,Math.max(6,it.roteiro.split('\n').length+1))}" placeholder="Sem roteiro no Trello — escreva aqui ou tire este vídeo do PDF">${esc(it.roteiro)}</textarea>
       ${it.removed.length?`<p class="muted xs">${it.removed.length} trecho(s) interno(s) não entram no PDF. <button class="link xs" data-rtrest>Incluir mesmo assim</button></p>`:''}<label class="f rt-link">Link do modelo <span class="hint">Instagram, Pinterest… vira link clicável no PDF</span><input class="in" data-rtf2="link" inputmode="url" placeholder="https://www.instagram.com/reel/…" value="${esc(it.link||'')}"></label></div></div></div>`}).join('')}</div>`}).join('')}
   <input type="file" accept="image/*" id="rt-file" hidden>`;
  return{body,foot:`<div class="row between" style="width:100%"><button class="btn ghost" data-rtb>${ic('arrowl','sm')}Vídeos</button><span class="muted small">${RT.items.length} vídeo(s)${RT.items.some(i=>!i.roteiro.trim())?` · <b style="color:var(--warn)">${RT.items.filter(i=>!i.roteiro.trim()).length} sem roteiro</b>`:''}</span><button class="btn pri" data-rtn>Gerar prévia ${ic('arrowr','sm')}</button></div>`,mount(){const m=RT.m;trHydrateImgs(m);
    $$('[data-rtd]',m).forEach(el=>el.oninput=()=>{RT[el.dataset.rtd]=el.value});
    const it=el=>RT.items[+el.closest('[data-rti]').dataset.rti];
    $$('[data-rtf2]',m).forEach(el=>{el.oninput=()=>{it(el)[el.dataset.rtf2]=el.value;if(el.dataset.rtf2==='link'){el.classList.toggle('bad',!!el.value.trim()&&!/^https?:\/\/\S+$/i.test(el.value.trim()))}if(el.dataset.rtf2==='roteiro')el.closest('.rt-item').classList.toggle('missing',!el.value.trim())};if(el.tagName==='SELECT')el.onchange=()=>{it(el)[el.dataset.rtf2]=el.value;if(el.dataset.rtf2==='week')rtDraw()}});
    $$('[data-rtm]',m).forEach(el=>el.onclick=()=>{const x=it(el);const ord=rtOrdered().filter(i=>i.week===x.week);const j=ord.indexOf(x)+(+el.dataset.rtm);if(j<0||j>=ord.length)return;const y=ord[j];const a=RT.items.indexOf(x),bb=RT.items.indexOf(y);RT.items[a]=y;RT.items[bb]=x;rtDraw()});
    $$('[data-rtdel]',m).forEach(el=>el.onclick=()=>{const x=it(el);RT.items.splice(RT.items.indexOf(x),1);RT.sel.delete(x.cardId);rtDraw()});
    $$('[data-rtrest]',m).forEach(el=>el.onclick=()=>{const x=it(el);x.roteiro=[x.roteiro,...x.removed].filter(Boolean).join('\n\n');x.removed=[];rtDraw()});
    $$('[data-rtupd]',m).forEach(el=>el.onclick=()=>{const x=it(el);const c=rtBoard().cards.find(k=>k.id===x.cardId);if(!c)return;const cl=rtCleanDesc(c.desc);Object.assign(x,{roteiro:cl.text,removed:cl.removed,title:c.name,snapAct:c.act,snapDesc:c.desc,snapName:c.name,changed:false});rtDraw()});
    $$('[data-rtnoimg]',m).forEach(el=>el.onclick=()=>{it(el).img={kind:'none'};rtDraw()});
    $$('[data-rtimgr]',m).forEach(el=>el.onclick=()=>{it(el).img={kind:'trello'};rtDraw()});
    $$('[data-rtimg]',m).forEach(el=>el.onclick=()=>{const x=it(el);const f=$('#rt-file',m);f.value='';f.onchange=()=>{const file=f.files[0];if(!file)return;const fr=new FileReader();fr.onload=()=>{x.img={kind:'custom',url:fr.result};rtDraw()};fr.readAsDataURL(file)};f.click()});
    $('[data-rtb]',m).onclick=()=>{RT.step=2;rtDraw()};
    $('[data-rtn]',m).onclick=async()=>{if(!RT.items.length){toast('Nenhum vídeo no PDF.','err');return}
      const bad=RT.items.find(i=>i.link&&i.link.trim()&&!/^https?:\/\/\S+$/i.test(i.link.trim()));if(bad){toast('O link do modelo de “'+bad.title+'” precisa começar com https://','err');return}
      // guarda os links por cartão do Trello, para virem preenchidos na próxima vez
      S.rtLinks=S.rtLinks||{};let ch=false;for(const i of RT.items){const v=(i.link||'').trim();if(v&&S.rtLinks[i.cardId]!==v){S.rtLinks[i.cardId]=v;ch=true}}if(ch)save('rtLinks');
      const miss=RT.items.filter(i=>!i.roteiro.trim());if(miss.length){const ch=await rtMissingDlg(miss);if(ch==='fill'){const el=$('.rt-item.missing textarea',m);el&&el.focus();el&&el.scrollIntoView({block:'center'});return}if(ch==='remove'){RT.items=RT.items.filter(i=>i.roteiro.trim());miss.forEach(i=>RT.sel.delete(i.cardId));if(!RT.items.length){rtDraw();return}}if(!ch)return}
      RT.step=4;rtDraw()}}}}
function rtMissingDlg(miss){return new Promise(res=>{let done=false;const m=modal({title:'Vídeos sem roteiro',body:`<p class="ink2">${miss.length} vídeo(s) estão sem roteiro:</p><ul class="small" style="margin:8px 0 0 18px">${miss.map(i=>`<li>${esc(i.title)}</li>`).join('')}</ul>`,
  foot:`<div class="r"><button class="btn ghost" data-a1>Preencher agora</button><button class="btn ghost" data-a2>Tirar do PDF</button><button class="btn pri" data-a3>Continuar assim</button></div>`,onClose:()=>{if(!done)res(null)}});
  const fin=v=>()=>{done=true;m.close();res(v)};$('[data-a1]',m).onclick=fin('fill');$('[data-a2]',m).onclick=fin('remove');$('[data-a3]',m).onclick=fin('proceed')})}

/* ---------- 4. Prévia e exportação ---------- */
function rtStep4(){return{body:`<div class="rt-preview" id="rt-pv"><p class="muted" style="padding:30px;text-align:center">${ic('refresh','sm')} Montando a prévia…</p></div>`,
  foot:`<div class="row between" style="width:100%"><button class="btn ghost" data-rtb>${ic('arrowl','sm')}Voltar e editar</button><span class="muted small" id="rt-fname"></span><button class="btn pri" data-rtexp disabled>${ic('download','sm')}Exportar PDF</button></div>`,
  async mount(){const m=RT.m;$('[data-rtb]',m).onclick=()=>{RT.step=3;rtDraw()};
    let bytes;try{bytes=await rtBuildPdf()}catch(e){console.warn(e);$('#rt-pv',m).innerHTML=`<div class="card">${empty('alert','Não foi possível montar o PDF',e.message==='lib'?'O gerador de PDF não carregou (sem internet?). Tente de novo.':esc(e.message||''),'<button class="btn" data-rtagain>Tentar de novo</button>')}</div>`;const a=$('[data-rtagain]',m);if(a)a.onclick=()=>rtDraw();return}
    if(!RT.m||RT.step!==4)return;if(RT.pdfUrl)URL.revokeObjectURL(RT.pdfUrl);const blob=new Blob([bytes],{type:'application/pdf'});RT.pdfUrl=URL.createObjectURL(blob);RT.pdfBlob=blob;
    $('#rt-pv',m).innerHTML=(RT.fontsOk?'':`<div class="note y" style="margin-bottom:8px">${ic('alert','sm')}<span>As fontes da marca (Anton, Fredoka e Open Sans) não carregaram — sem internet? O PDF usou fontes parecidas. Conecte-se e gere de novo.</span></div>`)+`<iframe title="Prévia do PDF" src="${RT.pdfUrl}#view=FitH"></iframe><p class="muted xs" style="margin-top:6px">Se a prévia não aparecer no celular, use Exportar — o arquivo é o mesmo.</p>`;$('#rt-fname',m).textContent=rtFileName();
    const ex=$('[data-rtexp]',m);ex.disabled=false;ex.onclick=()=>rtExport()}}}
function rtFileName(){return `Cronograma-Roteiros-${rtSlug(RT.clientName)||'Cliente'}-${rtSlug(RT.period)||RT.year}.pdf`.replace(/-de-(\d{4})\.pdf$/,'-$1.pdf')}
/** Antes de exportar: confere no Trello se algum cartão escolhido mudou. Nunca troca as suas edições sem perguntar. */
async function rtExport(){const m=RT.m;const ex=$('[data-rtexp]',m);ex.disabled=true;ex.innerHTML=ic('refresh','sm')+'Conferindo no Trello…';
  let fresh=null,err='';try{fresh=await trFetchBoard(RT.boardId);RT.board=fresh;trStoreCache(fresh);RT.stale=false}catch(e){err=e.message}
  ex.disabled=false;ex.innerHTML=ic('download','sm')+'Exportar PDF';
  if(!fresh){if(!await confirmDlg('Não deu para conferir no Trello','O Trello não respondeu ('+esc(err)+'). O PDF será gerado com os dados de '+trWhen(RT.fetchedAt)+' e as suas edições.',{ok:'Exportar mesmo assim',danger:false}))return}
  else{const changed=RT.items.filter(i=>{const c=fresh.cards.find(x=>x.id===i.cardId);return !c||c.act!==i.snapAct&&(c.desc!==i.snapDesc||c.name!==i.snapName)});
    if(changed.length){changed.forEach(i=>i.changed=true);
      const go=await confirmDlg('Alguns cartões mudaram no Trello',`${changed.length} cartão(ões) foram alterados no Trello depois que você começou: ${changed.map(i=>'<b>'+esc(i.title)+'</b>').join(', ')}. O PDF usa a sua versão revisada. Quer revisar antes?`,{ok:'Exportar com a minha versão',danger:false});
      if(!go){RT.step=3;rtDraw();return}}}
  await saveDownload(rtFileName(),RT.pdfBlob)}

/* ---------- Montagem do PDF — modelo Criô (Canva) ----------
   Cada página é desenhada num canvas de 1860×2631 (as mesmas medidas do modelo), com as fontes da marca
   (Anton, Fredoka SemiExpanded e Open Sans, do Google Fonts), e vira uma página A4 do PDF.
   Por cima vão os links clicáveis e uma camada de texto invisível (para buscar e copiar). */
const RTC={blue:'#28466e',cream:'#f1e9d5',black:'#000000',white:'#ffffff'};
const RTW=1860,RTH=2631;
const RT_FONT={anton:'Anton, Impact, "Arial Narrow", sans-serif',fred:'Fredoka, "Arial Rounded MT Bold", Arial, sans-serif',open:'"Open Sans", Arial, sans-serif'};
async function rtFontsReady(){if(!document.getElementById('rt-fonts')){const l=document.createElement('link');l.id='rt-fonts';l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Anton&family=Fredoka:wdth,wght@75..125,300..700&family=Open+Sans:wght@400;600;700&display=swap';document.head.appendChild(l);await new Promise(r=>{l.onload=l.onerror=r;setTimeout(r,5000)})}
  const specs=['400 40px Anton','400 40px Fredoka','400 40px "Open Sans"','600 40px "Open Sans"'];
  try{await Promise.race([Promise.all(specs.map(x=>document.fonts.load(x,'Aáç'))),new Promise(r=>setTimeout(r,7000))])}catch(e){}
  const has=f=>[...document.fonts].some(x=>x.family.replace(/["']/g,'')===f&&x.status==='loaded');return has('Anton')&&has('Fredoka')&&has('Open Sans')}
function rtCtx(){const cv=document.createElement('canvas');cv.width=RTW;cv.height=RTH;const g=cv.getContext('2d');g.textBaseline='alphabetic';return{cv,g}}
function rtSetFont(g,fam,size,{weight=400,spacing=0,stretch=false}={}){g.font=`${weight} ${size}px ${RT_FONT[fam]}`;try{g.fontStretch=stretch?'semi-expanded':'normal'}catch(e){}try{g.letterSpacing=spacing+'px'}catch(e){}}
/** Texto na posição do modelo: `top` = topo da caixa da letra (como no Canva). Devolve a largura. */
function rtText(P,t,x,top,fam,size,{color=RTC.blue,align='left',weight=400,spacing=0,stretch=false,maxW=0}={}){const g=P.g;
  rtSetFont(g,fam,size,{weight,spacing,stretch});let w=g.measureText(t).width-(spacing?spacing:0);
  if(maxW&&w>maxW){const k=maxW/w;size*=k;spacing*=k;rtSetFont(g,fam,size,{weight,spacing,stretch});w=g.measureText(t).width-(spacing?spacing:0)}
  const m=g.measureText('Hg');const desc=m.fontBoundingBoxDescent!=null?m.fontBoundingBoxDescent:size*.24;const base=top+size-desc;
  const x0=align==='center'?x-w/2:align==='right'?x-w:x;g.fillStyle=color;g.textAlign='left';g.fillText(t,x0,base);
  P.txt.push({t,x:x0,y:base,size});return w}
function rtLine(P,x1,y,x2,color,lw=2.4){const g=P.g;g.strokeStyle=color;g.lineWidth=lw;g.beginPath();g.moveTo(x1,y);g.lineTo(x2,y);g.stroke()}
const rtLoadImg=src=>new Promise(res=>{if(!src){res(null);return}const im=new Image();im.onload=()=>res(im);im.onerror=()=>res(null);im.src=src});
function rtWrap(g,text,maxW){const out=[];for(const raw of String(text||'').replace(/\r/g,'').split('\n')){
  const bold=/^\s*(\*\*|__).+(\*\*|__)\s*$/.test(raw)||/^#{1,3}\s/.test(raw);const t=raw.replace(/\*\*|__/g,'').replace(/^#{1,3}\s/,'').replace(/^\\#/,'#').replace(/^(\s*)[-*]\s+/,'$1• ');
  if(!t.trim()){out.push({t:'',bold});continue}rtSetFont(g,'open',33,{weight:bold?600:400});let line='';
  for(const word of t.split(/(\s+)/)){if(!word)continue;const tt=line+word;if(g.measureText(tt).width<=maxW||!line.trim()){if(g.measureText(tt).width>maxW&&!line.trim()){let w='';for(const ch of word){if(g.measureText(w+ch).width>maxW){out.push({t:w,bold});w=''}w+=ch}line=w}else line=tt}else{out.push({t:line.trimEnd(),bold});line=word.trimStart()}}
  out.push({t:line.trimEnd(),bold})}while(out.length&&!out[out.length-1].t)out.pop();return out}
/** Moldura de câmera do modelo (borda, cantos, bateria, REC, foco e tempo), girada. */
function rtFrame(P,img,cx,cy,deg){const g=P.g,W=484,H=726;g.save();g.translate(cx,cy);g.rotate(deg*Math.PI/180);g.translate(-W/2,-H/2);
  g.fillStyle='#8a8a8a';g.fillRect(0,0,W,H);
  if(img){const k=Math.max(W/img.width,H/img.height);const iw=img.width*k,ih=img.height*k;g.save();g.beginPath();g.rect(0,0,W,H);g.clip();g.drawImage(img,(W-iw)/2,(H-ih)/2,iw,ih);g.restore()}
  g.shadowColor='rgba(0,0,0,.25)';g.shadowBlur=4;g.strokeStyle='#fff';g.fillStyle='#fff';g.lineWidth=2.2;g.strokeRect(1,1,W-2,H-2);
  const L=(x,y,dx,dy,len)=>{g.beginPath();g.moveTo(x+dx*len,y);g.lineTo(x,y);g.lineTo(x,y+dy*len);g.stroke()};const m=22,len=56;
  L(m,m,1,1,len);L(W-m,m,-1,1,len);L(m,H-m,1,-1,len);L(W-m,H-m,-1,-1,len);
  const c=22,fx=W/2,fy=H/2-10,f=34;L(fx-f,fy-f,1,1,c);L(fx+f,fy-f,-1,1,c);L(fx-f,fy+f,1,-1,c);L(fx+f,fy+f,-1,-1,c);
  g.lineWidth=2;g.strokeRect(44,50,38,16);g.fillRect(83,54,3,8);for(let i=0;i<5;i++)g.fillRect(48+i*7,54,5,8);
  g.fillStyle='#ff1a1a';g.beginPath();g.arc(W-92,58,7,0,7);g.fill();g.fillStyle='#fff';g.font=`400 22px ${RT_FONT.open}`;try{g.letterSpacing='0px'}catch(e){}g.fillText('REC',W-80,66);
  g.font=`400 24px ${RT_FONT.open}`;g.textAlign='center';g.fillText('00:10:26:13',W/2,H-34);g.textAlign='left';g.restore()}
/** Bloco de um vídeo. slot 0 = metade de cima (imagem à esquerda), 1 = metade de baixo (imagem à direita). */
function rtBlock(P,v,slot,lines,{img,full=false,cont=false}){const o=slot?1134:0,imgLeft=slot===0;
  if(!cont)rtText(P,`${v.kind} ${pad(v.n)} - ${v.title.toUpperCase()}`,930,280+o,'fred',52.6,{align:'center',stretch:true,maxW:960});
  const hasImg=!!img&&!cont;const tx=cont||!hasImg?313:imgLeft?850:313;const tw=cont||!hasImg?1240:720;
  if(hasImg){if(imgLeft)rtFrame(P,img,541.5,795.5+o,-7.5);else rtFrame(P,img,1356.5,1919.5,6.5)}
  rtText(P,cont?'ROTEIRO (CONTINUAÇÃO)':'ROTEIRO',tx,(cont?300:464)+o,'anton',32.4,{spacing:6});
  let y=(cont?378:542)+o;for(const l of lines){if(l.t)rtText(P,l.t,tx,y,'open',33,{weight:l.bold?600:400});y+=46}
  return y}
function rtLinkRow(P,url,top,x){if(!url)return;const lw=rtText(P,'LINK DO MODELO',x,top,'anton',32.4,{spacing:6.5});
  const ux=x+lw+26;P.g.font=`400 19.5px ${RT_FONT.open}`;try{P.g.letterSpacing='0px'}catch(e){}const parts=[];let cur='';for(const ch of url){if(P.g.measureText(cur+ch).width>640){parts.push(cur);cur=''}cur+=ch}parts.push(cur);
  const ls=parts.slice(0,3);ls.forEach((t,i)=>rtText(P,t,ux,top-10+i*25,'open',19.5));const w=Math.max(...ls.map(t=>P.g.measureText(t).width));
  P.links.push({x:x-6,y:top-14,w:ux-x+w+12,h:Math.max(44,ls.length*25+14),url})}
function rtInner(P){const g=P.g;g.fillStyle=RTC.cream;g.fillRect(0,0,RTW,RTH);rtLine(P,124,201,1352,RTC.blue);rtLine(P,144,2487,1716,RTC.blue);
  const r=RT_ART.logoRect;g.drawImage(P.logo,r[0],r[1],r[2]-r[0],r[3]-r[1])}
async function rtBuildPdf(){const L=await loadPdfLib();const {PDFDocument,StandardFonts,PDFName,PDFString,rgb}=L;
  const fontsOk=await rtFontsReady();RT.fontsOk=fontsOk;
  const [cover,back,logo]=await Promise.all([rtLoadImg(RT_ART.cover),rtLoadImg(RT_ART.back),rtLoadImg(RT_ART.logo)]);
  const pages=[];const mk=()=>{const P={...rtCtx(),txt:[],links:[],logo};pages.push(P);return P};
  // Capa
  {const P=mk();P.g.drawImage(cover,0,0,RTW,RTH);rtText(P,(RT.title||'ROTEIROS').toUpperCase(),930,1206,'anton',219.8,{color:RTC.white,align:'center',spacing:42,maxW:1600});
    rtText(P,RT.clientName,930,1397,'fred',61.8,{color:RTC.white,align:'center',stretch:true,maxW:1500});rtText(P,RT.period,930,2355,'fred',46.2,{color:RTC.white,align:'center',stretch:true,maxW:1400})}
  // Vídeos (numeração contínua, na ordem das semanas)
  const vids=rtOrdered().map((it,i)=>({...it,n:i+1}));const meas=rtCtx().g;let P=null,slot=2;
  for(const v of vids){const img=v.img.kind==='none'?null:await rtLoadImg(await rtImgSrc(v));const hasImg=!!img;
    const lines=v.roteiro.trim()?rtWrap(meas,v.roteiro,hasImg?720:1240):[{t:'(sem roteiro)',bold:false}];
    if(lines.length<=13){if(slot>1){P=mk();rtInner(P);slot=0}if(slot===1)rtLine(P,225,1316,1633,RTC.blue);rtBlock(P,v,slot,lines,{img});rtLinkRow(P,v.link,1195+(slot?1133:0),slot?310:(hasImg?627:313));slot++;continue}
    // roteiro longo: página inteira; se ainda não couber, continua nas páginas seguintes
    P=mk();rtInner(P);slot=2;const first=lines.slice(0,37);rtBlock(P,v,0,first,{img});let rest=lines.slice(37);
    while(rest.length){const rw=rtWrap(meas,rest.map(l=>l.bold?'**'+l.t+'**':l.t).join('\n'),1240);P=mk();rtInner(P);rtBlock(P,v,0,rw.slice(0,40),{cont:true});rest=rw.slice(40)}
    rtLinkRow(P,v.link,2328,310)}
  // Contracapa
  {const P=mk();P.g.drawImage(back,0,0,RTW,RTH);rtText(P,RT.period,930,2355,'fred',46.2,{color:RTC.white,align:'center',stretch:true,maxW:1400})}
  // PDF (A4)
  const doc=await PDFDocument.create();doc.setTitle(`${RT.title} — ${RT.clientName} — ${RT.period}`);doc.setCreator('Criô HUB');doc.setProducer('Criô HUB');
  const H=await doc.embedFont(StandardFonts.Helvetica);const PW=595.28,PH=841.89,k=PW/RTW;
  for(const pg of pages){const jpg=await doc.embedJpg(pg.cv.toDataURL('image/jpeg',.9));const page=doc.addPage([PW,PH]);page.drawImage(jpg,{x:0,y:0,width:PW,height:PH});
    for(const t of pg.txt){const s=rtWin(t.t);if(!s.trim())continue;try{page.drawText(s,{x:t.x*k,y:(RTH-t.y)*k,size:Math.max(1,t.size*k),font:H,opacity:0})}catch(e){}}
    if(pg.links.length){const annots=pg.links.map(l=>doc.context.register(doc.context.obj({Type:'Annot',Subtype:'Link',Rect:[l.x*k,(RTH-l.y-l.h)*k,(l.x+l.w)*k,(RTH-l.y)*k],Border:[0,0,0],A:{Type:'Action',S:'URI',URI:PDFString.of(l.url)}})));page.node.set(PDFName.of('Annots'),doc.context.obj(annots))}
    pg.cv.width=pg.cv.height=0}
  return await doc.save()}
/** Imagem do vídeo como dataURL (capa do Trello ou a que você escolheu). */
async function rtImgSrc(it){if(it.img.kind==='custom')return it.img.url;const c=rtBoard().cards.find(x=>x.id===it.cardId);return c?await trCoverDataURL(c):null}
const rtWin=t=>String(t||'').replace(/ /g,' ').replace(/[^\u0000-ÿ–—‘’“”•…€™\n]/gu,'').replace(/[\u0000-\u0009\u000B-\u001F]/g,'');
