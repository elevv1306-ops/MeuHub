/* ================= CALENDÁRIO ================= */
function occurrences(a,b){const out=[];
  for(const e of S.events){const base=e.date;if(!base)continue;const rec=e.recur||'none';const ex=new Set(e.ex||[]);const until=e.until||'9999-12-31';
    const push=d=>{if(d>=a&&d<=b&&d<=until&&!ex.has(d))out.push({id:e.id,src:'event',title:e.title,date:d,start:e.allDay?'':e.start||'09:00',end:e.allDay?'':e.end||'',allDay:!!e.allDay,cat:e.cat,clientId:e.clientId,color:catOf(e.cat).color,notify:e.notify,recur:rec,ref:e})};
    if(rec==='none'){push(base);continue}
    if(base>b)continue;
    if(rec==='daily'){let d=base<a?a:base;for(;d<=b;d=addDays(d,1))push(d)}
    else if(rec==='weekly'){let d=base;if(d<a)d=addDays(d,Math.ceil(diffDays(d,a)/7)*7);for(;d<=b;d=addDays(d,7))push(d)}
    else if(rec==='monthly'){const day=+base.slice(8);let y=+a.slice(0,4),m=+a.slice(5,7);for(let i=0;i<3;i++){const dd=`${y}-${pad(m)}-${pad(Math.min(day,dim(y,m)))}`;if(dd>=base)push(dd);m++;if(m>12){m=1;y++}}}
    else if(rec==='yearly'){for(let y=+a.slice(0,4);y<=+b.slice(0,4);y++){const dd=y+base.slice(4);if(dd>=base)push(dd)}}}
  for(const c of S.contents){if(c.pubDate&&c.pubDate>=a&&c.pubDate<=b)out.push({id:c.id,src:'content',title:(c.format?c.format+' · ':'')+(c.title||'Conteúdo'),date:c.pubDate,allDay:true,start:'',end:'',cat:'pub',clientId:c.clientId,color:catOf('pub').color});
    if(c.due&&c.col!=='pub'&&c.due>=a&&c.due<=b)out.push({id:c.id,src:'due',title:'Entrega: '+(c.title||'Conteúdo'),date:c.due,allDay:true,start:'',end:'',cat:'deliv',clientId:c.clientId,color:catOf('deliv').color})}
  for(const t of S.tasks)if(!t.done&&t.date&&t.date>=a&&t.date<=b)out.push({id:t.id,src:'task',title:t.title,date:t.date,allDay:!t.time,start:t.time||'',end:'',cat:'appt',clientId:t.clientId,color:catOf('appt').color});
  for(const c of S.clients){if(isBilled(c)&&c.payDay&&!finRecFor(c)){let y=+a.slice(0,4),m=+a.slice(5,7);for(let i=0;i<3;i++){const dd=`${y}-${pad(m)}-${pad(Math.min(c.payDay,dim(y,m)))}`;if(dd>=a&&dd<=b)out.push({id:c.id+dd,src:'payday',title:'Mensalidade · '+c.name,date:dd,allDay:true,start:'',end:'',cat:'rcv',clientId:c.id,color:catOf('rcv').color});m++;if(m>12){m=1;y++}}}
    for(const k of c.contracts||[])if(k.end&&k.status!=='encerrado'&&k.end>=a&&k.end<=b)out.push({id:k.id,src:'renew',title:'Renovação · '+c.name,date:k.end,allDay:true,start:'',end:'',cat:'renew',clientId:c.id,color:catOf('renew').color})}
  for(const it of finDueItems(a,b)){const inc=it.type==='income';const cl=inc?clientForFin(it.origin,it.source==='rec'?it.refId:null):null;
    out.push({id:it.key,src:'fin',title:(inc?'Receber · ':'Pagar · ')+it.description+' · '+fmtC(it.amountCents),date:it.date,allDay:true,start:'',end:'',cat:inc?'rcv':'pay',clientId:cl?cl.id:'',color:catOf(inc?'rcv':'pay').color,paid:it.status==='paid',late:finState(it)==='late'})}
  return out}
