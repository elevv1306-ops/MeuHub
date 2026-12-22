/* ================= Dados padrão ================= */
const SEED_CLIENTS=['Central Parafusos','Mundo Animal','Super Econômico','Milk Club','UN Refresco','Studio 7','Real Massas','Pizzaria Tropical','Mundinho da Criança','Márcia Beauty & Intimates','Central das Carnes Esmeraldas'];
const FREE_SEED=['Milk Club','Mundinho da Criança'];
const TABS=[{id:'inicio',label:'Início',icon:'home'},{id:'conteudos',label:'Conteúdos',icon:'layers'},{id:'calendario',label:'Calendário',icon:'cal'},{id:'clientes',label:'Clientes',icon:'users'},{id:'propostas',label:'Propostas',icon:'doc'},{id:'financeiro',label:'Financeiro',icon:'wallet'},{id:'horas',label:'Horas',icon:'clock'}];
const HOME_BLOCKS={agenda:'Agenda do dia',timer:'Cronômetro',tasks:'Tarefas do dia',notes:'Post-its',fin:'Financeiro',prod:'Produtividade',deadlines:'Prazos de entrega'};
const NOTE_COLORS=['#B8F5D4','#FDE68A','#FBCFE8','#BFDBFE','#DDD6FE','#FED7AA','#E5E7EB'];
const blankClient=(name,o={})=>({id:uid(),name,status:'ativo',free:false,createdAt:Date.now(),
  legal:'',owner:'',cpf:'',cnpj:'',email:'',phone:'',whats:'',address:'',socials:'',startDate:'',notes:'',logo:null,
  services:[],pack:'',fee:null,payDay:null,discount:'',terms:'',freq:'',postDays:'',directCost:null,extras:[],
  contracts:[],invoices:[],brand:{colors:[],fonts:'',logos:[],refs:[],canva:'',figma:'',notes:''},
  footer:{address:'',phone:'',hours:'',slogan:'',phrases:'',hashtags:'',other:''},trello:'',...o});
