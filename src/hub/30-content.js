/* ================= CONTEÚDOS ================= */
const CV={view:null,client:'',format:'',q:''};
const colName=id=>S.board.columns.find(c=>c.id===id)?.name||'—';
function contentFiltered(){const q=CV.q.toLowerCase();return S.contents.filter(c=>(!CV.client||c.clientId===CV.client)&&(!CV.format||c.format===CV.format)&&(!q||[c.title,c.desc,c.caption,clientName(c.clientId)].join(' ').toLowerCase().includes(q)))}
const contentTime=id=>{const t=T();return sumDur(allEntries().filter(e=>e.contentId===id))+(t.status!=='idle'&&t.contentId===id?tElapsed(t):0)};
PAGES.conteudos={render(){const tabsOn=lyTabsOn('conteudos',null).map(t=>t.id);
  if(!CV.view){CV.view=trOn()&&tabsOn.includes('trello')?'trello':tabsOn.includes('kanban')?'kanban':lyFirstTab('conteudos');CV.auto=true}
  const list=contentFiltered();const fmts=S.board.formats;
  const TI={trello:['trello','Trello'],kanban:['board','Kanban'],list:['list','Lista'],hist:['history','Publicados']};
  const head=phead(`${ic('layers','sm')}<span>Produção criativa</span>`,'Conteúdos',
   `<span class="seg">${lyTabsOn('conteudos',CV.view).map(t=>`<button class="${CV.view===t.id?'on':''}" data-a="cView" data-v="${t.id}">${ic(TI[t.id][0],'sm')}${TI[t.id][1]}</button>`).join('')}</span>${CV.view==='trello'||LY.edit==='conteudos'?'':`<button class="btn pri" data-a="cNew">${ic('plus','sm')}Novo conteúdo</button>`}${lyBtn('conteudos')}`);
  if(CV.view==='trello')return head+lyGrid('conteudos',{board:()=>`<div id="cview">${trViewHTML()}</div>`});
  return head+lyGrid('conteudos',{
   filters:()=>`<div class="toolbar" style="margin:0"><div class="search" style="width:min(280px,100%)">${ic('search','sm')}<input class="in" placeholder="Buscar conteúdo" value="${esc(CV.q)}" data-i-in="cQ"></div>
   <select class="in" style="width:auto;height:38px" data-c="cClient">${clientOpts(CV.client,'Todos os clientes')}</select>
   <div class="row wrap"><button class="chip ${!CV.format?'on':''}" data-a="cFmt" data-v="">Todos</button>${fmts.map(f=>`<button class="chip ${CV.format===f?'on':''}" data-a="cFmt" data-v="${esc(f)}">${esc(f)}</button>`).join('')}<button class="chip" data-a="cFormats" title="Gerenciar formatos">${ic('edit','sm')}</button></div></div>`,
   board:()=>`<div id="cview">${CV.view==='kanban'?kanbanHTML(list):CV.view==='list'?contentTable(list):histHTML(list)}</div>`})},
 mount(){if(LY.edit==='conteudos'){if(CV.view==='trello'&&$('#cview'))trHydrateImgs($('#cview'));return}if(CV.view==='kanban')kanbanDnd();if(CV.view==='trello')trMount()}};
CH.cQ=el=>{CV.q=el.value;$('#cview').innerHTML=CV.view==='kanban'?kanbanHTML(contentFiltered()):CV.view==='list'?contentTable(contentFiltered()):histHTML(contentFiltered());if(CV.view==='kanban')kanbanDnd()};
CH.cClient=el=>{CV.client=el.value;render()};
ACT.cFmt=el=>{CV.format=el.dataset.v;render()};ACT.cView=el=>{CV.view=el.dataset.v;CV.auto=false;render()};
function kanbanHTML(list){const cols=S.board.columns,td=today();
  return `<div class="kanban">${cols.map((col,ci)=>{const cards=list.filter(c=>c.col===col.id).sort((a,b)=>(a.order??0)-(b.order??0));
   return `<section class="kcol" data-col="${col.id}"><header class="khead"><span class="row"><i class="kdot" style="--i:${ci}"></i><b>${esc(col.name)}</b><span class="kcount">${cards.length}</span></span><span class="row" style="gap:2px"><button class="btn xs ghost icon-only" data-a="cNew" data-col="${col.id}" title="Adicionar">${ic('plus','sm')}</button><button class="btn xs ghost icon-only" data-a="colMenu" data-id="${col.id}" title="Opções da coluna">${ic('more','sm')}</button></span></header>
   <div class="kbody" data-drop="${col.id}">${cards.map(c=>cardHTML(c,td)).join('')||`<div class="kempty">Arraste cartões para cá</div>`}</div></section>`}).join('')}
   <button class="kadd" data-a="colAdd">${ic('plus')}<span>Nova etapa</span></button></div>`}
