/* ================= INÍCIO ================= */
let homeEdit=false,homeDay=null;
PAGES.inicio={render(){
  const td=today(),pr=S.settings.profile,first=(pr.name||'').trim().split(' ')[0];
  const L=S.layout.home;
  const blocks=L.filter(b=>b.on&&HOME_BLOCKS[b.id]).map(b=>`<section class="hb s${b.span} ${homeEdit?'editing':''}" data-block="${b.id}" ${homeEdit?'draggable="true"':''}>${homeEdit?editBar(b):''}${HB[b.id]()}</section>`).join('');
  const hidden=L.filter(b=>!b.on);
  return phead(`${ic('cal','sm')}<span>${DSL[dow(td)]}, ${fmtDL(td)}</span>`,`${greet()}${first?', '+esc(first):''}.`,
    homeEdit?`<button class="btn ghost" data-a="homeReset">${ic('refresh','sm')}Restaurar padrão</button><button class="btn pri" data-a="homeEdit">${ic('check','sm')}Concluir</button>`
    :`<button class="btn" data-a="taskNew">${ic('checksq','sm')}Nova tarefa</button><button class="btn" data-a="noteNew">${ic('note','sm')}Novo post-it</button><button class="btn ghost icon-only" data-a="homeEdit" title="Personalizar tela inicial" aria-label="Personalizar">${ic('layout')}</button>`)
  +(homeEdit?`<div class="note g" style="margin-bottom:16px">${ic('info','sm')}<span>Arraste os blocos para reorganizar, escolha a largura e oculte o que não usar. ${hidden.length?'Blocos ocultos: '+hidden.map(b=>`<button class="chip" data-a="homeShow" data-id="${b.id}">${ic('plus','sm')}${HOME_BLOCKS[b.id]}</button>`).join(' '):''}</span></div>`:'')
  +`<div class="grid home-grid">${blocks||`<div class="card s12">${empty('layout','Todos os blocos estão ocultos','Use “Personalizar” para exibir os blocos.')}</div>`}</div>`},
mount(){if(homeEdit)dndBlocks();dndList('#task-list','[data-task]',ids=>{const o={};ids.forEach((id,i)=>o[id]=i);S.tasks.forEach(t=>{if(o[t.id]!=null)t.order=o[t.id]});save('tasks')});
  dndList('#notes-grid','[data-note]',ids=>{const o={};ids.forEach((id,i)=>o[id]=i);S.notes.forEach(n=>{if(o[n.id]!=null)n.order=o[n.id]});save('notes')})}};
