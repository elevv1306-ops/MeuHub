/* ================= Sincronização global do HUB (GitHub Gist da sua conta) =================
   Fora do claude.ai, todos os dados do HUB passam a ficar no MESMO Gist secreto que o Financeiro já usa
   (arquivo próprio "criohub-dados.json"; o arquivo do Financeiro não é tocado). O navegador guarda uma cópia
   (cache e uso sem internet); a fonte principal é a nuvem.
   - Salvamento automático: cada alteração marca "pendente" (guardado no aparelho, sobrevive a recarregar).
   - Envio: lê a versão da nuvem, mescla em 3 vias (14-merge-core.js), grava e RELÊ para confirmar.
     "Salvo e sincronizado" só aparece depois dessa confirmação.
   - Recebimento: consulta leve a cada 15 s com a página aberta (ETag: sem mudança não conta no limite do GitHub),
     ao voltar para o app e ao recuperar a internet.
   - Primeira vez num aparelho com dados: backup local + tela mostrando as diferenças antes de mesclar.
   O token continua só no navegador de cada aparelho (o mesmo do Financeiro); nada vai para o código. */
const GS={file:'criohub-dados.json',cfgKey:'elev-finance:gist',baseKey:'criohub:sync:base',dirtyKey:'criohub:sync:dirty',logKey:'criohub:sync:log',bkKey:'criohub:backup:',devKey:'criohub:device',
  on:false,busy:false,again:false,etag:null,timer:null,poll:null,retry:null,rev:0,lastOk:0,lastTry:0,remoteTs:{},err:'',waiting:false};