const CAL={view:null,cur:null,client:'',hide:[]};
const calFilter=o=>(!CAL.client||o.clientId===CAL.client)&&!CAL.hide.includes(o.cat);
PAGES.calendario={render(){const cur=CAL.cur||(CAL.cur=today());if(!CAL.view)CAL.view=lyTabsOn('calendario',null).some(t=>t.id==='month')?'month':lyFirstTab('calendario');
  const title=CAL.view==='month'?`${MES[+cur.slice(5,7)-1]} ${cur.slice(0,4)}`:CAL.view==='week'?(()=>{const ws=weekStart(cur),we=addDays(ws,6);return `${+ws.slice(8)} ${MESC[+ws.slice(5,7)-1]} – ${+we.slice(8)} ${MESC[+we.slice(5,7)-1]} ${we.slice(0,4)}`})():`${DSL[dow(cur)]}, ${fmtDL(cur)}`;
  return phead(`${ic('cal','sm')}<span>Compromissos da agência</span>`,`<span style="text-transform:capitalize">${title}</span>`,
   `<div class="row" style="gap:4px"><button class="btn icon-only" data-a="calNav" data-d="-1" aria-label="Anterior">${ic('cl')}</button><button class="btn" data-a="calToday">Hoje</button><button class="btn icon-only" data-a="calNav" data-d="1" aria-label="Próximo">${ic('cr')}</button></div><span class="seg">${lyTabsOn('calendario',CAL.view).map(t=>`<button class="${CAL.view===t.id?'on':''}" data-a="calView" data-v="${t.id}">${t.label}</button>`).join('')}</span>${LY.edit==='calendario'?'':`<button class="btn pri" data-a="evNew">${ic('plus','sm')}Novo evento</button>`}${lyBtn('calendario')}`)
  +lyGrid('calendario',{side:()=>`<aside class="cal-side card">${calSide(cur)}</aside>`,main:()=>`<div class="cal-main card flat">${CAL.view==='month'?monthHTML(cur):CAL.view==='week'?weekHTML(cur,7):weekHTML(cur,1)}</div>`},'cal-ly')},
 mount(){if(LY.edit!=='calendario')calDnd()}};
function calSide(cur){const y=+cur.slice(0,4),m=+cur.slice(5,7),first=`${y}-${pad(m)}-01`,start=weekStart(first),td=today();const busy=new Set(occurrences(start,addDays(start,41)).filter(calFilter).map(o=>o.date));
  return `<div class="mini-cal"><div class="row between" style="margin-bottom:8px"><b style="text-transform:capitalize">${MES[m-1]}</b><span class="row" style="gap:2px"><button class="btn xs ghost icon-only" data-a="calMini" data-d="-1">${ic('cl','sm')}</button><button class="btn xs ghost icon-only" data-a="calMini" data-d="1">${ic('cr','sm')}</button></span></div>
  <div class="mc-grid">${['S','T','Q','Q','S','S','D'].map(d=>`<span class="mc-h">${d}</span>`).join('')}${[...Array(42)].map((_,i)=>{const d=addDays(start,i);return `<button class="mc-d ${d.slice(5,7)!==pad(m)?'out':''} ${d===td?'today':''} ${d===cur?'on':''}" data-a="calPick" data-d="${d}">${+d.slice(8)}${busy.has(d)?'<i></i>':''}</button>`}).join('')}</div></div>
  <div class="divider" style="margin:16px 0"></div>
  <label class="f">Cliente<select class="in" data-c="calClient">${clientOpts(CAL.client,'Todos os clientes')}</select></label>
  <div class="row between" style="margin:16px 0 8px"><b class="small">Categorias</b><button class="btn xs ghost" data-a="calCats">${ic('edit','sm')}Editar</button></div>
  <div class="cats">${S.cal.cats.map(c=>`<label class="cat-row"><input type="checkbox" class="ck" data-c="calCat" data-id="${c.id}" ${CAL.hide.includes(c.id)?'':'checked'} style="--cc:${esc(c.color)}"><span class="dot" style="background:${esc(c.color)}"></span><span class="grow">${esc(c.name)}</span></label>`).join('')}</div>
  <div class="divider" style="margin:16px 0"></div>
  <div class="gsync" style="margin:0">${ic('google','sm')}<span>Google Agenda, Google Tasks e Trello <b>não conectados</b>. Recebimentos e pagamentos vêm do Financeiro.</span><button class="btn xs" data-a="settingsAt" data-sec="integracoes">Integrações</button></div>`}
