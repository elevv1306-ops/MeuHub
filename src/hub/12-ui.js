/* ================= UI base ================= */
const ACT={},CH={};
function toast(msg,type=''){const box=$('#toasts');if(!box)return;const t=document.createElement('div');t.className='toast '+type;
  t.innerHTML=`<span class="ti">${ic(type==='err'?'alert':type==='rem'?'bell':'check','sm')}</span><span class="grow">${esc(msg)}</span>`;
  box.appendChild(t);setTimeout(()=>{t.style.transition='opacity .3s,transform .3s';t.style.opacity='0';t.style.transform='translateY(6px)';setTimeout(()=>t.remove(),300)},type==='rem'?9000:3200)}
function vals(root){const o={};for(const el of $$('[name]',root)){const n=el.name;if(el.type==='checkbox')o[n]=el.checked;else if(el.type==='radio'){if(el.checked)o[n]=el.value}else if(el.dataset.num!=null)o[n]=numIn(el.value);else o[n]=el.value.trim()}return o}
const OPEN=[];
function modal({title,sub='',body,foot='',cls='',onClose}){
  const ov=document.createElement('div');ov.className='overlay';
  ov.innerHTML=`<div class="modal ${cls}" role="dialog" aria-modal="true"><div class="mhead"><div class="col" style="gap:3px"><h2>${title}</h2>${sub?`<p class="muted small">${sub}</p>`:''}</div><button class="btn ghost icon-only" data-x aria-label="Fechar">${ic('x')}</button></div><div class="mbody">${body}</div>${foot?`<div class="mfoot">${foot}</div>`:''}</div>`;
  document.body.appendChild(ov);OPEN.push(ov);
  const close=()=>{ov.remove();const i=OPEN.indexOf(ov);if(i>-1)OPEN.splice(i,1);onClose&&onClose()};
  ov.close=close;ov.addEventListener('mousedown',e=>{if(e.target===ov)ov._down=true});ov.addEventListener('mouseup',e=>{if(e.target===ov&&ov._down)close();ov._down=false});
  $('[data-x]',ov).onclick=close;
  setTimeout(()=>{const f=$('.mbody input:not([type=checkbox]):not([type=color]),.mbody textarea',ov);if(f&&matchMedia('(pointer:fine)').matches)f.focus()},60);
  return ov;
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(POP){closePop();return}const m=OPEN[OPEN.length-1];if(m)m.close()}});
function confirmDlg(title,text,{ok='Excluir',danger=true}={}){return new Promise(res=>{let done=false;
  const m=modal({title,body:`<p class="ink2">${text}</p>`,cls:'',foot:`<div class="r"><button class="btn ghost" data-no>Cancelar</button><button class="btn ${danger?'solid-danger':'pri'}" data-yes>${esc(ok)}</button></div>`,onClose:()=>{if(!done)res(false)}});
  $('[data-no]',m).onclick=()=>m.close();$('[data-yes]',m).onclick=()=>{done=true;m.close();res(true)};setTimeout(()=>$('[data-yes]',m).focus(),50)})}
let POP=null;
function closePop(){if(POP){POP.remove();POP=null}}
function popover(anchor,html,cls=''){closePop();const p=document.createElement('div');p.className='pop '+cls;p.innerHTML=html;document.body.appendChild(p);POP=p;
  const r=anchor.getBoundingClientRect(),w=p.offsetWidth,h=p.offsetHeight;let x=Math.min(window.innerWidth-w-10,Math.max(10,r.right-w));if(r.left+w<window.innerWidth-10&&r.left<window.innerWidth/2)x=Math.max(10,r.left);
  let y=r.bottom+8;if(y+h>window.innerHeight-10)y=Math.max(10,r.top-h-8);p.style.left=x+'px';p.style.top=y+'px';
  setTimeout(()=>document.addEventListener('mousedown',function out(e){if(POP===p&&!p.contains(e.target)&&!anchor.contains(e.target)){closePop();document.removeEventListener('mousedown',out)}else if(POP!==p)document.removeEventListener('mousedown',out)}),0);return p}