function defaults(){
  return {
    settings:{appName:'Criô HUB',logo:null,theme:'dark',accent:'#F1E9D5',deep:'#28466E',hl:'#C9D6EA',bg:'#04070D',font:'Manrope',fs:14,radius:20,density:'normal',cards:'glass',anim:true,
      tabs:TABS.map(t=>({id:t.id,on:true})),
      profile:{name:'',email:'',photo:null,role:'',bio:''},
      company:{legal:'',trade:'Criô',logo:null,doc:'',address:'',phone:'',email:'',about:'',site:'',insta:''},
      notif:{events:true,tasks:true,deadlines:true,payments:true,receipts:true,due:true,renewals:true,invoices:true,proposals:true,lead:30},
      work:{days:[1,2,3,4,5],start:'08:00',end:'18:00',goalDay:8,goalWeek:40,breakMin:60,pomo:{focus:25,brk:5,long:15,every:4}},
      costs:{fixed:null,target:null},
      server:{url:''},trello:{boardId:''},
      iosReminders:{enabled:false,lists:['Criô HUB'],defaultList:'Criô HUB',exportHub:true}},
    layout:{home:[{id:'agenda',span:8,on:true},{id:'timer',span:4,on:true},{id:'tasks',span:5,on:true},{id:'notes',span:7,on:true},{id:'fin',span:12,on:true},{id:'prod',span:6,on:true},{id:'deadlines',span:6,on:true}]},
    notes:[],tasks:[],
    clients:SEED_CLIENTS.map(n=>blankClient(n,{free:FREE_SEED.includes(n)})),
    board:{columns:[{id:'todo',name:'A fazer'},{id:'prod',name:'Em produção'},{id:'review',name:'Em aprovação'},{id:'ok',name:'Aprovado'},{id:'pub',name:'Publicado'}],
      formats:['Feed','Stories','Carrossel','Reels','Vídeo','Outros']},
    contents:[],events:[],
    cal:{cats:[{id:'pub',name:'Publicações',color:'#34E89E'},{id:'rec',name:'Gravações',color:'#FF8A3D'},{id:'meet',name:'Reuniões',color:'#5CC8FF'},{id:'deliv',name:'Entregas',color:'#C4A6FF'},{id:'appt',name:'Compromissos',color:'#7CFFC4'},{id:'pay',name:'Pagamentos',color:'#FF6B5E'},{id:'rcv',name:'Recebimentos',color:'#B8F25A'},{id:'renew',name:'Renovações',color:'#FFB547'},{id:'other',name:'Outros',color:'#9AA8A1'}]},
    proposals:[],
    catalog:[{id:uid(),name:'Gestão de redes sociais',desc:'',price:null,unit:'mês'},{id:uid(),name:'Design gráfico',desc:'',price:null,unit:'peça'},{id:uid(),name:'Produção audiovisual',desc:'',price:null,unit:'projeto'},{id:uid(),name:'Edição de vídeo',desc:'',price:null,unit:'vídeo'}],
    templates:[],ptemplates:[],rtLinks:{},
    activities:['Design gráfico','Edição de vídeo','Gravação','Criação de conteúdo','Criação de roteiro','Criação de legendas','Planejamento','Administrativo','Outros'],
    timer:{status:'idle',segs:[],clientId:'',activity:'',desc:'',contentId:'',pomo:{on:false,phase:'focus',mark:0,ps:0,count:0}},
  };
}
/* ================= Store + sincronização ================= */
const LS='elevhub:v1';
let S=null; const TS={};
function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{localStorage.setItem(k,v);return true}catch(e){return false}}
function loadLocal(){
  const d=defaults();let raw=null;try{raw=JSON.parse(lsGet(LS)||'null')}catch(e){}
  if(raw&&raw.data){S=Object.assign(d,raw.data);Object.assign(TS,raw.ts||{});
    for(const k of ['settings','layout','board','cal'])S[k]=deepFill(defaults()[k],S[k]);}
  else{S=d;}
}
function deepFill(def,cur){if(!cur||typeof cur!=='object'||Array.isArray(cur))return cur??def;const o={...def,...cur};for(const k in def){if(def[k]&&typeof def[k]==='object'&&!Array.isArray(def[k]))o[k]=deepFill(def[k],cur[k])}return o}
let lsTimer=null;
function persistLocal(){clearTimeout(lsTimer);lsTimer=setTimeout(()=>{if(!lsSet(LS,JSON.stringify({data:S,ts:TS})))setSync('warn','Armazenamento local indisponível')},250)}
const SYNC={db:null,uid:null,state:'local',queue:{},busy:{},dirty:{},pend:{},ready:false};
function save(...keys){const now=Date.now();for(const k of keys){TS[k]=now;queueRemote(k)}persistLocal();flash();if(typeof gsTouched==='function')gsTouched()}
function queueRemote(k){if(!SYNC.db||!SYNC.uid)return;SYNC.pend[k]=true;clearTimeout(SYNC.queue[k]);SYNC.queue[k]=setTimeout(()=>pushKey(k),900);setSync('busy')}
async function pushKey(k){
  if(SYNC.busy[k]){SYNC.dirty[k]=true;return}
  SYNC.busy[k]=true;
  try{const body={v:S[k]??null,ts:TS[k]||Date.now()};const size=JSON.stringify(body).length;
    if(size>240000){toast('Os dados de “'+k+'” estão grandes demais para sincronizar. Reduza anexos embutidos.','err')}
    else await SYNC.db.collection('data/users/'+SYNC.uid).doc(k).set(body);
    setSync('ok');
  }catch(e){setSync('warn',e&&e.code==='quota_exceeded'?'Limite de armazenamento atingido':'Falha ao sincronizar — salvo neste navegador')}
  SYNC.busy[k]=false;if(SYNC.dirty[k]){SYNC.dirty[k]=false;pushKey(k)}else SYNC.pend[k]=false;
}
function setSync(st,msg){SYNC.state=st;SYNC.msg=msg||'';const el=$('#sync');if(!el)return;
  const gist=typeof GS!=='undefined'&&GS.on;const map={ok:['ok',gist?'Salvo e sincronizado':'Sincronizado'],busy:['',gist?'Sincronizando…':'Salvando…'],warn:['warn',msg||'Atenção'],offline:['warn','Sem internet · pendente'],local:['warn','Salvo neste navegador'],wait:['','Conectando…']};
  const [c,t]=map[st]||map.local;el.className='sync '+c;el.innerHTML='<i></i><span>'+esc(t)+'</span>';el.title=msg||t;el.dataset.a='settingsAt';el.dataset.sec='dados';el.style.cursor='pointer'}