function cardHTML(c,td){const ck=c.checklist||[],dn=ck.filter(x=>x.done).length,tm=contentTime(c.id),cl=client(c.clientId);const late=c.due&&c.due<td&&c.col!=='pub';
  return `<article class="kcard" draggable="true" data-card="${c.id}" data-a="cOpen" data-id="${c.id}">
  <div class="row between"><span class="row" style="gap:6px">${c.format?`<span class="tag">${esc(c.format)}</span>`:''}${c.pri?`<span class="pflag" style="color:${PRI[c.pri].c}">${ic('flag','sm')}</span>`:''}</span>${T().contentId===c.id&&T().status==='running'?'<span class="tag g"><span class="dot" style="background:var(--accent)"></span>gravando tempo</span>':''}</div>
  <b class="kt">${esc(c.title||'Sem título')}</b>
  ${cl?`<span class="row kc">${monoHTML(cl,'xs')}<span class="ell small ink2">${esc(cl.name)}</span></span>`:''}
  <div class="kmeta">${c.due?`<span class="${late?'late':''}">${ic('flag','sm')}${fmtDS(c.due)}</span>`:''}${c.pubDate?`<span>${ic('send','sm')}${fmtDS(c.pubDate)}</span>`:''}${ck.length?`<span class="${dn===ck.length?'ok':''}">${ic('checksq','sm')}${dn}/${ck.length}</span>`:''}${(c.files||[]).length?`<span>${ic('clip','sm')}${c.files.length}</span>`:''}${tm>=60000?`<span>${ic('clock','sm')}${dur(tm)}</span>`:''}</div></article>`}
function contentTable(list){if(!list.length)return `<div class="card">${empty('layers','Nenhum conteúdo encontrado','Crie conteúdos e acompanhe toda a produção.')}</div>`;const td=today();
  return `<div class="card flat" style="padding:6px 8px"><div class="scroll"><table class="t"><thead><tr><th>Título</th><th>Cliente</th><th>Formato</th><th>Etapa</th><th>Prioridade</th><th>Prazo</th><th>Publicação</th><th class="right">Tempo</th></tr></thead><tbody>
  ${[...list].sort((a,b)=>(a.due||'9').localeCompare(b.due||'9')).map(c=>`<tr class="click" data-a="cOpen" data-id="${c.id}"><td><b>${esc(c.title||'Sem título')}</b></td><td>${esc(clientName(c.clientId)||'—')}</td><td>${esc(c.format||'—')}</td><td><span class="tag">${esc(colName(c.col))}</span></td><td>${c.pri?`<span style="color:${PRI[c.pri].c};font-weight:700">${PRI[c.pri].l}</span>`:'—'}</td><td class="nowrap ${c.due&&c.due<td&&c.col!=='pub'?'late-t':''}">${fmtD(c.due)}</td><td class="nowrap">${fmtD(c.pubDate)}</td><td class="right num">${dur(contentTime(c.id))}</td></tr>`).join('')}</tbody></table></div></div>`}
