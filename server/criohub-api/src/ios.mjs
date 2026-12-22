// GERADO por build.mjs a partir de src/hub/19-ios-core.js — não edite aqui.
/* ================= Lembretes do iPhone ↔ Tarefas do HUB (regras puras, sem tela e sem rede) =================
   Usado pela rotina do servidor (server/criohub-api) quando o atalho do iPhone envia os lembretes das listas
   escolhidas, e pela tela de Configurações para mostrar o estado.
   - Identificador persistente: cada lembrete ligado leva no campo URL o endereço criohub://t/<id da tarefa>.
   - Mescla em 3 vias por campo, com a última versão sincronizada guardada na tarefa (task.ios.s): o que mudou
     só de um lado vale; se o mesmo campo mudou nos dois, fica a versão do iPhone (registrado como conflito).
   - Nada é apagado: lembrete removido no iPhone só desliga a tarefa do iPhone; tarefa removida no HUB não
     apaga o lembrete. Lembretes de listas não escolhidas são ignorados. */
const IOS=(()=>{
const PFX='criohub://t/';
const TZ='-03:00'; // Brasília (sem horário de verão)
const PRI_OUT={alta:'High',media:'Medium',baixa:'Low','':'None'};
function priIn(p){if(p==null||p==='')return '';const s=String(p).toLowerCase().trim();
  if(/^(high|alta|!!!|1|2|3|4)$/.test(s))return 'alta';if(/^(medium|média|media|!!|5)$/.test(s))return 'media';if(/^(low|baixa|!|6|7|8|9)$/.test(s))return 'baixa';return ''}
const bool=v=>v===true||v===1||/^(true|yes|sim|1)$/i.test(String(v??''));
/** Data do Atalhos ("2026-12-22T14:30:00-03:00", "2026-12-22", vazio) → {date,time} no fuso de Brasília. */
function dueIn(d){if(!d)return{date:'',time:''};const s=String(d).trim();if(/^\d{4}-\d{2}-\d{2}$/.test(s))return{date:s,time:''};
  const t=Date.parse(s);if(isNaN(t))return{date:'',time:''};const b=new Date(t-3*36e5).toISOString();const time=b.slice(11,16);return{date:b.slice(0,10),time:time==='00:00'?'':time}}
function dueOut(date,time){if(!date)return '';return time?`${date}T${time}:00${TZ}`:date}
/** Campos comparáveis de uma tarefa e de um lembrete (mesma forma). */
const fromTask=t=>({t:String(t.title||''),n:String(t.notes||''),d:dueOut(t.date||'',t.time||''),c:!!t.done,p:t.pri||''});
const fromItem=i=>{const du=dueIn(i.d);return{t:String(i.t||'').trim(),n:String(i.n||''),d:dueOut(du.date,du.time),c:bool(i.c),p:priIn(i.p)}};
const F=['t','n','d','c','p'];
const toOut=(f,list,u)=>({u,t:f.t,n:f.n,d:f.d,c:f.c,p:PRI_OUT[f.p]||'None',l:list});
function applyToTask(task,f,today){const du=dueIn(f.d);task.title=f.t;task.notes=f.n;task.date=du.date;task.time=du.time;task.pri=f.p;
  if(f.c&&!task.done){task.done=true;task.doneOn=today}else if(!f.c&&task.done){task.done=false;task.doneOn=null}}
const nk=f=>f.t.toLowerCase().replace(/\s+/g,' ')+'|'+f.d;
/**
 * tasks: S.tasks do HUB · items: lembretes enviados pelo atalho [{t,n,d,c,p,l,u}] (índice = posição na lista)
 * cfg: {lists:['Criô HUB'], defaultList:'Criô HUB', exportHub:true} · now: Date.now() · newId(): id de tarefa
 * Retorna {tasks, create:[], update:[], assign:[], stats, log:[]} — create/update/assign são para o atalho;
 * "i" é a posição do lembrete na lista enviada, contando a partir de 1 (como no app Atalhos).
 */
function plan(tasks,items,cfg,now,newId){
  const lists=(cfg.lists&&cfg.lists.length?cfg.lists:['Criô HUB']).map(s=>String(s).trim().toLowerCase());
  const defList=cfg.defaultList||cfg.lists&&cfg.lists[0]||'Criô HUB';
  const today=new Date(now-3*36e5).toISOString().slice(0,10);
  const out={tasks:JSON.parse(JSON.stringify(tasks||[])),create:[],update:[],assign:[],log:[],stats:{received:0,ignored:0,linked:0,newFromPhone:0,newToPhone:0,toPhone:0,toHub:0,conflicts:0,gone:0,orphans:0}};
  const T=new Map(out.tasks.map(t=>[String(t.id),t]));
  const seen=new Set();
  (items||[]).forEach((raw,idx)=>{
    if(!raw||typeof raw!=='object')return;
    const list=String(raw.l||'').trim();
    if(list&&!lists.includes(list.toLowerCase())){out.stats.ignored++;return}
    out.stats.received++;
    const f=fromItem(raw);if(!f.t){out.stats.ignored++;return}
    const u=String(raw.u||'').trim();
    let task=u.startsWith(PFX)?T.get(u.slice(PFX.length)):null;
    if(u.startsWith(PFX)&&!task){out.stats.orphans++;return} // tarefa apagada no HUB: o lembrete fica como está
    if(!task){ // lembrete sem vínculo: pode ser um que já ligamos (o atalho não chegou a gravar a URL) ou um igual
      task=out.tasks.find(t=>!seen.has(String(t.id))&&t.ios&&t.ios.s&&!t.ios.gone&&nk(t.ios.s)===nk(f))
        ||out.tasks.find(t=>!seen.has(String(t.id))&&!t.ios&&nk(fromTask(t))===nk(f));
      if(task){out.assign.push({i:idx+1,u:PFX+task.id});if(!task.ios)task.ios={s:fromTask(task)};task.ios.u=PFX+task.id;task.ios.l=list||defList}
      else{const id=newId();task={id,title:'',notes:'',date:'',time:'',pri:'',clientId:'',done:false,order:-now/1e13,createdAt:now,src:'iphone'};
        applyToTask(task,f,today);task.ios={u:PFX+id,l:list||defList,s:f,at:now};out.tasks.push(task);T.set(id,task);out.assign.push({i:idx+1,u:PFX+id});out.stats.newFromPhone++;seen.add(id);return}}
    seen.add(String(task.id));out.stats.linked++;
    const s=task.ios&&task.ios.s?task.ios.s:fromTask(task);const h=fromTask(task);const res={};let toPhone=false,toHub=false;
    for(const k of F){const ip=f[k]!==s[k],hb=h[k]!==s[k];
      if(ip&&hb&&f[k]!==h[k]){res[k]=f[k];toHub=true;out.stats.conflicts++;out.log.push('Conflito em “'+f.t+'” ('+k+'): ficou a versão do iPhone')}
      else if(ip){res[k]=f[k];toHub=true}else if(hb){res[k]=h[k];toPhone=true}else res[k]=s[k]}
    if(toHub){applyToTask(task,res,today);out.stats.toHub++}
    if(toPhone){out.update.push({i:idx+1,...toOut(res,list||task.ios&&task.ios.l||defList,PFX+task.id)});out.stats.toPhone++}
    const prev=task.ios||{};const nio={...prev,u:PFX+task.id,l:list||prev.l||defList,s:res};delete nio.gone;
    // só carimba quando algo mudou: rodar o atalho sem mudanças não regrava nada
    const strip=o=>JSON.stringify({...o,at:0});if(strip(nio)!==strip(prev)||toHub||toPhone)nio.at=now;task.ios=nio;
  });
  for(const t of out.tasks){const id=String(t.id);if(seen.has(id))continue;
    if(t.ios&&t.ios.u&&!t.ios.pending){if(!t.ios.gone){t.ios.gone=true;out.stats.gone++;out.log.push('“'+t.title+'” não está mais nas listas do iPhone — a tarefa continua no HUB')}continue}
    if(t.ios&&t.ios.pending){ // criado no último envio e ainda não visto: manda de novo (o atalho pode ter falhado)
      out.create.push(toOut(fromTask(t),t.ios.l||defList,PFX+id));continue}
    if(cfg.exportHub!==false&&!t.done&&!t.ios&&String(t.title||'').trim()){const f=fromTask(t);
      out.create.push(toOut(f,defList,PFX+id));t.ios={u:PFX+id,l:defList,s:f,at:now,pending:true};out.stats.newToPhone++}}
  for(const t of out.tasks)if(t.ios&&t.ios.pending&&seen.has(String(t.id)))delete t.ios.pending;
  return out;
}
return {plan,PFX,dueIn,dueOut,priIn,fromTask};
})();

export default IOS;
