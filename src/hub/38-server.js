/* ================= SERVIDOR DO CRIÔ HUB (opcional, gratuito) + LEMBRETES DO IPHONE =================
   O endereço do servidor não é segredo e sincroniza com os aparelhos (S.settings.server.url).
   Cada aparelho se identifica com o token do GitHub que já usa para o Gist; o servidor confere a conta dona.
   O token do Trello e a chave do atalho do iPhone ficam só no servidor (a chave aparece uma única vez, para colar
   no atalho). Nenhuma credencial vai para o código, o GitHub ou URLs. */
function srvUrl(){return String((S.settings.server||{}).url||'').trim().replace(/\/+$/,'')}
function hubTok(){const c=gsCfg();return c&&c.token?String(c.token).trim():''}
async function srvFetch(path,opt={}){const base=srvUrl();if(!base)throw new Error('Servidor do Criô HUB não configurado');const tok=hubTok();if(!tok)throw new Error('Conecte o GitHub neste aparelho (Financeiro › Configurações › Dados)');
  try{return await fetch(base+path,{method:opt.method||'GET',headers:{'X-Criohub-Auth':tok,...(opt.body?{'Content-Type':'application/json'}:{})},body:opt.body?JSON.stringify(opt.body):opt.raw,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})}
  catch(e){throw new Error('Sem conexão com o servidor do Criô HUB')}}
const SRV={health:null,ios:null,iosErr:'',iosAt:0};
function srvSettingsHTML(){const u=srvUrl();const h=SRV.health;
  return `<div class="card integ s12"><div class="chead"><h3>${ic('cloud','sm')}Servidor do Criô HUB</h3><span class="tag ${h===true?'g':h===false?'r':''}">${!u?'Não configurado':h===true?'Respondendo':h===false?'Sem resposta':'Configurado'}</span></div>
   <p class="muted small">Necessário só para o <b>Trello em todos os aparelhos</b> e os <b>Lembretes do iPhone</b>: guarda as credenciais fora do navegador. Roda na Cloudflare (plano gratuito, sem custo). O passo a passo de publicação está em <code>server/criohub-api/README.md</code> no repositório.</p>
   <div class="row wrap" style="gap:8px;margin-top:10px"><input class="in" style="flex:1;min-width:240px" placeholder="https://criohub-api.SEU-USUARIO.workers.dev" value="${esc(u)}" data-c="srvUrl" aria-label="Endereço do servidor" autocomplete="off" spellcheck="false"><button class="btn" data-a="srvTest">${ic('refresh','sm')}Testar</button></div>
   ${u&&!hubTok()?`<div class="note y" style="margin-top:10px">${ic('alert','sm')}<span>Este aparelho ainda não tem o GitHub conectado — conecte em Financeiro › Configurações › Dados para usar o servidor.</span></div>`:''}</div>`}