async function initRemote(){
  if(!window.claude||!window.claude.use){setSync('local');return}
  setSync('wait');
  let db=null,user=null;
  try{[db,user]=await Promise.all([window.claude.use('db'),window.claude.use('user')])}catch(e){}
  ASSETS_P=window.claude.use('assets').catch(()=>null);
  DLS_P=window.claude.use('downloads').catch(()=>null);
  if(!db||!user){setSync('local');return}
  let id=null;try{id=await user.id()}catch(e){}
  if(!id){setSync('local');return}
  SYNC.db=db;SYNC.uid=id;
  const to=setTimeout(()=>{if(!SYNC.ready)setSync('warn','Nuvem indisponível — salvo neste navegador')},10000);
  db.collection('data/users/'+id).onSnapshot(snap=>{
    let changed=false;const seen=new Set();
    for(const d of snap.docs){seen.add(d.id);const b=d.data()||{};if(SYNC.pend[d.id])continue;
      if((b.ts||0)>(TS[d.id]||0)){S[d.id]=['settings','layout','board','cal'].includes(d.id)?deepFill(defaults()[d.id],b.v):b.v;TS[d.id]=b.ts;changed=true}}
    if(!snap.metadata.fromCache&&!SYNC.ready){SYNC.ready=true;clearTimeout(to);
      for(const k of Object.keys(S)){if(!seen.has(k)&&S[k]!=null){if(!TS[k])TS[k]=1;pushKey(k)}else if(seen.has(k)){const b=snap.docs.find(x=>x.id===k).data()||{};if((TS[k]||0)>(b.ts||0))pushKey(k)}}
      setSync('ok')}
    if(changed){persistLocal();applyTheme();softRender()}
  },e=>{clearTimeout(to);setSync('warn','Sincronização indisponível — salvo neste navegador')});
}
let ASSETS_P=Promise.resolve(null),DLS_P=Promise.resolve(null);
let flashT=null;function flash(){const el=$('#sync');if(el&&SYNC.state!=='ok'&&SYNC.state!=='busy'&&!SYNC.db){el.classList.add('ok');clearTimeout(flashT);flashT=setTimeout(()=>el.classList.remove('ok'),700)}}
/* Arquivos (assets) */
async function uploadFile(file){
  const A=await ASSETS_P;
  if(!A){toast('Envio de arquivos indisponível nesta visualização. Abra o Criô HUB pelo claude.ai como proprietário.','err');return null}
  try{const r=await A.upload(file);return {id:r.id,name:file.name,url:'/_blob/'+r.id,type:r.contentType||file.type,size:r.sizeBytes||file.size,at:Date.now()}}
  catch(e){toast('Não foi possível enviar “'+file.name+'”.','err');return null}
}
function pickFiles(accept,multiple){return new Promise(res=>{const i=document.createElement('input');i.type='file';if(accept)i.accept=accept;i.multiple=!!multiple;i.onchange=()=>res([...i.files]);i.click()})}
async function pickUpload(accept,multiple){const fs=await pickFiles(accept,multiple);const out=[];for(const f of fs){toast('Enviando '+f.name+'…');const r=await uploadFile(f);if(r)out.push(r)}return out}
const fileUrl=f=>f&&f.url&&/^\/_blob\//.test(f.url)?f.url:null;
async function saveDownload(filename,data){const D=await DLS_P;if(!D){try{const blob=data instanceof Blob?data:new Blob([data],{type:'application/octet-stream'});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);toast('Arquivo pronto: '+filename);return true}catch(e){toast('Download indisponível nesta visualização.','err');return false}}
  try{await D.save({filename,data});toast('Arquivo pronto: '+filename);return true}catch(e){if(e&&e.code!=='declined')toast('Não foi possível gerar o arquivo ('+(e.code||'erro')+').','err');return false}}
/* ================= Acesso rápido ================= */
const client=id=>S.clients.find(c=>c.id===id);
const clientName=id=>client(id)?.name||'';
const activeClients=()=>S.clients.filter(c=>c.status!=='inativo').sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
const clientOpts=(sel,empty='Sem cliente')=>`<option value="">${esc(empty)}</option>`+[...S.clients].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(c=>`<option value="${esc(c.id)}" ${c.id===sel?'selected':''}>${esc(c.name)}${c.status==='inativo'?' (inativo)':''}</option>`).join('');
const opts=(arr,sel)=>arr.map(o=>{const v=typeof o==='string'?o:o.v,l=typeof o==='string'?o:o.l;return `<option value="${esc(v)}" ${String(v)===String(sel??'')?'selected':''}>${esc(l)}</option>`}).join('');
const catOf=id=>S.cal.cats.find(c=>c.id===id)||S.cal.cats[S.cal.cats.length-1];
const isBilled=c=>{if(!c||c.free||c.status!=='ativo')return false;const r=finRecFor(c);return r?recActive(r):c.fee>0};
function monoHTML(c,cls=''){if(!c)return `<div class="mono ${cls}" style="background:var(--sub2);color:var(--muted)">—</div>`;const u=fileUrl(c.logo);return `<div class="mono ${cls}" style="background:${monoBg(c.name)}">${u?`<img src="${esc(u)}" alt="">`:esc(initials(c.name))}</div>`}
/* Horas */
const hoursKeys=()=>Object.keys(S).filter(k=>/^hours-\d{4}-\d{2}$/.test(k));
const allEntries=()=>hoursKeys().flatMap(k=>S[k]||[]);
function addEntry(e){const k='hours-'+dkey(e.start).slice(0,7);(S[k]=S[k]||[]).push(e);save(k)}
function findEntry(id){for(const k of hoursKeys()){const i=(S[k]||[]).findIndex(e=>e.id===id);if(i>-1)return{k,i,e:S[k][i]}}return null}
function removeEntry(id){const f=findEntry(id);if(f){S[f.k].splice(f.i,1);save(f.k)}}
function updateEntry(id,patch){const f=findEntry(id);if(!f)return;removeEntry(id);addEntry({...f.e,...patch})}
const entriesIn=(a,b,f=()=>true)=>allEntries().filter(e=>{const k=dkey(e.start);return k>=a&&k<=b&&f(e)});
const sumDur=list=>list.reduce((s,e)=>s+(e.dur||0),0);