function histHTML(list){const pub=list.filter(c=>c.col==='pub'||(c.history||[]).length).flatMap(c=>(c.history&&c.history.length?c.history:[{date:c.pubDate||'',at:c.updatedAt}]).map(h=>({c,h}))).sort((a,b)=>(b.h.date||'').localeCompare(a.h.date||''));
  if(!pub.length)return `<div class="card">${empty('history','Nenhuma publicação registrada','Ao mover um conteúdo para “Publicado”, ele entra no histórico.')}</div>`;
  const groups={};for(const x of pub){const k=(x.h.date||'').slice(0,7)||'sem data';(groups[k]=groups[k]||[]).push(x)}
  return Object.entries(groups).map(([k,arr])=>`<div class="card flat" style="margin-bottom:var(--gap)"><div class="chead"><h3>${k==='sem data'?'Sem data':MES[+k.slice(5)-1]+' de '+k.slice(0,4)}</h3><span class="sub">${arr.length} publicaç${arr.length>1?'ões':'ão'}</span></div><div class="hist">${arr.map(({c,h})=>`<button class="hist-row" data-a="cOpen" data-id="${c.id}"><span class="dl-d"><b class="num">${h.date?+h.date.slice(8):'—'}</b><span>${h.date?MESC[+h.date.slice(5,7)-1]:''}</span></span><span class="grow"><b class="ell">${esc(c.title||'Sem título')}</b><span class="muted xs">${esc([c.format,clientName(c.clientId)].filter(Boolean).join(' · '))}</span></span></button>`).join('')}</div></div>`).join('')}