CH.srvUrl=el=>{const v=el.value.trim().replace(/\/+$/,'');if(v&&!/^https:\/\/[a-z0-9.-]+(:\d+)?(\/[^\s?#]*)?$/i.test(v)){toast('Use o endereço https:// do servidor, sem parâmetros.','err');return}
  if(!S.settings.server)S.settings.server={};S.settings.server.url=v;save('settings');SRV.health=null;TR.srv={state:'unknown'};render();if(v)ACT.srvTest()};
ACT.srvTest=async()=>{const u=srvUrl();if(!u)return;try{const r=await fetch(u+'/health',{cache:'no-store',credentials:'omit'});const j=await r.json();SRV.health=!!(r.ok&&j.ok)}catch(e){SRV.health=false}
  if(SRV.health&&hubTok()){await trSrvCheck();await iosLoad()}toast(SRV.health?'Servidor respondendo':'O servidor não respondeu. Confira o endereço e a publicação.',SRV.health?'':'err');if(route().page==='ajustes')render()};

/* ---------------- Lembretes do iPhone ---------------- */
const IOS_SC_NAME='Criô HUB Lembretes';
const iosCfg=()=>S.settings.iosReminders||(S.settings.iosReminders={enabled:false,lists:['Criô HUB'],defaultList:'Criô HUB',exportHub:true});
async function iosLoad(){if(!srvUrl()||!hubTok()){SRV.ios=null;return}try{const r=await srvFetch('/reminders/status');if(!r.ok)throw new Error('Servidor respondeu '+r.status);SRV.ios=await r.json();SRV.iosErr='';SRV.iosAt=Date.now()}catch(e){SRV.iosErr=e.message}}
function iosState(){const c=iosCfg(),st=SRV.ios;
  if(!srvUrl())return['','Precisa do servidor'];if(!hubTok())return['y','Conecte o GitHub neste aparelho'];if(SRV.iosErr)return['r','Servidor indisponível'];
  if(!st)return['','Verificando…'];if(!st.keySet)return['','Atalho não configurado'];if(!c.enabled)return['y','Desligado no HUB'];
  if(!st.at||st.state==='waiting')return['y','Aguardando o primeiro envio do atalho'];if(st.state==='error')return['r','Erro na última sincronização'];return['g','Sincronizado pelo atalho']}
function iosSettingsHTML(){const c=iosCfg(),st=SRV.ios||{};const [tone,label]=iosState();const when=t=>t?fmtDS(dkey(t))+' '+hhmm(t):'—';const ready=srvUrl()&&hubTok();
  if(ready&&!SRV.iosAt&&!SRV.iosErr)setTimeout(()=>iosLoad().then(()=>{if(route().page==='ajustes'&&SETV.sec==='integracoes')render()}),0);
  const s=st.stats||{};
  return `<div class="card integ s12 ios-set"><div class="chead"><h3>${ic('bell','sm')}Lembretes do iPhone</h3><span class="tag ${tone}">${esc(label)}</span></div>
   <p class="muted small">Liga o app <b>Lembretes</b> da Apple às <b>Tarefas</b> do Início: título, observações, data, horário, conclusão, prioridade, lista de origem e um identificador permanente. Funciona com o app <b>Atalhos</b> do iPhone chamando o servidor do Criô HUB — sem senha do Apple ID e sem aplicativos não oficiais. Não é instantâneo: veja as limitações abaixo.</p>
   ${!ready?`<div class="note" style="margin-top:10px">${ic('info','sm')}<span>${!srvUrl()?'Configure primeiro o <b>Servidor do Criô HUB</b> acima.':'Conecte o GitHub neste aparelho (Financeiro › Configurações › Dados).'}</span></div>`:`
   <div class="kv"><span>Última sincronização</span><b>${when(st.at)}</b></div>
   <div class="kv"><span>Listas sincronizadas</span><b>${esc((c.lists||[]).join(', ')||'Criô HUB')}</b></div>
   ${st.at?`<div class="kv"><span>No último envio</span><b>${s.received||0} recebido(s) · ${s.newFromPhone||0} novo(s) do iPhone · ${(s.newToPhone||0)+(s.toPhone||0)} para o iPhone${s.conflicts?' · '+s.conflicts+' conflito(s)':''}</b></div>`:''}
   ${SRV.iosErr?`<div class="note y" style="margin-top:8px">${ic('alert','sm')}<span>${esc(SRV.iosErr)}</span></div>`:''}
   <div class="form-grid" style="margin-top:12px">
    <label class="row small" style="font-weight:650"><span class="switch"><input type="checkbox" data-c="iosOn" ${c.enabled?'checked':''}><span></span></span>Sincronização ligada</label>
    <label class="row small" style="font-weight:650"><span class="switch"><input type="checkbox" data-c="iosExport" ${c.exportHub!==false?'checked':''}><span></span></span>Enviar ao iPhone as tarefas criadas no HUB</label>
    <label class="f">Listas do app Lembretes a sincronizar <span class="hint">separe por vírgula</span><input class="in" value="${esc((c.lists||[]).join(', '))}" data-c="iosLists" placeholder="Criô HUB"></label>
    <label class="f">Lista onde o HUB cria os lembretes<input class="in" value="${esc(c.defaultList||'Criô HUB')}" data-c="iosDef" placeholder="Criô HUB"></label></div>
   <div class="row wrap" style="gap:8px;margin-top:12px">
    <button class="btn pri" data-a="iosKey">${ic('lock','sm')}${st.keySet?'Gerar nova chave do atalho':'Gerar chave do atalho'}</button>
    <a class="btn" href="shortcuts://run-shortcut?name=${encodeURIComponent(IOS_SC_NAME)}">${ic('play','sm')}Sincronizar agora (no iPhone)</a>
    <button class="btn ghost" data-a="iosRefresh">${ic('refresh','sm')}Atualizar estado</button>
    ${st.keySet?`<button class="btn ghost danger" data-a="iosOff">${ic('x','sm')}Desconectar</button>`:''}</div>
   ${(st.log||[]).length?`<details style="margin-top:12px"><summary class="small muted">Registro do servidor</summary><div class="scroll"><table class="t"><tbody>${st.log.slice(0,10).map(l=>`<tr><td class="nowrap muted small">${when(l.at)}</td><td><span class="tag ${l.type==='erro'?'r':l.type==='aviso'?'y':'g'}">${esc(l.type)}</span></td><td class="small">${esc(l.msg)}</td></tr>`).join('')}</tbody></table></div></details>`:''}`}
   <details class="ios-howto" style="margin-top:12px"><summary><b>Passo a passo no iPhone</b></summary>${iosHowto()}</details>
   <details style="margin-top:8px"><summary class="small"><b>Limitações do iOS</b></summary><ul class="small ink2" style="margin:8px 0 0 18px;line-height:1.6">
    <li>A Apple não oferece um jeito de um site falar direto com o app Lembretes. Quem lê e grava os lembretes é o <b>atalho</b>, no próprio iPhone.</li>
    <li>O iOS não dispara automações quando um lembrete muda. A sincronização acontece quando o atalho roda: ao <b>fechar o app Lembretes</b>, nos <b>horários</b> que você definir e quando você tocar em “Sincronizar agora”.</li>
    <li>Alterações feitas no HUB (computador ou notebook) chegam ao iPhone na próxima execução do atalho. As feitas no iPhone aparecem no HUB logo depois dela (em até ~15 s com o HUB aberto).</li>
    <li>Nada é apagado: excluir um lembrete não exclui a tarefa, e excluir uma tarefa não exclui o lembrete. Lembretes de outras listas não são lidos.</li>
    <li>Se o mesmo campo for alterado nos dois lugares entre duas execuções, fica a versão do iPhone (fica registrado).</li></ul></details></div>`}
function iosHowto(){const L=esc((iosCfg().lists||['Criô HUB'])[0]||'Criô HUB');return `<ol class="small ink2 ios-steps">
  <li><b>No app Lembretes</b>, crie a lista <b>${L}</b> (se ainda não existir). Os lembretes que você já tem não são alterados nem apagados.</li>
  <li><b>Aqui no HUB</b>, toque em <b>Gerar chave do atalho</b> e copie a chave. Ela só dá acesso aos lembretes e aparece uma única vez.</li>
  <li><b>No app Atalhos</b>, crie um atalho chamado exatamente <b>${esc(IOS_SC_NAME)}</b> com estas ações, nesta ordem:
   <ol>
    <li><b>Texto</b> — cole a chave. Toque no resultado e renomeie para <i>Chave</i>.</li>
    <li><b>Encontrar Lembretes</b> (Find Reminders) — filtro <i>Lista</i> <i>é</i> <b>${L}</b> (para mais listas, adicione filtros e escolha “Qualquer”). Sem filtro de conclusão. Renomeie para <i>Lembretes</i>.</li>
    <li><b>Repetir com Cada</b> item em <i>Lembretes</i>, contendo:
     <ol><li><b>Formatar Data</b> — <i>Data de Vencimento</i> do Item Repetido, formato <b>ISO 8601</b>, com horário.</li>
      <li><b>Dicionário</b> com as chaves (todas como Texto): <code>t</code> = Título, <code>n</code> = Notas, <code>d</code> = Data Formatada, <code>c</code> = Está Concluído, <code>p</code> = Prioridade, <code>l</code> = Lista, <code>u</code> = URL — sempre do Item Repetido.</li>
      <li><b>Adicionar à Variável</b> — variável <i>Itens</i>.</li></ol></li>
    <li><b>Combinar Texto</b> — <i>Itens</i>, separador <b>Nova Linha</b>.</li>
    <li><b>Obter Conteúdo do URL</b> — URL <code>${esc(srvUrl()||'https://SEU-SERVIDOR')}/reminders/sync</code>; Método <b>POST</b>; Cabeçalho <code>Authorization</code> = <code>Bearer </code> + <i>Chave</i>; Corpo da Solicitação <b>Arquivo</b> = <i>Texto Combinado</i>. Renomeie o resultado para <i>Resposta</i>.</li>
    <li><b>Obter Valor do Dicionário</b> <code>assign</code> de <i>Resposta</i> → <b>Repetir com Cada</b>: <b>Obter Item da Lista</b> (Item no Índice = valor <code>i</code> do Item Repetido, da lista <i>Lembretes</i>) → <b>Editar Lembrete</b>: definir <i>URL</i> = valor <code>u</code>.</li>
    <li><b>Obter Valor do Dicionário</b> <code>update</code> → <b>Repetir com Cada</b>: <b>Obter Item da Lista</b> (índice <code>i</code>, lista <i>Lembretes</i>) → <b>Editar Lembrete</b> uma vez para cada campo: <i>Título</i> = <code>t</code>, <i>Notas</i> = <code>n</code>, <i>Data de Vencimento</i> = <code>d</code>, <i>Prioridade</i> = <code>p</code>, <i>Está Concluído</i> = <code>c</code>.</li>
    <li><b>Obter Valor do Dicionário</b> <code>create</code> → <b>Repetir com Cada</b>: <b>Adicionar Novo Lembrete</b> na lista <b>${esc(iosCfg().defaultList||'Criô HUB')}</b> com <i>Título</i> = <code>t</code>, <i>Notas</i> = <code>n</code>, <i>URL</i> = <code>u</code>, <i>Data</i> = <code>d</code> e <i>Prioridade</i> = <code>p</code>.</li>
    <li>(Opcional) <b>Mostrar Notificação</b> com o valor <code>stats</code> da <i>Resposta</i>.</li>
   </ol></li>
  <li><b>Rode o atalho uma vez</b> e permita o acesso a Lembretes e à internet quando o iOS pedir. Depois toque em <b>Atualizar estado</b> aqui: deve aparecer a data da sincronização.</li>
  <li><b>Automações</b> (Atalhos › Automação › Nova Automação Pessoal), todas com <b>Executar Imediatamente</b>:
   <ul><li><b>App</b> → Lembretes → <i>For Fechado</i> → rodar ${esc(IOS_SC_NAME)} (sincroniza logo depois que você mexer nos lembretes);</li>
    <li><b>Hora do Dia</b> → por exemplo 8h, 12h e 18h (uma automação para cada horário).</li></ul></li>
  <li>Para trocar de iPhone ou se a chave vazar: gere uma nova chave (a anterior para de funcionar na hora) e cole no atalho.</li></ol>`}
CH.iosOn=el=>{iosCfg().enabled=el.checked;save('settings');toast(el.checked?'Sincronização com o iPhone ligada':'Sincronização com o iPhone desligada — o atalho passa a ser recusado')};
CH.iosExport=el=>{iosCfg().exportHub=el.checked;save('settings')};
CH.iosLists=el=>{const l=el.value.split(',').map(s=>s.trim()).filter(Boolean);iosCfg().lists=l.length?[...new Set(l)]:['Criô HUB'];save('settings');render()};
CH.iosDef=el=>{iosCfg().defaultList=el.value.trim()||'Criô HUB';save('settings');render()};
ACT.iosRefresh=async()=>{await iosLoad();if(GS.on)await gsCycle();render();toast(SRV.iosErr?'Não foi possível consultar o servidor':'Estado atualizado',SRV.iosErr?'err':'')};
ACT.iosKey=async()=>{if(SRV.ios&&SRV.ios.keySet&&!await confirmDlg('Gerar uma nova chave?','A chave atual deixa de funcionar na hora. Você vai precisar colar a nova no atalho do iPhone.',{ok:'Gerar nova chave',danger:false}))return;
  try{const r=await srvFetch('/reminders/key',{method:'POST'});const j=await r.json();if(!r.ok||!j.key)throw new Error(j.error||'Servidor respondeu '+r.status);
    if(!iosCfg().enabled){iosCfg().enabled=true;save('settings')}
    const m=modal({title:'Chave do atalho',sub:'Copie e cole na ação “Texto” do atalho. Ela aparece só agora e só dá acesso aos lembretes.',body:`<div class="row" style="gap:8px"><input class="in" readonly value="${esc(j.key)}" id="ios-key" style="font-family:ui-monospace,monospace"><button class="btn pri" data-cp>${ic('copy','sm')}Copiar</button></div><p class="muted xs" style="margin-top:10px">Não compartilhe esta chave. Se ela vazar, gere outra aqui — a anterior deixa de funcionar.</p>`,foot:`<div class="r"><button class="btn" data-x2>Concluir</button></div>`,onClose:()=>{iosLoad().then(()=>{if(route().page==='ajustes')render()})}});
    $('[data-cp]',m).onclick=()=>copyText(j.key,'Chave copiada');$('[data-x2]',m).onclick=()=>m.close()}
  catch(e){toast('Não foi possível gerar a chave: '+e.message,'err')}};
ACT.iosOff=async()=>{if(!await confirmDlg('Desconectar os Lembretes do iPhone?','A chave do atalho é revogada no servidor e o atalho para de funcionar. Nenhum lembrete e nenhuma tarefa são apagados.',{ok:'Desconectar',danger:true}))return;
  try{const r=await srvFetch('/reminders/disconnect',{method:'POST'});if(!r.ok)throw new Error('Servidor respondeu '+r.status);iosCfg().enabled=false;save('settings');await iosLoad();toast('Lembretes do iPhone desconectados')}catch(e){toast('Não foi possível desconectar: '+e.message,'err')}render()};