function menu(anchor,items){const p=popover(anchor,`<div class="menu">${items.map((it,i)=>it==='-'?'<hr>':`<button data-i="${i}" class="${it.danger?'danger':''}">${ic(it.icon||'cr','sm')}${esc(it.label)}</button>`).join('')}</div>`);
  p.addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(!b)return;closePop();items[+b.dataset.i].fn()})}
async function copyText(t,msg='Copiado para a área de transferência'){try{await navigator.clipboard.writeText(t);toast(msg)}catch(e){
  const ta=document.createElement('textarea');ta.value=t;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}ta.remove();toast(ok?msg:'Não foi possível copiar automaticamente.',ok?'':'err')}}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const f=ACT[el.dataset.a];if(f){e.preventDefault();f(el,e)}});
document.addEventListener('change',e=>{const el=e.target.closest('[data-c]');if(el&&CH[el.dataset.c])CH[el.dataset.c](el,e)});
document.addEventListener('input',e=>{const el=e.target.closest('[data-i-in]');if(el&&CH[el.dataset.iIn])CH[el.dataset.iIn](el,e)});
const empty=(icon,title,text='',btn='')=>`<div class="empty"><div class="ei">${ic(icon)}</div><b>${title}</b>${text?`<span>${text}</span>`:''}${btn}</div>`;

/* ================= Tema ================= */
const FONTS=['Manrope','Inter','Plus Jakarta Sans','DM Sans','Sora','Outfit'];
const mq=matchMedia('(prefers-color-scheme: light)');
function applyTheme(){const s=S.settings,r=document.documentElement;
  const th=s.theme==='auto'?(mq.matches?'light':'dark'):s.theme;r.dataset.theme=th;
  r.style.setProperty('--accent',s.accent);r.style.setProperty('--deep',s.deep);r.style.setProperty('--hl',s.hl);r.style.setProperty('--bgc',s.bg);
  r.style.setProperty('--radius',s.radius+'px');r.style.setProperty('--rs',Math.max(6,Math.round(s.radius*.6))+'px');r.style.setProperty('--fs',s.fs+'px');
  r.style.setProperty('--font',`"${s.font}",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`);
  r.dataset.density=s.density;r.dataset.cards=s.cards;r.dataset.anim=s.anim?'on':'off';
  if(s.font!=='Manrope'&&!$('#font-'+s.font.replace(/\s/g,''))){const l=document.createElement('link');l.rel='stylesheet';l.id='font-'+s.font.replace(/\s/g,'');l.href='https://fonts.googleapis.com/css2?family='+s.font.replace(/\s/g,'+')+':wght@400;500;600;700;800&display=swap';document.head.appendChild(l)}
  document.title=s.appName||'ELEV HUB';
  // O Financeiro usa os mesmos tokens: cores dos gráficos e destaques acompanham a paleta do HUB.
  if(window.ElevFinance)window.ElevFinance.setTheme({primary:s.accent,palette:[s.accent,'#5CC8FF','#FFB547','#C4A6FF','#FF6B5E',s.hl,'#FF8A3D','#9AA8A1','#B8F25A',s.deep],anim:!!s.anim,compact:s.density==='compact'});
}
mq.addEventListener?.('change',()=>{if(S.settings.theme==='auto')applyTheme()});

/* ================= Cronômetro (sessão única) ================= */
const T=()=>S.timer;
const tElapsed=(t=T())=>t.segs.reduce((s,[a,b])=>s+((b??Date.now())-a),0);
function tStart({clientId='',activity='',desc='',contentId=''}={}){
  const t=T();if(t.status!=='idle'){toast('Já existe uma sessão em andamento. Finalize-a antes de iniciar outra.','err');return false}
  Object.assign(t,{status:'running',segs:[[Date.now(),null]],clientId,activity:activity||S.activities[0]||'',desc,contentId,startedOn:Date.now()});
  t.pomo.mark=0;t.pomo.phase='focus';t.pomo.ps=0;save('timer');refreshTimers();return true}