function kanbanDnd(){const k=$('.kanban');if(!k)return;let drag=null;
  k.addEventListener('dragstart',e=>{drag=e.target.closest('[data-card]');if(!drag)return;drag.classList.add('drag-ghost');e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',drag.dataset.card)}catch(_){}});
  k.addEventListener('dragover',e=>{if(!drag)return;const body=e.target.closest('[data-drop]');if(!body)return;e.preventDefault();$$('.kbody').forEach(b=>b.classList.toggle('drop-hint',b===body));$('.kempty',body)?.remove();
    const after=[...body.querySelectorAll('[data-card]:not(.drag-ghost)')].find(c=>{const r=c.getBoundingClientRect();return e.clientY<r.top+r.height/2});body.insertBefore(drag,after||null)});
  k.addEventListener('dragend',()=>{if(!drag)return;drag.classList.remove('drag-ghost');$$('.kbody').forEach(b=>b.classList.remove('drop-hint'));
    const body=drag.closest('[data-drop]');const c=S.contents.find(x=>x.id===drag.dataset.card);const prev=c.col;
    $$('[data-card]',body).forEach((el,i)=>{const it=S.contents.find(x=>x.id===el.dataset.card);if(it){it.order=i;it.col=body.dataset.drop}});
    if(prev!==c.col)onColChange(c,prev);c.updatedAt=Date.now();drag=null;save('contents');render()})}
function onColChange(c,prev){if(c.col==='pub'&&prev!=='pub'){c.history=c.history||[];c.history.push({date:c.pubDate||today(),at:Date.now()});if(!c.pubDate)c.pubDate=today();toast('Publicação registrada no histórico')}}
ACT.colAdd=()=>{const m=modal({title:'Nova etapa',body:`<label class="f">Nome da etapa<input class="in" name="name" placeholder="Ex.: Revisão do cliente"></label>`,foot:`<div class="r"><button class="btn pri" data-ok>Adicionar</button></div>`});
  $('[data-ok]',m).onclick=()=>{const v=vals(m);if(!v.name)return;S.board.columns.push({id:uid(),name:v.name});save('board');m.close();render()}};
ACT.colMenu=el=>{const id=el.dataset.id,cols=S.board.columns,i=cols.findIndex(c=>c.id===id);
  menu(el,[{label:'Renomear',icon:'edit',fn:()=>{const m=modal({title:'Renomear etapa',body:`<label class="f">Nome<input class="in" name="name" value="${esc(cols[i].name)}"></label>`,foot:`<div class="r"><button class="btn pri" data-ok>Salvar</button></div>`});$('[data-ok]',m).onclick=()=>{const v=vals(m);if(v.name){cols[i].name=v.name;save('board');m.close();render()}}}},
   {label:'Mover para a esquerda',icon:'cl',fn:()=>{if(i>0){[cols[i-1],cols[i]]=[cols[i],cols[i-1]];save('board');render()}}},
   {label:'Mover para a direita',icon:'cr',fn:()=>{if(i<cols.length-1){[cols[i+1],cols[i]]=[cols[i],cols[i+1]];save('board');render()}}},'-',
   {label:'Excluir etapa',icon:'trash',danger:true,fn:async()=>{if(['pub'].includes(id)){toast('A etapa “Publicado” alimenta o histórico e não pode ser excluída.','err');return}if(cols.length<2)return;const n=S.contents.filter(c=>c.col===id).length;const dest=cols.find(c=>c.id!==id);
     if(await confirmDlg('Excluir etapa “'+esc(cols[i].name)+'”?',n?`Os ${n} cartão(ões) desta etapa serão movidos para “${esc(dest.name)}”.`:'A etapa está vazia.')){S.contents.forEach(c=>{if(c.col===id)c.col=dest.id});S.board.columns=cols.filter(c=>c.id!==id);save('board','contents');render()}}}])};
ACT.cFormats=()=>{const draw=()=>S.board.formats.map((f,i)=>`<div class="row" style="padding:6px 0;border-bottom:1px dashed var(--line)"><span class="grow">${esc(f)}</span><button class="btn xs ghost icon-only danger" data-rm="${i}">${ic('trash','sm')}</button></div>`).join('');
  const m=modal({title:'Formatos de conteúdo',body:`<div id="fmt-l">${draw()}</div><form class="row" id="fmt-f"><input class="in" name="f" placeholder="Novo formato (ex.: Anúncio)"><button class="btn pri">${ic('plus','sm')}Adicionar</button></form>`,onClose:render});
  m.addEventListener('click',e=>{const b=e.target.closest('[data-rm]');if(!b)return;S.board.formats.splice(+b.dataset.rm,1);save('board');$('#fmt-l',m).innerHTML=draw()});
  $('#fmt-f',m).onsubmit=e=>{e.preventDefault();const v=vals(e.target).f;if(v&&!S.board.formats.includes(v)){S.board.formats.push(v);save('board');$('#fmt-l',m).innerHTML=draw();e.target.reset()}}};
ACT.cNew=el=>contentModal(null,{col:el?.dataset?.col||S.board.columns[0].id,clientId:CV.client||el?.dataset?.client||''});
ACT.cOpen=el=>contentModal(S.contents.find(c=>c.id===el.dataset.id));
function footerText(c){if(!c)return'';const f=c.footer||{};return [f.slogan,f.phrases,f.address,f.phone,f.hours,f.other,f.hashtags].filter(Boolean).join('\n')}
function contentModal(c,preset={}){let isNew=!c;
  const d=isNew?{id:uid(),title:'',clientId:'',format:S.board.formats[0]||'',desc:'',caption:'',script:'',refs:'',files:[],checklist:[],pri:'',due:'',pubDate:'',col:S.board.columns[0].id,history:[],createdAt:Date.now(),...preset}:clone(c);
  const fmtO=[...new Set([...S.board.formats,d.format].filter(Boolean))];
  const m=modal({title:isNew?'Novo conteúdo':'Editar conteúdo',cls:'wide',sub:isNew?'':`Criado em ${fmtD(dkey(d.createdAt||Date.now()))}`,body:`<div class="cm">
  <div class="cm-main"><label class="f">Título<input class="in" name="title" value="${esc(d.title)}" placeholder="Ex.: Reels — lançamento do cardápio"></label>
   <label class="f">Descrição<textarea class="in" name="desc" rows="3">${esc(d.desc)}</textarea></label>
   <label class="f"><span class="row between">Legenda<span class="row"><button type="button" class="btn xs" data-footer>${ic('plus','sm')}Inserir rodapé do cliente</button><button type="button" class="btn xs icon-only" data-copycap title="Copiar legenda">${ic('copy','sm')}</button></span></span><textarea class="in" name="caption" rows="6">${esc(d.caption)}</textarea></label>
   <label class="f">Roteiro<textarea class="in" name="script" rows="5">${esc(d.script)}</textarea></label>
   <label class="f">Referências <span class="hint">Links e observações, um por linha</span><textarea class="in" name="refs" rows="3">${esc(d.refs)}</textarea></label>
   <div class="f"><span class="row between" style="font-size:12.5px;font-weight:650;color:var(--ink2)">Anexos e imagens<button type="button" class="btn xs" data-up>${ic('upload','sm')}Enviar arquivos</button></span><div class="files" id="cm-files"></div></div>
   <div class="f"><span style="font-size:12.5px;font-weight:650;color:var(--ink2)">Checklist de produção</span><div id="cm-ck"></div><div class="row"><input class="in" id="ck-new" placeholder="Adicionar item e pressionar Enter"><button type="button" class="btn icon-only" data-ckadd>${ic('plus','sm')}</button></div></div></div>
  <aside class="cm-side"><label class="f">Etapa<select class="in" name="col">${opts(S.board.columns.map(c=>({v:c.id,l:c.name})),d.col)}</select></label>
   <label class="f">Cliente<select class="in" name="clientId">${clientOpts(d.clientId)}</select></label>
   <label class="f">Formato<select class="in" name="format">${opts(fmtO,d.format)}</select></label>
   <label class="f">Prioridade<select class="in" name="pri">${opts([{v:'',l:'Sem prioridade'},{v:'alta',l:'Alta'},{v:'media',l:'Média'},{v:'baixa',l:'Baixa'}],d.pri)}</select></label>
   <label class="f">Prazo de entrega<input class="in" type="date" name="due" value="${esc(d.due)}"></label>
   <label class="f">Data de publicação<input class="in" type="date" name="pubDate" value="${esc(d.pubDate)}"></label>
   <div class="sub-card"><div class="muted xs" style="font-weight:700">TEMPO TRABALHADO</div><div class="row between" style="margin-top:4px"><b class="num" style="font-size:20px" id="cm-time">${dur(isNew?0:contentTime(d.id))}</b><span id="cm-tbtn"></span></div></div>
   ${(d.history||[]).length?`<div class="sub-card"><div class="muted xs" style="font-weight:700;margin-bottom:6px">PUBLICAÇÕES</div>${d.history.map(h=>`<div class="small">${ic('send','sm')} ${fmtD(h.date)}</div>`).join('')}</div>`:''}
   <button type="button" class="btn sm" data-totask>${ic('checksq','sm')}Enviar para tarefas do dia</button></aside></div>`,
  foot:`${isNew?'':`<div class="row"><button class="btn ghost danger" data-del>${ic('trash','sm')}Excluir</button><button class="btn ghost" data-dup>${ic('dup','sm')}Duplicar</button></div>`}<div class="r"><button class="btn ghost" data-cancel>Cancelar</button><button class="btn pri" data-ok>${isNew?'Criar conteúdo':'Salvar alterações'}</button></div>`});
  const drawFiles=()=>{$('#cm-files',m).innerHTML=(d.files||[]).length?d.files.map((f,i)=>{const u=fileUrl(f);return `<div class="file">${/^image\//.test(f.type)&&u?`<img src="${esc(u)}" alt="">`:`<span class="fi">${ic('doc','sm')}</span>`}<a class="ell" ${u?`href="${esc(u)}" target="_blank" rel="noopener"`:''}>${esc(f.name)}</a><button type="button" class="btn xs ghost icon-only" data-frm="${i}">${ic('x','sm')}</button></div>`}).join(''):'<p class="muted small">Nenhum anexo.</p>'};
  const drawCk=()=>{$('#cm-ck',m).innerHTML=(d.checklist||[]).map((x,i)=>`<div class="ck-row"><input type="checkbox" class="ck" data-ck="${i}" ${x.done?'checked':''}><span class="grow ${x.done?'muted':''}" style="${x.done?'text-decoration:line-through':''}">${esc(x.text)}</span><button type="button" class="btn xs ghost icon-only" data-ckrm="${i}">${ic('x','sm')}</button></div>`).join('')};
  const drawT=()=>{const t=T(),mine=t.contentId===d.id&&t.status!=='idle';$('#cm-tbtn',m).innerHTML=isNew?'<span class="muted xs">Salve para cronometrar</span>':mine?(t.status==='running'?`<button type="button" class="btn sm" data-tp>${ic('pause','sm')}Pausar</button>`:`<button type="button" class="btn sm" data-tr>${ic('play','sm')}Retomar</button>`)+` <button type="button" class="btn sm pri" data-ts>${ic('stop','sm')}Finalizar</button>`:`<button type="button" class="btn sm" data-tgo ${t.status!=='idle'?'disabled title="Há outra sessão em andamento"':''}>${ic('play','sm')}Iniciar</button>`};
  drawFiles();drawCk();drawT();
  const iv=setInterval(()=>{if(!document.body.contains(m)){clearInterval(iv);return}if(!isNew)$('#cm-time',m).textContent=dur(contentTime(d.id))},5000);
  const collect=()=>Object.assign(d,vals($('.cm',m)));
  m.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.frm!=null){d.files.splice(+b.dataset.frm,1);drawFiles()}
    else if(b.dataset.ckrm!=null){d.checklist.splice(+b.dataset.ckrm,1);drawCk()}
    else if(b.hasAttribute('data-ckadd'))addCk();
    else if(b.hasAttribute('data-up')){const fs=await pickUpload('',true);d.files=(d.files||[]).concat(fs);drawFiles()}
    else if(b.hasAttribute('data-footer')){const cid=$('[name=clientId]',m).value;const ft=footerText(client(cid));if(!cid){toast('Selecione um cliente primeiro.','err');return}if(!ft){toast('Este cliente ainda não tem rodapé cadastrado.','err');return}const ta=$('[name=caption]',m);ta.value=(ta.value.trim()?ta.value.trim()+'\n\n':'')+ft;toast('Rodapé inserido')}
    else if(b.hasAttribute('data-copycap'))copyText($('[name=caption]',m).value,'Legenda copiada');
    else if(b.hasAttribute('data-tgo')){collect();persist(false);if(tStart({clientId:d.clientId,activity:S.activities.includes('Criação de conteúdo')?'Criação de conteúdo':S.activities[0],desc:d.title,contentId:d.id}))drawT()}
    else if(b.hasAttribute('data-tp')){tPause();drawT()}else if(b.hasAttribute('data-tr')){tResume();drawT()}else if(b.hasAttribute('data-ts')){tStop();drawT();$('#cm-time',m).textContent=dur(contentTime(d.id))}
    else if(b.hasAttribute('data-totask')){collect();S.tasks.push({id:uid(),title:(d.title||'Conteúdo')+(d.format?' — '+d.format:''),clientId:d.clientId,date:today(),time:'',pri:d.pri,done:false,src:'Conteúdo',order:-Date.now()/1e13});save('tasks');toast('Enviado para as tarefas do dia')}
    else if(b.hasAttribute('data-cancel'))m.close();
    else if(b.hasAttribute('data-ok')){collect();if(!d.title){toast('Informe o título.','err');return}persist(true)}
    else if(b.hasAttribute('data-dup')){collect();const cp={...clone(d),id:uid(),title:d.title+' (cópia)',history:[],col:S.board.columns[0].id,createdAt:Date.now()};S.contents.push(cp);save('contents');m.close();render();toast('Conteúdo duplicado')}
    else if(b.hasAttribute('data-del')){if(await confirmDlg('Excluir conteúdo?','“'+esc(d.title||'Sem título')+'” e seu checklist serão removidos. As horas já registradas permanecem no histórico.')){S.contents=S.contents.filter(x=>x.id!==d.id);save('contents');m.close();render();toast('Conteúdo excluído')}}});
  m.addEventListener('change',e=>{if(e.target.dataset.ck!=null){d.checklist[+e.target.dataset.ck].done=e.target.checked;drawCk()}});
  const addCk=()=>{const i=$('#ck-new',m);const v=i.value.trim();if(!v)return;(d.checklist=d.checklist||[]).push({id:uid(),text:v,done:false});i.value='';drawCk();i.focus()};
  $('#ck-new',m).addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addCk()}});
  function persist(close){const ex=S.contents.find(x=>x.id===d.id);d.updatedAt=Date.now();
    if(ex){const prev=ex.col;Object.assign(ex,d);if(prev!==ex.col)onColChange(ex,prev)}else{d.order=-1;S.contents.push(d);if(d.col==='pub')onColChange(d,'')}
    isNew=false;save('contents');if(close){m.close();softRender();toast('Conteúdo salvo')}}
}