function gsCfg(){try{const c=JSON.parse(lsGet(GS.cfgKey)||'null');return c&&c.token&&c.gistId?c:null}catch(e){return null}}
function gsDevice(){let d=lsGet(GS.devKey);if(!d){const ua=navigator.userAgent||'';const kind=/iPhone/.test(ua)?'iPhone':/iPad/.test(ua)?'iPad':/Android/.test(ua)?'Android':/Mac/.test(ua)?'Mac':/Windows/.test(ua)?'Windows':'Navegador';d=kind+' · '+uid().slice(-4);lsSet(GS.devKey,d)}return d}
function gsLog(type,msg){let l=[];try{l=JSON.parse(lsGet(GS.logKey)||'[]')}catch(e){}l.unshift({at:Date.now(),type,msg});lsSet(GS.logKey,JSON.stringify(l.slice(0,60)))}
function gsLogList(){try{return JSON.parse(lsGet(GS.logKey)||'[]')}catch(e){return[]}}
const gsDirty=()=>lsGet(GS.dirtyKey)==='1';
function gsMarkDirty(){GS.rev++;lsSet(GS.dirtyKey,'1')}
function gsBase(){try{return JSON.parse(lsGet(GS.baseKey)||'null')}catch(e){return null}}
function gsSetBase(doc){if(!lsSet(GS.baseKey,JSON.stringify(doc)))gsLog('erro','Sem espaço no navegador para guardar a referência da sincronização')}
function gsSnap(){return JSON.parse(JSON.stringify(S))}
/* ---------- GitHub ---------- */
class GsErr extends Error{constructor(m,s){super(m);this.status=s}}
async function gsReq(cfg,method,body,etag){let res;
  try{res=await fetch('https://api.github.com/gists/'+cfg.gistId,{method,cache:'no-store',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+String(cfg.token).trim(),'X-GitHub-Api-Version':'2022-11-28',...(etag?{'If-None-Match':etag}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined})}
  catch(e){throw new GsErr('Sem conexão com a internet',0)}
  if(res.status===304)return{notModified:true};
  if(res.status===401)throw new GsErr('Token do GitHub inválido ou expirado',401);
  if(res.status===403||res.status===429)throw new GsErr('O GitHub recusou o acesso (permissão de Gist ou limite de uso)',res.status);
  if(res.status===404)throw new GsErr('Gist de dados não encontrado',404);
  if(!res.ok)throw new GsErr('Erro do GitHub ('+res.status+')',res.status);
  return{json:await res.json(),etag:res.headers.get('ETag')};
}
async function gsRead(cfg,etag){const r=await gsReq(cfg,'GET',null,etag);if(r.notModified)return r;
  const f=r.json&&r.json.files&&r.json.files[GS.file];let doc=null;
  if(f){let txt=f.content||'';if(f.truncated&&f.raw_url){const rr=await fetch(f.raw_url,{cache:'no-store'}).catch(()=>null);if(!rr||!rr.ok)throw new GsErr('Não foi possível baixar o arquivo completo de dados',rr?rr.status:0);txt=await rr.text()}
    try{doc=JSON.parse(txt)}catch(e){throw new GsErr('O arquivo de dados do HUB na nuvem está ilegível — nada foi alterado',422)}
    if(!doc||doc.app!=='criohub'||!doc.data)throw new GsErr('O arquivo de dados do HUB na nuvem tem formato inesperado — nada foi alterado',422)}
  return{doc,etag:r.etag};
}
async function gsWrite(cfg,doc){const r=await gsReq(cfg,'PATCH',{files:{[GS.file]:{content:JSON.stringify(doc)}}});return r.etag}
/* ---------- Dados do HUB ---------- */
function gsHasUserData(){if(S.contents.length||S.tasks.length||S.notes.length||S.events.length||S.proposals.length||hoursKeys().some(k=>(S[k]||[]).length))return true;
  const d=defaults();if(S.clients.length!==d.clients.length)return true;
  return S.clients.some(c=>c.fee||c.cnpj||c.cpf||c.email||c.phone||c.notes||(c.contracts||[]).length||(c.services||[]).length||c.logo||c.status!=='ativo')}
function gsApply(data,ts){const d=defaults();for(const k of Object.keys(S))if(!(k in data)&&!(k in d))delete S[k];
  for(const [k,v] of Object.entries(data))S[k]=['settings','layout','board','cal'].includes(k)?deepFill(d[k],v):v;
  for(const k of Object.keys(d))if(S[k]===undefined)S[k]=d[k];
  for(const [k,t] of Object.entries(ts||{}))if((t||0)>(TS[k]||0))TS[k]=t;
  if(!S.timer||!Array.isArray(S.timer.segs))S.timer=d.timer;
  lsSet(LS,JSON.stringify({data:S,ts:TS}));try{applyTheme()}catch(e){}softRender();try{refreshTimers()}catch(e){}}
function gsDoc(data,ts){return{app:'criohub',v:1,updatedAt:new Date().toISOString(),by:gsDevice(),ts,data}}
function gsBackupLocal(why){const k=GS.bkKey+new Date().toISOString().slice(0,19);
  const ok=lsSet(k,JSON.stringify({app:'ELEV HUB',version:1,exportedAt:new Date().toISOString(),why,data:S}));
  try{const ks=Object.keys(localStorage).filter(x=>x.startsWith(GS.bkKey)).sort();while(ks.length>3)localStorage.removeItem(ks.shift())}catch(e){}
  gsLog(ok?'backup':'erro',ok?'Backup deste aparelho guardado ('+why+')':'Não havia espaço para o backup local — baixe um backup em Configurações › Dados');return ok}
function gsBackups(){try{return Object.keys(localStorage).filter(x=>x.startsWith(GS.bkKey)).sort().reverse()}catch(e){return[]}}
/* ---------- Estado no topo ---------- */
function gsState(st,msg){GS.err=st==='warn'||st==='offline'?msg||'':'';setSync(st,msg)}
/* ---------- Ciclo de sincronização ---------- */
function gsSchedule(ms=1200){if(!GS.on)return;clearTimeout(GS.timer);GS.timer=setTimeout(()=>gsCycle(),ms)}
function gsTouched(){if(!GS.on)return;gsMarkDirty();gsState('busy');gsSchedule()}
async function gsCycle(){if(!GS.on||GS.waiting)return;if(GS.busy){GS.again=true;return}
  const cfg=gsCfg();if(!cfg){gsStop('O GitHub foi desconectado neste aparelho');return}
  GS.busy=true;GS.lastTry=Date.now();clearTimeout(GS.retry);
  let chosen=null; // escolha da primeira sincronização vale para as próximas voltas deste ciclo
  try{for(let round=0;round<4;round++){
      const dirty=gsDirty(),rev0=GS.rev;
      if(dirty)gsState('busy');
      const r=await gsRead(cfg,!dirty&&round===0&&gsBase()?GS.etag:null);
      if(r.notModified){GS.lastOk=Date.now();gsState('ok');return}
      GS.etag=r.etag;let remote=r.doc;let base=gsBase();
      if(!base){ // primeira sincronização deste aparelho
        if(!remote){gsBackupLocal('primeira cópia na nuvem');const doc=gsDoc(gsSnap(),{...TS});await gsWrite(cfg,doc);const v=await gsRead(cfg,null);GS.etag=v.etag;
          if(v.doc&&MG.eq(v.doc.data,doc.data)){gsSetBase(v.doc);if(GS.rev===rev0)lsSet(GS.dirtyKey,'0');gsLog('ok','Cópia inicial do HUB criada na nuvem a partir deste aparelho');GS.lastOk=Date.now();gsState(gsDirty()?'busy':'ok');if(gsDirty())continue;return}
          continue}
        if(!gsHasUserData()){gsApply(remote.data,remote.ts);gsSetBase(remote);lsSet(GS.dirtyKey,'0');GS.remoteTs=remote.ts||{};gsLog('ok','Dados da nuvem carregados neste aparelho');GS.lastOk=Date.now();gsState('ok');return}
        if(!chosen&&GS.deferFirst){gsState('warn','Sincronização pausada: escolha como juntar os dados deste aparelho (Configurações › Dados › Sincronizar agora)');return}
        if(!chosen){gsBackupLocal('antes da primeira mescla');chosen=await gsFirstDialog(remote)}
        const choice=chosen;
        if(choice==='cloud'){gsApply(remote.data,remote.ts);gsSetBase(remote);lsSet(GS.dirtyKey,'0');gsLog('ok','Este aparelho passou a usar os dados da nuvem (backup local guardado)');GS.lastOk=Date.now();gsState('ok');return}
        if(choice!=='merge'){GS.deferFirst=true;gsState('warn','Sincronização pausada: escolha como juntar os dados deste aparelho (Configurações › Dados › Sincronizar agora)');return}
        base=null}
      if(!remote){gsLog('aviso','O arquivo de dados sumiu da nuvem — recriado a partir deste aparelho');remote=gsDoc({},{})}
      if(GS.rev!==rev0)continue; // houve edição durante a leitura: recomeça com a versão nova
      const local=gsSnap();
      const m=MG.merge(base?base.data:null,local,remote.data,TS,remote.ts||{});
      if(m.conflicts.length)gsLog('conflito',m.conflicts.length+' campo(s) editado(s) nos dois aparelhos — ficou a alteração mais recente: '+m.conflicts.slice(0,4).join(', ')+(m.conflicts.length>4?'…':''));
      if(m.kept.length)gsLog('aviso','Registro apagado num aparelho e editado no outro foi mantido: '+m.kept.slice(0,3).join(', '));
      if(m.dedup)gsLog('ok',m.dedup+' registro(s) iguais reconhecidos — não duplicados');
      const ts={...(remote.ts||{})};for(const [k,t] of Object.entries(TS))if((t||0)>(ts[k]||0))ts[k]=t;
      if(!MG.eq(m.data,local))gsApply(m.data,ts);
      if(MG.eq(m.data,remote.data)){gsSetBase(remote);GS.remoteTs=remote.ts||{};if(GS.rev===rev0)lsSet(GS.dirtyKey,'0');GS.lastOk=Date.now();gsState(gsDirty()?'busy':'ok');if(gsDirty())continue;return}
      const doc=gsDoc(m.data,ts);await gsWrite(cfg,doc);
      const v=await gsRead(cfg,null); // confirmação: relê o que ficou gravado
      GS.etag=v.etag;
      if(v.doc&&MG.eq(v.doc.data,m.data)){gsSetBase(v.doc);GS.remoteTs=v.doc.ts||{};if(GS.rev===rev0)lsSet(GS.dirtyKey,'0');GS.lastOk=Date.now();
        if(!gsDirty()){gsState('ok');return}continue}
      gsLog('aviso','Outro aparelho gravou ao mesmo tempo — mesclando de novo');
    }
    gsState('warn','Muitas alterações simultâneas — tentando de novo');gsLog('erro','Sincronização não convergiu após 4 tentativas; nova tentativa em 15 s');GS.retry=setTimeout(()=>gsCycle(),15000);
  }catch(e){const off=e.status===0;gsLog('erro',e.message||'Falha ao sincronizar');
    gsState(off?'offline':'warn',off?'Sem internet — alterações guardadas neste aparelho; serão enviadas ao reconectar':(e.message||'Falha ao sincronizar')+(e.status===401||e.status===404?' — reconecte em Financeiro › Configurações › Dados':''));
    if(e.status!==401&&e.status!==404&&e.status!==422)GS.retry=setTimeout(()=>gsCycle(),off?20000:30000)}
  finally{GS.busy=false;if(GS.again){GS.again=false;gsSchedule(300)}}
}
/* ---------- Primeira sincronização num aparelho que já tem dados ---------- */
const GS_LABEL={clients:'Clientes',contents:'Conteúdos',tasks:'Tarefas',notes:'Post-its',events:'Eventos do calendário',proposals:'Propostas',catalog:'Catálogo de serviços',templates:'Modelos de contrato',ptemplates:'Modelos de proposta',settings:'Configurações e aparência',layout:'Layouts das páginas',board:'Etapas do quadro',cal:'Categorias do calendário',timer:'Cronômetro',activities:'Atividades',rtLinks:'Links dos roteiros'};
function gsFirstDialog(remote){return new Promise(res=>{GS.waiting=true;let done=false;
  const rows=MG.diffSummary(gsSnap(),remote.data).filter(r=>r.differs||r.onlyLocal||r.onlyRemote).map(r=>{const nm=GS_LABEL[r.k]||(/^hours-/.test(r.k)?'Horas de '+r.k.slice(6,10)+'/'+r.k.slice(11):r.k);
    return `<tr><td>${esc(nm)}</td>${r.differs?`<td colspan="3" class="muted">versões diferentes — mescladas campo a campo</td>`:`<td class="right num">${r.same}</td><td class="right num">${r.onlyLocal}</td><td class="right num">${r.onlyRemote}</td>`}</tr>`}).join('');
  const m=modal({title:'Sincronizar este aparelho',sub:'A nuvem já tem dados do Criô HUB e este aparelho também tem os seus. Nada foi alterado ainda.',
    body:`<div class="note g">${ic('lock','sm')}<span>Um backup completo deste aparelho já foi guardado aqui. Você também pode baixá-lo antes de continuar.</span></div>
    ${rows?`<div class="scroll" style="margin-top:12px"><table class="t"><thead><tr><th>Área</th><th class="right">Iguais</th><th class="right">Só neste aparelho</th><th class="right">Só na nuvem</th></tr></thead><tbody>${rows}</tbody></table></div>`:'<p class="muted" style="margin-top:12px">Os dados deste aparelho e da nuvem são iguais.</p>'}
    <p class="muted small" style="margin-top:12px"><b>Mesclar</b> junta tudo sem duplicar: registros iguais são reconhecidos e, quando o mesmo campo difere, fica a versão alterada por último. <b>Usar a nuvem</b> descarta os dados deste aparelho (o backup continua guardado).</p>`,
    foot:`<button class="btn ghost" data-bk>${ic('download','sm')}Baixar backup</button><div class="r"><button class="btn" data-cloud>Usar a nuvem</button><button class="btn pri" data-merge>${ic('check','sm')}Mesclar sem duplicar</button></div>`,
    onClose:()=>{GS.waiting=false;if(!done)res('later')}});
  $('[data-bk]',m).onclick=()=>saveDownload('criohub-backup-aparelho-'+today()+'.json',JSON.stringify({app:'ELEV HUB',version:1,exportedAt:new Date().toISOString(),data:S},null,1));
  $('[data-merge]',m).onclick=()=>{done=true;GS.waiting=false;m.close();res('merge')};
  $('[data-cloud]',m).onclick=async()=>{if(!await confirmDlg('Usar só os dados da nuvem?','Os dados deste aparelho que não estão na nuvem deixam de aparecer aqui. O backup local fica guardado e pode ser restaurado em Configurações › Dados.',{ok:'Usar a nuvem',danger:false}))return;done=true;GS.waiting=false;m.close();res('cloud')};
})}
/* ---------- Ligar / desligar ---------- */
function gsStart(){if(GS.on||SYNC.db)return;const cfg=gsCfg();if(!cfg){setSync('local');return}
  GS.on=true;gsState(gsDirty()?'busy':'wait');gsCycle();
  clearInterval(GS.poll);GS.poll=setInterval(()=>{if(!document.hidden&&!GS.busy)gsCycle()},15000)}
function gsStop(msg){GS.on=false;clearInterval(GS.poll);clearTimeout(GS.timer);clearTimeout(GS.retry);setSync('local',msg||'')}
window.addEventListener('online',()=>{if(GS.on)gsCycle()});
window.addEventListener('offline',()=>{if(GS.on)gsState('offline','Sem internet — alterações guardadas neste aparelho; serão enviadas ao reconectar')});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&GS.on&&Date.now()-GS.lastTry>3000)gsCycle()});
window.addEventListener('pagehide',()=>{if(GS.on&&gsDirty()){clearTimeout(GS.timer);gsCycle()}});
// O Financeiro conecta/desconecta o GitHub pela tela dele: o HUB acompanha sem recarregar.
setInterval(()=>{if(SYNC.db)return;const c=gsCfg();if(c&&!GS.on)gsStart();else if(!c&&GS.on)gsStop('GitHub desconectado neste aparelho')},5000);
ACT.gsNow=()=>{GS.deferFirst=false;if(!GS.on){toast('Conecte o GitHub em Financeiro › Configurações › Dados para sincronizar.','err');return}gsCycle().then(()=>{toast(SYNC.state==='ok'?'Tudo sincronizado':'Ainda não sincronizado: '+(GS.err||'veja o registro'),SYNC.state==='ok'?'':'err');if(route().page==='ajustes')render()})};
ACT.gsBackupGet=el=>{const raw=lsGet(el.dataset.k);if(raw)saveDownload('criohub-backup-'+el.dataset.k.slice(GS.bkKey.length).replace(/[:T]/g,'-')+'.json',raw)};