ACT.calNav=el=>{const d=+el.dataset.d;CAL.cur=CAL.view==='month'?addMonths(CAL.cur.slice(0,8)+'01',d):addDays(CAL.cur,d*(CAL.view==='week'?7:1));render()};
ACT.calToday=()=>{CAL.cur=today();render()};ACT.calView=el=>{CAL.view=el.dataset.v;render()};
ACT.calMini=el=>{CAL.cur=addMonths(CAL.cur.slice(0,8)+'01',+el.dataset.d);render()};
ACT.calPick=el=>{CAL.cur=el.dataset.d;if(CAL.view==='month')CAL.view='day';render()};
CH.calClient=el=>{CAL.client=el.value;render()};
CH.calCat=el=>{const id=el.dataset.id;CAL.hide=el.checked?CAL.hide.filter(x=>x!==id):[...CAL.hide,id];render()};
const evChip=o=>`<button class="ev ${o.allDay?'ad':''} ${o.src==='event'?'own':'drv'} ${o.paid?'paid':''} ${o.late?'late':''}" style="--ec:${esc(o.color)}" data-a="occOpen" data-src="${o.src}" data-id="${esc(o.id)}" data-date="${o.date}" ${o.src==='event'&&o.recur==='none'?'draggable="true"':''} title="${esc(o.title)}">${o.allDay?'':`<span class="num">${esc(o.start)}</span>`}<span class="ell">${esc(o.title)}</span>${o.recur&&o.recur!=='none'?ic('repeat','sm'):''}</button>`;
function monthHTML(cur){const y=+cur.slice(0,4),m=+cur.slice(5,7),first=`${y}-${pad(m)}-01`,start=weekStart(first),td=today();
  const occ=occurrences(start,addDays(start,41)).filter(calFilter);
  return `<div class="month"><div class="m-head">${['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(d=>`<span>${d}</span>`).join('')}</div><div class="m-grid">${[...Array(42)].map((_,i)=>{const d=addDays(start,i);const its=occ.filter(o=>o.date===d).sort(byTime);
   return `<div class="m-cell ${d.slice(5,7)!==pad(m)?'out':''} ${d===td?'today':''}" data-drop-day="${d}" data-a="calCell" data-d="${d}"><span class="m-n">${+d.slice(8)}</span><div class="m-evs">${its.slice(0,3).map(evChip).join('')}${its.length>3?`<button class="m-more" data-a="calPick" data-d="${d}">+${its.length-3} mais</button>`:''}</div></div>`}).join('')}</div></div>`}
ACT.calCell=(el,e)=>{if(e.target.closest('.ev,.m-more'))return;evModal(null,{date:el.dataset.d})};
const H0=6,H1=24,HPX=46;
function weekHTML(cur,n){const ws=n===7?weekStart(cur):cur,days=[...Array(n)].map((_,i)=>addDays(ws,i)),td=today();
  const occ=occurrences(ws,addDays(ws,n-1)).filter(calFilter);const nowP=sp();const nowMin=(+nowP.hour)*60+(+nowP.minute);
  return `<div class="wk" style="--n:${n}"><div class="wk-head"><span></span>${days.map(d=>`<button class="wk-d ${d===td?'today':''}" data-a="calPick" data-d="${d}"><span>${DS[dow(d)]}</span><b>${+d.slice(8)}</b></button>`).join('')}</div>
  <div class="wk-all"><span class="xs muted">dia todo</span>${days.map(d=>`<div class="wk-ad" data-drop-day="${d}">${occ.filter(o=>o.date===d&&o.allDay).map(evChip).join('')}</div>`).join('')}</div>
  <div class="wk-body"><div class="wk-hours">${[...Array(H1-H0)].map((_,i)=>`<span style="height:${HPX}px">${pad(H0+i)}:00</span>`).join('')}</div>
  ${days.map(d=>{const its=occ.filter(o=>o.date===d&&!o.allDay).sort(byTime);const lanes=[];const placed=its.map(o=>{const s=toMin(o.start),e=Math.max(s+30,o.end?toMin(o.end):s+60);let l=lanes.findIndex(x=>x<=s);if(l<0){l=lanes.length;lanes.push(e)}else lanes[l]=e;return{o,s,e,l}});const L=Math.max(1,lanes.length);
   return `<div class="wk-col ${d===td?'today':''}" data-drop-time="${d}" data-a="calSlot" data-d="${d}" style="height:${(H1-H0)*HPX}px">${d===td&&nowMin>=H0*60?`<i class="now-line" style="top:${(nowMin-H0*60)/60*HPX}px"></i>`:''}${placed.map(({o,s,e,l})=>`<div class="wk-ev" style="top:${Math.max(0,(s-H0*60)/60*HPX)}px;height:${Math.max(22,(e-s)/60*HPX-3)}px;left:calc(${l/L*100}% + 2px);width:calc(${100/L}% - 4px)">${evChip(o)}</div>`).join('')}</div>`}).join('')}</div></div>`}