function tPause(){const t=T();if(t.status!=='running')return;t.segs[t.segs.length-1][1]=Date.now();t.status='paused';save('timer');refreshTimers()}
function tResume(){const t=T();if(t.status!=='paused')return;t.segs.push([Date.now(),null]);t.status='running';if(t.pomo.phase!=='focus'){t.pomo.phase='focus';t.pomo.mark=tElapsed(t)}save('timer');refreshTimers()}
function tStop(){const t=T();if(t.status==='idle')return;if(t.status==='running')t.segs[t.segs.length-1][1]=Date.now();
  const work=tElapsed(t),start=t.segs[0][0],end=t.segs[t.segs.length-1][1];
  if(work<60000){toast('Sessão com menos de 1 minuto — não foi registrada.','err')}
  else{addEntry({id:uid(),clientId:t.clientId,activity:t.activity,desc:t.desc,contentId:t.contentId,start,end,dur:work,pause:Math.max(0,end-start-work),manual:false});toast('Sessão registrada: '+dur(work))}
  Object.assign(t,{status:'idle',segs:[],desc:'',contentId:''});t.pomo.phase='focus';t.pomo.mark=0;save('timer');refreshTimers();softRender()}
function tDiscard(){const t=T();Object.assign(t,{status:'idle',segs:[],desc:'',contentId:''});save('timer');refreshTimers();softRender()}
function tSet(patch){Object.assign(T(),patch);save('timer');refreshTimers()}
const pomoCfg=()=>S.settings.work.pomo;
function pomoState(){const t=T(),p=t.pomo,c=pomoCfg();if(!p.on||t.status==='idle')return null;
  if(p.phase==='focus'){const left=c.focus*6e4-(tElapsed(t)-(p.mark||0));return{phase:'focus',left,total:c.focus*6e4}}
  const long=p.count>0&&p.count%c.every===0;const len=(long?c.long:c.brk)*6e4;return{phase:p.phase,left:len-(Date.now()-p.ps),total:len,long}}
function pomoTick(){const t=T(),p=t.pomo;if(!p.on||t.status==='idle')return;const st=pomoState();if(!st)return;
  if(st.phase==='focus'&&t.status==='running'&&st.left<=0){p.count=(p.count||0)+1;tPause();p.phase='break';p.ps=Date.now();save('timer');toast('Ciclo de foco concluído. Hora da pausa.','rem')}
  else if(st.phase==='break'&&st.left<=0){p.phase='ready';save('timer');toast('Pausa encerrada. Retome o foco quando quiser.','rem');refreshTimers()}}
function refreshTimers(){renderTimerPill();$$('[data-timer-ui]').forEach(el=>{const f=TIMER_UI[el.dataset.timerUi];if(f)el.innerHTML=f()});tick()}
const TIMER_UI={};
function tick(){const t=T(),el=tElapsed(t);
  $$('[data-tick=clock]').forEach(n=>n.textContent=clock(el));
  $$('[data-tick=day]').forEach(n=>n.textContent=dur(sumDur(entriesIn(today(),today()))+(t.status!=='idle'?el:0)));
  $$('[data-tick=week]').forEach(n=>{const ws=weekStart(today());n.textContent=dur(sumDur(entriesIn(ws,addDays(ws,6)))+(t.status!=='idle'?el:0))});
  const ps=pomoState();$$('[data-tick=pomo]').forEach(n=>n.textContent=ps?clock(Math.max(0,ps.left)).slice(3):'');
  $$('[data-tick=ring]').forEach(n=>{const goal=(S.settings.work.goalDay||8)*36e5;const v=sumDur(entriesIn(today(),today()))+(t.status!=='idle'?el:0);n.style.setProperty('--p',Math.min(1,v/goal))});
  const tp=$('#tp-clock');if(tp)tp.textContent=clock(el)}