const SPANS=[[4,'P'],[6,'M'],[8,'G'],[12,'XG']];
const editBar=b=>`<div class="hb-edit"><span class="row small">${ic('grip','sm')}<b>${HOME_BLOCKS[b.id]}</b></span><span class="row"><span class="seg">${SPANS.map(([v,l])=>`<button class="${b.span===v?'on':''}" data-a="homeSpan" data-id="${b.id}" data-v="${v}">${l}</button>`).join('')}</span><button class="btn xs icon-only" data-a="homeHide" data-id="${b.id}" title="Ocultar">${ic('eyeoff','sm')}</button></span></div>`;
ACT.homeEdit=()=>{homeEdit=!homeEdit;render()};
ACT.homeSpan=el=>{const b=S.layout.home.find(x=>x.id===el.dataset.id);b.span=+el.dataset.v;save('layout');render()};
ACT.homeHide=el=>{S.layout.home.find(x=>x.id===el.dataset.id).on=false;save('layout');render()};
ACT.homeShow=el=>{S.layout.home.find(x=>x.id===el.dataset.id).on=true;save('layout');render()};
ACT.homeReset=async()=>{if(!await confirmDlg('Restaurar a tela inicial?','A ordem, os tamanhos e a visibilidade dos blocos voltam ao padrão. Nenhum dado é excluído.',{ok:'Restaurar',danger:false}))return;S.layout=defaults().layout;save('layout');render();toast('Tela inicial restaurada')};
function dndBlocks(){const g=$('.home-grid');let drag=null;
  g.addEventListener('dragstart',e=>{drag=e.target.closest('[data-block]');if(!drag)return;drag.classList.add('drag-ghost');e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',drag.dataset.block)}catch(_){}});
  g.addEventListener('dragover',e=>{if(!drag)return;e.preventDefault();const over=e.target.closest('[data-block]');if(!over||over===drag)return;const r=over.getBoundingClientRect();const after=(e.clientY-r.top)>r.height/2||(e.clientX-r.left)>r.width*.6;over.parentNode.insertBefore(drag,after?over.nextSibling:over)});
  g.addEventListener('dragend',()=>{if(!drag)return;drag.classList.remove('drag-ghost');const order=$$('[data-block]',g).map(x=>x.dataset.block);S.layout.home.sort((a,b)=>{const ia=order.indexOf(a.id),ib=order.indexOf(b.id);return(ia<0?99:ia)-(ib<0?99:ib)});drag=null;save('layout')})}
function dndList(sel,itemSel,done){const box=$(sel);if(!box)return;let drag=null;
  box.addEventListener('dragstart',e=>{drag=e.target.closest(itemSel);if(!drag||e.target.closest('input,button:not([data-grip])'))return;drag.classList.add('drag-ghost');e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain','x')}catch(_){}});
  box.addEventListener('dragover',e=>{if(!drag)return;e.preventDefault();const over=e.target.closest(itemSel);if(!over||over===drag||over.parentNode!==drag.parentNode)return;const r=over.getBoundingClientRect();const horiz=getComputedStyle(box).display==='grid'&&box.offsetWidth>r.width*1.5;const after=horiz?(e.clientX-r.left)>r.width/2:(e.clientY-r.top)>r.height/2;over.parentNode.insertBefore(drag,after?over.nextSibling:over)});
  box.addEventListener('dragend',()=>{if(!drag)return;drag.classList.remove('drag-ghost');done($$(itemSel,box).map(x=>x.dataset[Object.keys(x.dataset).find(k=>['task','note','card'].includes(k))]));drag=null})}
const HB={};
/* ---- Agenda ---- */
HB.agenda=()=>{const td=today();const sel=homeDay||td;const ws=weekStart(td);const days=[...Array(7)].map((_,i)=>addDays(ws,i));
  const occ=occurrences(ws,addDays(ws,6)).filter(o=>!(o.src==='task'&&o.allDay));const items=occ.filter(o=>o.date===sel).sort(byTime);
  const tasks=[];
  const next=occurrences(addDays(sel,1),addDays(sel,21)).filter(o=>o.src!=='payday'&&o.src!=='fin').sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start)).slice(0,5);
  const rows=[...items.map(o=>({t:o.allDay?'Dia':o.start,end:o.allDay?'inteiro':o.end,title:o.title,meta:[catOf(o.cat).name,clientName(o.clientId)].filter(Boolean).join(' · '),color:o.color,go:o.src==='fin'?'fin-calendario':o.src==='task'?'inicio':o.src==='content'||o.src==='due'?'conteudos':o.src==='event'?'calendario':o.src==='payday'?'financeiro':o.src==='renew'?'cliente-'+o.clientId:'calendario'})),
    ...tasks.map(t=>({t:t.time||'—',end:'tarefa',title:t.title,meta:'Tarefa'+(t.clientId?' · '+clientName(t.clientId):''),color:'var(--ink2)',go:'inicio'}))].sort((a,b)=>a.t.localeCompare(b.t));
  return `<div class="card agenda"><div class="chead"><h3>${ic('cal','sm')}Agenda</h3><div class="row"><span class="sub">${sel===td?'Hoje':fmtDS(sel)}</span><button class="btn sm" data-a="evNew" data-date="${sel}">${ic('plus','sm')}Evento</button><button class="btn sm ghost icon-only" data-a="go" data-to="calendario" title="Abrir calendário">${ic('ext','sm')}</button></div></div>
  <div class="weekstrip">${days.map(d=>{const n=occ.filter(o=>o.date===d).length;return `<button class="wd ${d===sel?'on':''} ${d===td?'today':''}" data-a="homeDay" data-d="${d}"><span>${DS[dow(d)]}</span><b>${+d.slice(8)}</b><i class="dots">${[...Array(Math.min(n,3))].map(()=>'<em></em>').join('')}</i></button>`}).join('')}</div>
  <div class="agenda-body"><div class="ag-list">${rows.length?rows.map(r=>`<button class="ag-row" data-a="go" data-to="${esc(r.go)}"><span class="ag-t num"><b>${esc(r.t)}</b><span>${esc(r.end)}</span></span><span class="ag-bar" style="background:${esc(r.color)}"></span><span class="grow"><b class="ell">${esc(r.title)}</b><span class="muted xs ell">${esc(r.meta)}</span></span></button>`).join(''):empty('cal','Nada agendado','Os compromissos do dia aparecem aqui.')}</div>
  <div class="ag-side"><div class="muted xs" style="font-weight:700;margin-bottom:8px">PRÓXIMOS</div>${next.length?next.map(o=>`<div class="ag-next"><span class="dot" style="background:${esc(o.color)}"></span><span class="grow"><span class="ell" style="display:block;font-weight:650">${esc(o.title)}</span><span class="muted xs">${fmtDS(o.date)}${o.allDay?'':' · '+o.start}</span></span></div>`).join(''):'<p class="muted small">Sem próximos eventos.</p>'}
  <div class="gsync">${ic('google','sm')}<span>Google Agenda e Tasks <b>não conectados</b></span><button class="btn xs" data-a="settingsAt" data-sec="integracoes">Configurar</button></div></div></div></div>`};
const byTime=(a,b)=>(a.allDay?'00':a.start||'99').localeCompare(b.allDay?'00':b.start||'99');
ACT.homeDay=el=>{homeDay=el.dataset.d;render()};
/* ---- Cronômetro ---- */
HB.timer=()=>`<div class="card feature timer-card" data-timer-ui="home">${TIMER_UI.home()}</div>`;
TIMER_UI.home=()=>{const t=T(),st=t.status,ps=pomoState();const goal=S.settings.work.goalDay||8;
  return `<div class="chead"><h3>${ic('clock','sm')}Cronômetro</h3><div class="row">${t.pomo.on?`<span class="tag g">${ic('target','sm')}Pomodoro${ps?' · <span data-tick="pomo" class="num"></span>':''}</span>`:''}<span class="tag ${st==='running'?'g':st==='paused'?'y':''}">${st==='running'?'Em andamento':st==='paused'?(ps&&ps.phase!=='focus'?'Pausa':'Pausado'):'Parado'}</span></div></div>
  <div class="gauge" data-tick="ring"><svg viewBox="0 0 200 112" aria-hidden="true"><path d="M16 100a84 84 0 0 1 168 0" class="g-bg"/><path d="M16 100a84 84 0 0 1 168 0" class="g-fg" pathLength="1"/></svg><div class="g-in"><div class="g-clock num" data-tick="clock">00:00:00</div><div class="muted xs">hoje <b data-tick="day">0min</b> de ${goal}h</div></div></div>
  <div class="t-fields">${st==='idle'?`<select class="in" id="t-client">${clientOpts(t.clientId,'Cliente (opcional)')}</select><select class="in" id="t-act">${opts(S.activities,t.activity)}</select><input class="in full" id="t-desc" placeholder="Descrição (opcional)" value="${esc(t.desc)}">`
   :`<div class="t-now"><b class="ell">${esc(t.activity)}</b><span class="muted small ell">${esc(clientName(t.clientId)||'Sem cliente')}${t.desc?' · '+esc(t.desc):''}${t.contentId?' · conteúdo':''}</span></div><button class="btn sm icon-only" data-a="tEdit" title="Editar sessão">${ic('edit','sm')}</button>`}</div>
  <div class="t-btns">${st==='idle'?`<button class="btn pri grow" data-a="tStart">${ic('play','sm')}Iniciar</button>`:st==='running'?`<button class="btn grow" data-a="tPause">${ic('pause','sm')}Pausar</button><button class="btn pri" data-a="tStop">${ic('stop','sm')}Finalizar</button>`
   :`<button class="btn pri grow" data-a="tResume">${ic('play','sm')}${ps&&ps.phase!=='focus'?'Retomar foco':'Retomar'}</button><button class="btn" data-a="tStop">${ic('stop','sm')}Finalizar</button>`}</div>
  <div class="t-foot"><span>Semana <b data-tick="week">0min</b></span><button class="btn xs" data-a="pomoToggle">${ic('target','sm')}${t.pomo.on?'Desativar':'Pomodoro'}</button></div>`};
ACT.tStart=()=>{tStart({clientId:$('#t-client')?.value||'',activity:$('#t-act')?.value||'',desc:$('#t-desc')?.value.trim()||''})};
ACT.tPause=tPause;ACT.tResume=tResume;
ACT.tStop=async()=>{tStop()};
ACT.pomoToggle=()=>{const p=T().pomo;p.on=!p.on;p.phase='focus';p.mark=tElapsed();p.count=0;save('timer');refreshTimers();toast(p.on?`Pomodoro ativo: ${pomoCfg().focus} min de foco e ${pomoCfg().brk} min de pausa`:'Pomodoro desativado')};
ACT.tEdit=()=>{const t=T();const m=modal({title:'Sessão em andamento',sub:'Altere o cliente, a atividade ou a descrição sem interromper a contagem.',body:`<div class="form-grid"><label class="f">Cliente<select class="in" name="clientId">${clientOpts(t.clientId)}</select></label><label class="f">Atividade<select class="in" name="activity">${opts(S.activities,t.activity)}</select></label><label class="f full">Descrição<input class="in" name="desc" value="${esc(t.desc)}"></label></div>`,
  foot:`<button class="btn ghost danger" data-del>${ic('trash','sm')}Descartar sessão</button><div class="r"><button class="btn pri" data-ok>Salvar</button></div>`});
  $('[data-ok]',m).onclick=()=>{tSet(vals(m));m.close();toast('Sessão atualizada')};
  $('[data-del]',m).onclick=async()=>{if(await confirmDlg('Descartar sessão?','O tempo desta sessão não será registrado.',{ok:'Descartar'})){m.close();tDiscard()}}};
/* ---- Tarefas ---- */
const PRI={alta:{l:'Alta',c:'var(--danger)'},media:{l:'Média',c:'var(--warn)'},baixa:{l:'Baixa',c:'var(--info)'}};
const todayTasks=()=>{const td=today();return S.tasks.filter(t=>(!t.date||t.date<=td)&&(!t.done||t.doneOn===td)).sort((a,b)=>(a.done-b.done)||((a.order??999)-(b.order??999))||((a.time||'99').localeCompare(b.time||'99')))};
HB.tasks=()=>{const list=todayTasks(),td=today();const done=list.filter(t=>t.done).length,tot=list.length,pc=tot?done/tot:0;
  return `<div class="card"><div class="chead"><h3>${ic('checksq','sm')}Tarefas do dia</h3><div class="row"><span class="sub num">${done}/${tot}</span><span class="ring-sm" style="--p:${pc}"></span></div></div>
  <form class="qadd" data-form="taskQuick"><input class="in" name="title" placeholder="Adicionar tarefa e pressionar Enter" autocomplete="off"><select class="in" name="pri" title="Prioridade">${opts([{v:'',l:'Prioridade'},{v:'alta',l:'Alta'},{v:'media',l:'Média'},{v:'baixa',l:'Baixa'}],'')}</select><button class="btn pri icon-only" aria-label="Adicionar">${ic('plus')}</button></form>
  <div class="tlist" id="task-list">${tot?list.map(t=>taskRow(t,td)).join(''):empty('checksq','Nenhuma tarefa para hoje','Adicione tarefas acima ou receba de outras áreas.')}</div></div>`};
const taskRow=(t,td)=>`<div class="trow ${t.done?'done':''}" data-task="${t.id}" draggable="true"><span class="grip" data-grip>${ic('grip','sm')}</span><input type="checkbox" class="ck" ${t.done?'checked':''} data-c="taskDone" data-id="${t.id}" aria-label="Concluir"><button class="tbody" data-a="taskEdit" data-id="${t.id}"><span class="ell" style="font-weight:650">${esc(t.title)}</span><span class="tmeta">${t.time?`<span class="num">${esc(t.time)}</span>`:''}${t.date&&t.date<td&&!t.done?`<span class="late">atrasada · ${fmtDS(t.date)}</span>`:''}${t.clientId?`<span>${esc(clientName(t.clientId))}</span>`:''}${t.src?`<span>${esc(t.src)}</span>`:''}</span></button>${t.pri?`<span class="pflag" style="color:${PRI[t.pri].c}" title="Prioridade ${PRI[t.pri].l}">${ic('flag','sm')}</span>`:''}</div>`;
document.addEventListener('submit',e=>{const f=e.target.closest('[data-form]');if(!f)return;e.preventDefault();const fn=FORMS[f.dataset.form];fn&&fn(f)});
const FORMS={};
FORMS.taskQuick=f=>{const v=vals(f);if(!v.title)return;S.tasks.push({id:uid(),title:v.title,pri:v.pri,date:today(),time:'',clientId:'',done:false,order:-Date.now()/1e13,createdAt:Date.now()});save('tasks');render();setTimeout(()=>$('[data-form=taskQuick] input')?.focus(),30)};
CH.taskDone=el=>{const t=S.tasks.find(x=>x.id===el.dataset.id);t.done=el.checked;t.doneOn=el.checked?today():null;save('tasks');render();if(el.checked)toast('Tarefa concluída')};
ACT.taskNew=()=>taskModal(null);ACT.taskEdit=el=>taskModal(S.tasks.find(t=>t.id===el.dataset.id));
function taskModal(t,preset={}){const isNew=!t;t=t||{title:'',pri:'',date:today(),time:'',clientId:'',notes:'',...preset};
  const m=modal({title:isNew?'Nova tarefa':'Editar tarefa',body:`<label class="f">Título<input class="in" name="title" value="${esc(t.title)}" placeholder="O que precisa ser feito?"></label>
  <div class="form-grid three"><label class="f">Data<input class="in" type="date" name="date" value="${esc(t.date||'')}"></label><label class="f">Horário<input class="in" type="time" name="time" value="${esc(t.time||'')}"></label><label class="f">Prioridade<select class="in" name="pri">${opts([{v:'',l:'Sem prioridade'},{v:'alta',l:'Alta'},{v:'media',l:'Média'},{v:'baixa',l:'Baixa'}],t.pri)}</select></label></div>
  <label class="f">Cliente<select class="in" name="clientId">${clientOpts(t.clientId)}</select></label><label class="f">Observações<textarea class="in" name="notes" rows="3">${esc(t.notes||'')}</textarea></label>
  <p class="muted xs">Tarefas com data aparecem no Calendário. Com horário, geram lembrete conforme suas notificações.</p>`,
  foot:`${isNew?'':`<button class="btn ghost danger" data-del>${ic('trash','sm')}Excluir</button>`}<div class="r"><button class="btn ghost" data-x2>Cancelar</button><button class="btn pri" data-ok>${isNew?'Criar tarefa':'Salvar'}</button></div>`});
  $('[data-x2]',m).onclick=()=>m.close();
  $('[data-ok]',m).onclick=()=>{const v=vals(m);if(!v.title){toast('Informe o título da tarefa.','err');return}if(isNew)S.tasks.push({id:uid(),done:false,order:-Date.now()/1e13,createdAt:Date.now(),...preset,...v});else Object.assign(t,v);save('tasks');m.close();softRender();toast(isNew?'Tarefa criada':'Tarefa atualizada')};
  if(!isNew)$('[data-del]',m).onclick=async()=>{if(await confirmDlg('Excluir tarefa?','“'+esc(t.title)+'” será removida.')){S.tasks=S.tasks.filter(x=>x!==t);save('tasks');m.close();softRender();toast('Tarefa excluída')}}}
/* ---- Post-its ---- */
HB.notes=()=>{const list=[...S.notes].sort((a,b)=>(b.pinned-a.pinned)||((a.order??999)-(b.order??999)));
  return `<div class="card"><div class="chead"><h3>${ic('note','sm')}Post-its</h3><div class="row"><span class="sub">${list.length?list.length+' anotaç'+(list.length>1?'ões':'ão'):''}</span><button class="btn sm" data-a="noteNew">${ic('plus','sm')}Novo</button></div></div>
  <div class="notes" id="notes-grid">${list.length?list.map(noteHTML).join(''):`<div style="grid-column:1/-1">${empty('note','Nenhuma anotação','Crie post-its para ideias rápidas e lembretes.',`<button class="btn sm" data-a="noteNew">${ic('plus','sm')}Criar post-it</button>`)}</div>`}</div></div>`};
const noteHTML=n=>`<article class="postit" style="--nc:${esc(n.color||NOTE_COLORS[0])}" data-note="${n.id}" draggable="true"><div class="pi-top"><b class="ell">${esc(n.title||'Sem título')}</b><button class="pi-pin ${n.pinned?'on':''}" data-a="notePin" data-id="${n.id}" title="${n.pinned?'Desafixar':'Fixar'}">${ic('pin','sm')}</button></div><button class="pi-body" data-a="noteEdit" data-id="${n.id}">${esc(n.text||'')}</button>${n.remind?`<span class="pi-rem ${n.remind<Date.now()?'past':''}">${ic('bell','sm')}${fmtDS(dkey(n.remind))} · ${hhmm(n.remind)}</span>`:''}</article>`;
ACT.notePin=el=>{const n=S.notes.find(x=>x.id===el.dataset.id);n.pinned=!n.pinned;save('notes');render()};
ACT.noteNew=()=>noteModal(null);ACT.noteEdit=el=>noteModal(S.notes.find(n=>n.id===el.dataset.id));
function noteModal(n){const isNew=!n;n=n||{title:'',text:'',color:NOTE_COLORS[0],pinned:false,remind:null};
  const rd=n.remind?dkey(n.remind):'',rt=n.remind?hhmm(n.remind):'';
  const m=modal({title:isNew?'Novo post-it':'Editar post-it',body:`<label class="f">Título<input class="in" name="title" value="${esc(n.title)}"></label><label class="f">Anotação<textarea class="in" name="text" rows="5">${esc(n.text)}</textarea></label>
  <div class="f" style="display:flex;flex-direction:column;gap:6px;font-size:12.5px;font-weight:650;color:var(--ink2)">Cor<div class="swatches">${NOTE_COLORS.map(c=>`<label class="sw"><input type="radio" name="color" value="${c}" ${c===n.color?'checked':''}><span style="background:${c}"></span></label>`).join('')}</div></div>
  <div class="form-grid"><label class="f">Lembrete — data<input class="in" type="date" name="rd" value="${rd}"></label><label class="f">Horário<input class="in" type="time" name="rt" value="${rt}"></label></div>
  <label class="row small" style="font-weight:650"><span class="switch"><input type="checkbox" name="pinned" ${n.pinned?'checked':''}><span></span></span>Fixar no topo</label>`,
  foot:`${isNew?'':`<button class="btn ghost danger" data-del>${ic('trash','sm')}Excluir</button>`}<div class="r"><span class="muted xs" data-autosave></span><button class="btn pri" data-ok>${isNew?'Criar':'Concluir'}</button></div>`,onClose:()=>{if(!isNew)softRender()}});
  const apply=()=>{const v=vals(m);n.title=v.title;n.text=v.text;n.color=v.color||n.color;n.pinned=v.pinned;n.remind=v.rd?spTs(v.rd,v.rt||'09:00'):null;n.updatedAt=Date.now()};
  if(!isNew){m.addEventListener('input',()=>{apply();save('notes');$('[data-autosave]',m).textContent='Salvo automaticamente'});m.addEventListener('change',()=>{apply();save('notes')})}
  $('[data-ok]',m).onclick=()=>{apply();if(!n.title&&!n.text){toast('Escreva algo no post-it.','err');return}if(isNew){n.id=uid();n.order=-Date.now()/1e13;S.notes.push(n)}save('notes');m.close();render();if(isNew)toast('Post-it criado')};
  if(!isNew)$('[data-del]',m).onclick=async()=>{if(await confirmDlg('Excluir post-it?','Esta anotação será removida.')){S.notes=S.notes.filter(x=>x!==n);save('notes');m.close();render();toast('Post-it excluído')}}}
/* ---- Produtividade ---- */
HB.prod=()=>{const td=today(),ws=weekStart(td),ms=td.slice(0,8)+'01';const w=S.settings.work;
  const dDay=sumDur(entriesIn(td,td)),dWeek=sumDur(entriesIn(ws,addDays(ws,6))),dMonth=sumDur(entriesIn(ms,td));
  const days=[...Array(7)].map((_,i)=>addDays(ws,i));const vals7=days.map(d=>sumDur(entriesIn(d,d)));const mx=Math.max(w.goalDay*36e5,...vals7,1);
  const by={};for(const e of entriesIn(ws,addDays(ws,6))){const k=e.clientId||'_';by[k]=(by[k]||0)+e.dur}const top=Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,3);
  return `<div class="card"><div class="chead"><h3>${ic('trend','sm')}Produtividade</h3><button class="btn sm ghost" data-a="go" data-to="horas">Ver horas ${ic('cr','sm')}</button></div>
  <div class="prod"><div class="prod-k"><div class="kpi"><span class="lbl">Hoje</span><span class="val" data-tick="day">${dur(dDay)}</span></div><div class="kpi"><span class="lbl">Semana</span><span class="val" data-tick="week">${dur(dWeek)}</span><div class="bar" style="margin-top:2px"><i style="width:${Math.min(100,dWeek/(w.goalWeek*36e5)*100)}%"></i></div><span class="foot">meta ${w.goalWeek}h</span></div><div class="kpi"><span class="lbl">Mês</span><span class="val">${dur(dMonth)}</span></div></div>
  <div class="mini-bars">${days.map((d,i)=>`<div class="mb ${d===td?'today':''}" title="${fmtDS(d)}: ${dur(vals7[i])}"><div class="mb-col"><i style="height:${Math.max(2,vals7[i]/mx*100)}%"></i><s style="bottom:${w.goalDay*36e5/mx*100}%"></s></div><span>${DS[dow(d)].slice(0,1).toUpperCase()}</span></div>`).join('')}</div></div>
  ${top.length?`<div class="top-c">${top.map(([k,v])=>`<span class="chip">${esc(k==='_'?'Sem cliente':clientName(k))} <b class="num">${dur(v)}</b></span>`).join('')}</div>`:'<p class="muted small" style="margin-top:12px">Use o cronômetro para começar a registrar suas horas.</p>'}</div>`};
/* ---- Prazos ---- */
HB.deadlines=()=>{const td=today(),lim=addDays(td,14);const rows=[];
  for(const c of S.contents){if(c.col==='pub')continue;if(c.due&&c.due<=lim)rows.push({d:c.due,t:c.title||'Conteúdo sem título',m:[c.format,clientName(c.clientId)].filter(Boolean).join(' · '),k:'Entrega',go:'conteudos'});if(c.pubDate&&c.pubDate>=td&&c.pubDate<=lim)rows.push({d:c.pubDate,t:c.title||'Conteúdo',m:[c.format,clientName(c.clientId)].filter(Boolean).join(' · '),k:'Publicação',go:'conteudos'})}
  for(const t of S.tasks)if(!t.done&&t.date&&t.date>td&&t.date<=lim)rows.push({d:t.date,t:t.title,m:clientName(t.clientId),k:'Tarefa',go:'inicio'});
  for(const c of S.clients)for(const k of c.contracts||[])if(k.end&&k.status!=='encerrado'&&k.end<=addDays(td,30)&&k.end>=td)rows.push({d:k.end,t:'Contrato — '+c.name,m:k.title||'',k:'Renovação',go:'cliente-'+c.id});
  for(const p of S.proposals)if(p.follow&&p.follow<=lim&&!['aprovada','recusada','expirada'].includes(p.status))rows.push({d:p.follow,t:p.title||p.prospect||'Proposta',m:'Acompanhamento',k:'Proposta',go:'proposta-'+p.id});
  rows.sort((a,b)=>a.d.localeCompare(b.d));
  return `<div class="card"><div class="chead"><h3>${ic('flag','sm')}Prazos de entrega</h3><span class="sub">próximos 14 dias</span></div>
  ${rows.length?`<div class="dl">${rows.slice(0,7).map(r=>{const dd=diffDays(td,r.d);return `<button class="dl-row" data-a="go" data-to="${esc(r.go)}"><span class="dl-d ${dd<0?'late':dd===0?'now':''}"><b class="num">${+r.d.slice(8)}</b><span>${MESC[+r.d.slice(5,7)-1]}</span></span><span class="grow"><b class="ell">${esc(r.t)}</b><span class="muted xs ell">${esc(r.k)}${r.m?' · '+esc(r.m):''}</span></span><span class="tag ${dd<0?'r':dd<=1?'y':''}">${dd<0?'atrasado':dd===0?'hoje':dd===1?'amanhã':'em '+dd+' dias'}</span></button>`}).join('')}</div>`:empty('flag','Sem prazos próximos','Prazos de conteúdos, tarefas, propostas e contratos aparecem aqui.')}</div>`};

/* ---- Financeiro (lembretes, recebimentos e pagamentos próximos, contas vencidas) ---- */
HB.fin=()=>{const F=FIN();const head=`<div class="chead"><h3>${ic('wallet','sm')}Financeiro</h3><a class="btn sm ghost" href="#financeiro">Abrir ${ic('cr','sm')}</a></div>`;
  if(!window.ElevFinance)return `<div class="card">${head}${empty('wallet','Módulo financeiro indisponível','')}</div>`;
  if(!F)return `<div class="card">${head}<p class="muted small">Carregando seus dados financeiros…</p></div>`;
  const d=F.data();if(!Object.keys(d.txs).length&&!Object.keys(d.recurring).length&&!Object.keys(d.installments).length)return `<div class="card">${head}${empty('wallet','Nenhum dado financeiro ainda','Importe o backup do ELEV FINANCE em Financeiro › Configurações › Dados e backup.',`<a class="btn sm" href="#financeiro">Ir para o Financeiro</a>`)}</div>`;
  const td=today(),mk=td.slice(0,7),m=F.monthMetrics('geral',mk);
  const all=finDueItems(addDays(td,-60),addDays(td,10)).filter(i=>i.status!=='paid');
  const late=all.filter(i=>i.date<td),soon=all.filter(i=>i.date>=td).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,6);
  const lateIn=late.filter(i=>i.type==='income'),lateOut=late.filter(i=>i.type!=='income');
  return `<div class="card fin-home">${head}<div class="fh"><div class="fh-k">
   <div class="kpi fh-bal"><span class="lbl">Saldo em conta · visão geral</span><span class="val">${fmtC(m.balanceNow)}</span><span class="foot">previsto no fim do mês ${fmtC(m.projectedEnd)}</span></div>
   <div class="kpi"><span class="lbl">A receber no mês</span><span class="val">${fmtC(m.incomePending)}</span><span class="foot">recebido ${fmtC(m.incomeReceived)}</span></div>
   <div class="kpi"><span class="lbl">A pagar no mês</span><span class="val">${fmtC(m.toPayMonth)}</span><span class="foot">pago ${fmtC(m.expensePaid)}</span></div>
   <div class="kpi"><span class="lbl">Vencidos</span><span class="val ${late.length?'late-t':''}">${late.length}</span><span class="foot">${lateOut.length?lateOut.length+' a pagar · '+fmtC(lateOut.reduce((s,i)=>s+i.amountCents,0)):'nenhuma conta a pagar'}${lateIn.length?' · '+lateIn.length+' a receber':''}</span></div></div>
  <div class="fh-list"><div class="muted xs" style="font-weight:700;margin-bottom:6px">PRÓXIMOS 10 DIAS</div>${soon.length?soon.map(i=>{const dd=diffDays(td,i.date);return `<a class="fin-hist" href="#fin-calendario"><span class="dl-d ${dd===0?'now':''}"><b class="num">${+i.date.slice(8)}</b><span>${MESC[+i.date.slice(5,7)-1]}</span></span><span class="grow" style="min-width:0"><b class="ell small" style="display:block">${esc(i.description)}</b><span class="muted xs">${i.type==='income'?'Recebimento':'Pagamento'} · ${i.profile==='elev'?'ELEV':'Pessoal'}</span></span><b class="num small ${i.type==='income'?'pos-t':''}">${i.type==='income'?'+':'−'}${fmtC(i.amountCents)}</b></a>`}).join(''):'<p class="muted small">Nada a pagar ou receber nos próximos dias.</p>'}</div></div></div>`};