const toMin=t=>{const[h,m]=(t||'0:0').split(':').map(Number);return h*60+m};
ACT.calSlot=(el,e)=>{if(e.target.closest('.ev'))return;const r=el.getBoundingClientRect();const min=H0*60+Math.floor((e.clientY-r.top)/HPX*60/30)*30;evModal(null,{date:el.dataset.d,start:`${pad(Math.floor(min/60))}:${pad(min%60)}`,end:`${pad(Math.min(23,Math.floor(min/60)+1))}:${pad(min%60)}`})};
function calDnd(){const root=$('.cal-main');if(!root)return;let drag=null;
  root.addEventListener('dragstart',e=>{drag=e.target.closest('.ev[draggable]');if(!drag)return;e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',drag.dataset.id)}catch(_){}drag.classList.add('drag-ghost')});
  root.addEventListener('dragover',e=>{if(!drag)return;const t=e.target.closest('[data-drop-day],[data-drop-time]');if(!t)return;e.preventDefault();$$('.drop-hint',root).forEach(x=>x.classList.remove('drop-hint'));t.classList.add('drop-hint')});
  root.addEventListener('drop',e=>{if(!drag)return;e.preventDefault();const t=e.target.closest('[data-drop-day],[data-drop-time]');const ev=S.events.find(x=>x.id===drag.dataset.id);if(!t||!ev)return;
    if(t.dataset.dropDay){ev.date=t.dataset.dropDay;if(t.closest('.wk-all'))ev.allDay=true}else{const r=t.getBoundingClientRect();const min=H0*60+Math.round((e.clientY-r.top)/HPX*60/15)*15;const len=ev.allDay?60:Math.max(15,toMin(ev.end||ev.start)-toMin(ev.start))||60;ev.date=t.dataset.dropTime;ev.allDay=false;ev.start=`${pad(Math.floor(min/60))}:${pad(min%60)}`;const em=Math.min(23*60+59,min+len);ev.end=`${pad(Math.floor(em/60))}:${pad(em%60)}`}
    save('events');toast('Evento reagendado');render()});
  root.addEventListener('dragend',()=>{drag=null;$$('.drop-hint',root).forEach(x=>x.classList.remove('drop-hint'));$$('.drag-ghost',root).forEach(x=>x.classList.remove('drag-ghost'))})}
ACT.occOpen=el=>{const src=el.dataset.src,id=el.dataset.id;
  if(src==='event')evModal(S.events.find(e=>e.id===id),{},el.dataset.date);
  else if(src==='content'||src==='due')contentModal(S.contents.find(c=>c.id===id));
  else if(src==='task')taskModal(S.tasks.find(t=>t.id===id));
  else if(src==='payday')go('financeiro');
  else if(src==='fin')go('fin-calendario');
  else if(src==='renew'){const c=S.clients.find(c=>(c.contracts||[]).some(k=>k.id===id));if(c){CLV.tab='contratos';go('cliente-'+c.id)}}};
ACT.evNew=el=>evModal(null,{date:el?.dataset?.date||(location.hash==='#calendario'?CAL.cur:today())});
const NOTIFY=[{v:'',l:'Sem aviso'},{v:0,l:'No horário'},{v:10,l:'10 minutos antes'},{v:30,l:'30 minutos antes'},{v:60,l:'1 hora antes'},{v:1440,l:'1 dia antes'}];
const RECUR=[{v:'none',l:'Não se repete'},{v:'daily',l:'Diariamente'},{v:'weekly',l:'Semanalmente'},{v:'monthly',l:'Mensalmente'},{v:'yearly',l:'Anualmente'}];
function evModal(ev,preset={},occDate){const isNew=!ev;const d=isNew?{title:'',cat:'meet',clientId:CAL.client||'',date:today(),allDay:false,start:'09:00',end:'10:00',recur:'none',until:'',notify:30,notes:'',...preset}:clone(ev);
  const m=modal({title:isNew?'Novo evento':'Editar evento',cls:'mid',body:`<label class="f">Título<input class="in" name="title" value="${esc(d.title)}" placeholder="Ex.: Gravação — Real Massas"></label>
  <div class="form-grid"><label class="f">Categoria<select class="in" name="cat">${opts(S.cal.cats.map(c=>({v:c.id,l:c.name})),d.cat)}</select></label><label class="f">Cliente<select class="in" name="clientId">${clientOpts(d.clientId)}</select></label></div>
  <div class="form-grid three"><label class="f">Data<input class="in" type="date" name="date" value="${esc(d.date)}"></label><label class="f">Início<input class="in" type="time" name="start" value="${esc(d.start||'')}"></label><label class="f">Término<input class="in" type="time" name="end" value="${esc(d.end||'')}"></label></div>
  <label class="row small" style="font-weight:650"><span class="switch"><input type="checkbox" name="allDay" ${d.allDay?'checked':''}><span></span></span>Dia inteiro</label>
  <div class="form-grid"><label class="f">Repetição<select class="in" name="recur">${opts(RECUR,d.recur)}</select></label><label class="f">Repetir até <span class="hint">opcional</span><input class="in" type="date" name="until" value="${esc(d.until||'')}"></label></div>
  <label class="f">Notificação<select class="in" name="notify">${opts(NOTIFY,d.notify??'')}</select></label>
  <label class="f">Observações<textarea class="in" name="notes" rows="3">${esc(d.notes||'')}</textarea></label>`,
  foot:`${isNew?'':`<div class="row"><button class="btn ghost danger" data-del>${ic('trash','sm')}${d.recur!=='none'?'Excluir série':'Excluir'}</button>${d.recur!=='none'&&occDate?`<button class="btn ghost" data-delone>Só esta ocorrência</button>`:''}</div>`}<div class="r"><button class="btn ghost" data-c2>Cancelar</button><button class="btn pri" data-ok>${isNew?'Criar evento':'Salvar'}</button></div>`});
  $('[data-c2]',m).onclick=()=>m.close();
  $('[data-ok]',m).onclick=()=>{const v=vals(m);if(!v.title){toast('Informe o título do evento.','err');return}if(!v.date){toast('Informe a data.','err');return}
    v.notify=v.notify===''?null:+v.notify;if(!v.allDay&&v.end&&v.start&&v.end<v.start){toast('O término deve ser depois do início.','err');return}
    if(isNew)S.events.push({id:uid(),createdAt:Date.now(),...v});else Object.assign(S.events.find(x=>x.id===ev.id),v);save('events');m.close();softRender();toast(isNew?'Evento criado':'Evento atualizado')};
  if(!isNew){$('[data-del]',m).onclick=async()=>{if(await confirmDlg(d.recur!=='none'?'Excluir toda a série?':'Excluir evento?','“'+esc(d.title)+'” será removido do calendário.')){S.events=S.events.filter(x=>x.id!==ev.id);save('events');m.close();softRender();toast('Evento excluído')}};
    const one=$('[data-delone]',m);if(one)one.onclick=()=>{const e=S.events.find(x=>x.id===ev.id);e.ex=[...(e.ex||[]),occDate];save('events');m.close();softRender();toast('Ocorrência removida')}}}
ACT.calCats=()=>{const draw=()=>S.cal.cats.map((c,i)=>`<div class="row" style="padding:6px 0"><input type="color" class="in" value="${esc(c.color)}" data-col="${i}"><input class="in" value="${esc(c.name)}" data-nm="${i}"><button class="btn icon-only ghost danger" data-rm="${i}" ${S.cal.cats.length<2?'disabled':''}>${ic('trash','sm')}</button></div>`).join('');
  const m=modal({title:'Categorias do calendário',sub:'Cores e nomes são usados em todo o sistema.',body:`<div id="cat-l">${draw()}</div><button class="btn" data-add>${ic('plus','sm')}Nova categoria</button>`,onClose:render});
  m.addEventListener('change',e=>{const t=e.target;if(t.dataset.col!=null)S.cal.cats[+t.dataset.col].color=t.value;if(t.dataset.nm!=null&&t.value.trim())S.cal.cats[+t.dataset.nm].name=t.value.trim();save('cal')});
  m.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-add')){S.cal.cats.push({id:uid(),name:'Nova categoria',color:'#7CFFC4'});save('cal');$('#cat-l',m).innerHTML=draw()}
    else if(b.dataset.rm!=null){const c=S.cal.cats[+b.dataset.rm];if(await confirmDlg('Excluir categoria “'+esc(c.name)+'”?','Eventos desta categoria passarão a usar “'+esc(S.cal.cats.find(x=>x!==c).name)+'”.')){const alt=S.cal.cats.find(x=>x!==c).id;S.events.forEach(e=>{if(e.cat===c.id)e.cat=alt});S.cal.cats=S.cal.cats.filter(x=>x!==c);save('cal','events');$('#cat-l',m).innerHTML=draw()}}})};