function renderTimerPill(){const box=$('#tpill');if(!box)return;const t=T();if(t.status==='idle'){box.innerHTML='';return}
  box.innerHTML=`<button class="timer-pill ${t.status==='paused'?'paused':''}" data-a="go" data-to="horas" title="Sessão de trabalho ${t.status==='paused'?'pausada':'em andamento'}"><span class="dotlive"></span><span class="num" id="tp-clock">${clock(tElapsed(t))}</span><span class="tp-txt muted small ell" style="max-width:120px">${esc(clientName(t.clientId)||t.activity)}</span></button>`}

/* ================= Lembretes e notificações ================= */
function firedSet(){try{return new Set(JSON.parse(lsGet('elevhub:fired')||'[]'))}catch(e){return new Set()}}
function reminders(){const out=[],N=S.settings.notif,lead=(N.lead||0)*6e4,now=Date.now();
  if(N.tasks)for(const n of S.notes)if(n.remind)out.push({id:'n'+n.id+n.remind,at:n.remind,title:'Lembrete: '+(n.title||'Post-it'),go:'inicio'});
  if(N.tasks)for(const t of S.tasks)if(!t.done&&t.date&&t.time)out.push({id:'t'+t.id+t.date+t.time,at:spTs(t.date,t.time)-lead,title:'Tarefa: '+t.title+' às '+t.time,go:'inicio'});
  if(N.events)for(const ev of occurrences(today(),addDays(today(),1)))if(ev.src==='event'&&!ev.allDay&&ev.notify!=null&&ev.notify!=='')out.push({id:'e'+ev.id+ev.date,at:spTs(ev.date,ev.start)-ev.notify*6e4,title:ev.title+' às '+ev.start,go:'calendario'});
  if(N.renewals)for(const c of S.clients)for(const k of c.contracts||[])if(k.end&&k.remindDays!=null&&k.status!=='encerrado')out.push({id:'k'+k.id+k.end,at:spTs(addDays(k.end,-k.remindDays),'09:00'),title:'Renovação de contrato: '+c.name+' ('+fmtD(k.end)+')',go:'cliente-'+c.id});
  if(N.invoices)for(const c of S.clients)for(const f of c.invoices||[])if(f.remind)out.push({id:'f'+f.id+f.remind,at:spTs(f.remind,'09:00'),title:'Nota fiscal '+(f.number||'')+' — '+c.name,go:'cliente-'+c.id});
  if(N.proposals)for(const p of S.proposals)if(p.follow&&!['aprovada','recusada','expirada'].includes(p.status))out.push({id:'p'+p.id+p.follow,at:spTs(p.follow,'09:00'),title:'Acompanhar proposta: '+(p.title||p.prospect||'Proposta'),go:'proposta-'+p.id});
  if(FIN()){const td=today();for(const i of finDueItems(td,td))if(i.status!=='paid'&&(i.type==='income'?N.receipts:N.payments))out.push({id:'fin'+i.key,at:spTs(td,'09:00'),title:(i.type==='income'?'Recebimento hoje: ':'Pagamento hoje: ')+i.description+' · '+fmtC(i.amountCents),go:'fin-calendario'})}
  return out.filter(r=>r.at&&r.at<=now&&r.at>now-12*36e5)}
function checkReminders(){const f=firedSet();let any=false;for(const r of reminders()){if(f.has(r.id))continue;f.add(r.id);any=true;toast(r.title,'rem');INBOX.unshift({...r,seen:false})}
  if(any){lsSet('elevhub:fired',JSON.stringify([...f].slice(-400)));renderBell()}}
const INBOX=[];
function alertsList(){const td=today(),out=[],N=S.settings.notif;
  for(const r of INBOX.slice(0,8))out.push({icon:'bell',title:r.title,meta:'Lembrete',go:r.go,tone:'y'});
  if(N.events)for(const o of occurrences(td,td))if(!['payday','renew','task','fin'].includes(o.src))out.push({icon:'cal',title:o.title,meta:o.allDay?'Hoje · dia inteiro':'Hoje · '+o.start,go:o.src==='content'?'conteudos':'calendario'});
  if(N.tasks){const late=S.tasks.filter(t=>!t.done&&t.date&&t.date<td);if(late.length)out.push({icon:'alert',title:late.length+' tarefa(s) atrasada(s)',meta:'Tarefas',go:'inicio',tone:'r'});
    const tt=S.tasks.filter(t=>!t.done&&(t.date===td||!t.date));if(tt.length)out.push({icon:'checksq',title:tt.length+' tarefa(s) pendente(s) hoje',meta:'Tarefas',go:'inicio'})}
  if(N.deadlines)for(const c of S.contents){if(c.due&&c.col!=='pub'&&c.due>=td&&c.due<=addDays(td,3))out.push({icon:'flag',title:c.title||'Conteúdo',meta:'Prazo '+fmtDS(c.due)+(c.clientId?' · '+clientName(c.clientId):''),go:'conteudos',tone:c.due===td?'r':''});else if(c.due&&c.col!=='pub'&&c.due<td)out.push({icon:'flag',title:(c.title||'Conteúdo')+' — atrasado',meta:'Prazo '+fmtDS(c.due),go:'conteudos',tone:'r'})}
  if(N.receipts)for(const o of occurrences(td,addDays(td,3)))if(o.src==='payday')out.push({icon:'wallet',title:o.title,meta:'Recebimento previsto '+fmtDS(o.date),go:'financeiro'});
  if(FIN()){const due=finDueItems(addDays(td,-90),addDays(td,3)).filter(i=>i.status!=='paid');
    const lo=due.filter(i=>i.date<td&&i.type!=='income'),li=due.filter(i=>i.date<td&&i.type==='income');
    if(N.due&&lo.length)out.push({icon:'alert',title:lo.length+' conta(s) vencida(s) · '+fmtC(lo.reduce((s,i)=>s+i.amountCents,0)),meta:'Financeiro',go:'fin-calendario',tone:'r'});
    if(N.receipts&&li.length)out.push({icon:'wallet',title:li.length+' recebimento(s) em atraso · '+fmtC(li.reduce((s,i)=>s+i.amountCents,0)),meta:'Financeiro',go:'fin-entradas',tone:'y'});
    for(const i of due.filter(i=>i.date>=td).sort((a,b)=>a.date.localeCompare(b.date))){const inc=i.type==='income';if(inc?!N.receipts:!N.payments)continue;out.push({icon:inc?'wallet':'doc',title:(inc?'Receber · ':'Pagar · ')+i.description+' · '+fmtC(i.amountCents),meta:i.date===td?'Vence hoje':'Vence '+fmtDS(i.date),go:'fin-calendario',tone:i.date===td?'y':''})}}
  if(N.renewals)for(const c of S.clients)for(const k of c.contracts||[])if(k.end&&k.status!=='encerrado'&&k.end>=td&&k.end<=addDays(td,30))out.push({icon:'repeat',title:'Contrato de '+c.name+' vence em '+fmtDS(k.end),meta:'Renovação',go:'cliente-'+c.id,tone:'y'});
  if(N.proposals)for(const p of S.proposals)if(p.status==='enviada'||p.status==='negociacao'){if(p.valid&&p.valid<td)out.push({icon:'doc',title:(p.title||'Proposta')+' — validade expirada',meta:'Atualize o status',go:'proposta-'+p.id,tone:'y'})}
  return out}
function renderBell(){const b=$('#bell');if(!b)return;const n=alertsList().length;b.querySelector('.badge')?.remove();if(n)b.insertAdjacentHTML('beforeend','<span class="badge"></span>')}
ACT.bell=el=>{const list=alertsList();INBOX.forEach(i=>i.seen=true);
  popover(el,`<div style="padding:16px 16px 8px" class="row between"><h3>Notificações</h3><span class="tag">${list.length}</span></div><div style="padding:4px 8px 10px">${list.length?list.map(a=>`<button class="menu-al" data-a="go" data-to="${esc(a.go)}"><span class="ai ${a.tone||''}">${ic(a.icon,'sm')}</span><span class="grow"><b>${esc(a.title)}</b><span class="muted xs">${esc(a.meta)}</span></span></button>`).join(''):`<div style="padding:8px">${empty('bell','Tudo em dia','Nenhum aviso para hoje.')}</div>`}</div>`)};
