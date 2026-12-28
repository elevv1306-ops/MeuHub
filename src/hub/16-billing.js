/* ================= Cobrança dos clientes (Clientes ↔ Financeiro) =================
   Clientes é onde se decide a parte comercial (mensalidade, vencimento, status); o Financeiro guarda e calcula.
   Toda gravação passa por ElevFinance.billing → mesmo Store/sincronização do Financeiro (banco ou Gist).
   Nada recebido é alterado; cobranças pendentes só mudam com escolha explícita. */
const curMk=()=>today().slice(0,7);
const mkAdd=(mk,n)=>addMonths(mk+'-01',n).slice(0,7);
const mkLabel=mk=>{const[y,m]=mk.split('-');const n=MES[+m-1];return n[0].toUpperCase()+n.slice(1)+' de '+y};
function mkOptions(sel,from,to){let o='';for(let m=from;m<=to;m=mkAdd(m,1))o+=`<option value="${m}" ${m===sel?'selected':''}>${mkLabel(m)}</option>`;return o}
const FB=()=>{const F=FIN();return F&&F.billing?F.billing:null};
const recEnded=(r,mk=curMk())=>!!(r&&r.endDate&&r.endDate.slice(0,7)<mk);

/** Vínculos automáticos (pelo nome) passam a ser gravados pelo id da receita, para não depender do nome. */
function persistFinLinks(){const F=FIN();if(!F||!S.clients)return;let ch=false;
  for(const c of S.clients){if(c.finRec)continue;const r=finRecFor(c);if(r){c.finRec=r.id;ch=true}}
  if(ch)save('clients')}

/** Resumo de cobrança do cliente: mensalidade atual, próximo vencimento, pagos e pendentes. */
function billingSummary(c){const F=FIN();const r=finRecFor(c);if(!F||!r)return null;const td=today();
  const all=F.items(mkAdd(curMk(),3)+'-28').filter(i=>i.source==='rec'&&i.refId===r.id);
  const paid=all.filter(i=>i.status==='paid'),pend=all.filter(i=>i.status!=='paid'&&i.date<=monthRange(td)[1]);
  const next=all.filter(i=>i.status!=='paid'&&i.date>=td).sort((a,b)=>a.date.localeCompare(b.date))[0]||null;
  return{r,all,paid,pend,late:pend.filter(i=>i.date<td),next,paidSum:paid.reduce((s,i)=>s+i.amountCents,0),pendSum:pend.reduce((s,i)=>s+i.amountCents,0)}}

function billingHTML(c){const F=FIN();
  if(!F)return `<div class="note" style="margin-bottom:14px">${ic('info','sm')}<span>Carregando os dados do Financeiro…</span></div>`;
  const recs=finIncomeRecs();const r=finRecFor(c);const sel=c.finRec||'';
  const linkSel=`<select class="in" style="flex:1;min-width:200px;height:36px" data-c="clFinRec" data-id="${c.id}"><option value="" ${sel===''?'selected':''}>Automático (pelo nome do cliente)</option><option value="none" ${sel==='none'?'selected':''}>Sem vínculo</option>${recs.map(x=>`<option value="${esc(x.id)}" ${sel===x.id?'selected':''}>${esc(x.description)} · ${fmtC(F.engine.valueAt(x,curMk()))} · dia ${x.dueDay}</option>`).join('')}</select>`;
  if(!r)return `<div class="fin-link"><div class="row between"><b class="small">${ic('wallet','sm')} Cobrança no Financeiro</b><span class="tag">Sem vínculo</span></div>
   <p class="muted xs">Este cliente ainda não tem mensalidade no Financeiro. Para clientes ativos, preencher valor e dia abaixo cria a mensalidade automaticamente. Se já existe uma receita, vincule-a primeiro.</p>
   <div class="row wrap">${linkSel}<button class="btn sm pri" data-a="billCreate" data-id="${c.id}">${ic('plus','sm')}Criar cobrança</button></div></div>`;
  const b=billingSummary(c);const ended=recEnded(r);const cur=curMk();const minM=mkAdd(F.billing.minStop(r.id),1);const fromDef=cur<minM?minM:cur;
  return `<div class="fin-link on"><div class="row between"><b class="small">${ic('wallet','sm')} Cobrança no Financeiro</b>${ended?`<span class="tag y">Encerrada em ${mkLabel(r.endDate.slice(0,7))}</span>`:'<span class="tag g">Ativa · vinculada</span>'}</div>
   <div class="fl-main"><div><span class="muted xs">Mensalidade atual</span><b class="num">${brl(feeOf(c))}</b></div><div><span class="muted xs">Próximo vencimento</span><b>${b&&b.next?fmtD(b.next.date):'—'}</b></div><div><span class="muted xs">Recebidas</span><b class="num">${b?b.paid.length:0} · ${fmtC(b?b.paidSum:0)}</b></div><div><span class="muted xs">Pendentes</span><b class="num" ${b&&b.late.length?'style="color:var(--danger)"':''}>${b?b.pend.length:0} · ${fmtC(b?b.pendSum:0)}</b></div></div>
   <div class="form-grid bill-edit"><label class="f">Mensalidade (R$)<input class="in" id="bill-amt-${c.id}" data-num inputmode="decimal" value="${esc(String(feeOf(c)??'').replace('.',','))}"></label>
    <label class="f">Dia de vencimento<input class="in" id="bill-day-${c.id}" type="number" min="1" max="31" value="${r.dueDay}"></label>
    <label class="f full">Vale a partir de <span class="hint">vigência</span><select class="in" id="bill-from-${c.id}">${mkOptions(fromDef,minM<mkAdd(cur,-12)?mkAdd(cur,-12):minM,mkAdd(cur,12))}</select></label></div>
   <div class="row wrap" style="gap:8px"><button class="btn sm pri" data-a="billApply" data-id="${c.id}">${ic('check','sm')}Revisar e aplicar</button>${ended?`<button class="btn sm" data-a="billResume" data-id="${c.id}">${ic('play','sm')}Retomar cobranças</button>`:`<button class="btn sm ghost" data-a="billStop" data-id="${c.id}">${ic('pause','sm')}Interromper cobranças</button>`}</div>
   <p class="muted xs">Recebimentos já registrados nunca mudam. Antes de gravar você vê quais cobranças pendentes seriam afetadas.</p>
   <details class="bill-link"><summary class="muted xs">Vínculo com a receita do Financeiro</summary><div class="row wrap" style="margin-top:8px">${linkSel}<a class="btn sm" href="#fin-fixas">${ic('ext','sm')}Contas fixas</a></div></details></div>`}

const chargeRows=list=>`<div class="bill-rows">${list.map(a=>`<div class="kv"><span>${mkLabel(a.mk)} · vence ${fmtD(a.date)}${a.overdue?' <b style="color:var(--danger)">· atrasada</b>':''}</span><b class="num">${fmtC(a.amountCents)}${a.newAmountCents!==a.amountCents||a.newDate!==a.date?` → ${a.newAmountCents?fmtC(a.newAmountCents):'removida'}${a.newDate!==a.date?' · '+fmtD(a.newDate):''}`:''}</b></div>`).join('')}</div>`;

ACT.billApply=el=>{const c=client(el.dataset.id),F=FIN(),r=finRecFor(c);if(!F||!r)return;
  const amt=numIn($('#bill-amt-'+c.id).value),day=Math.round(Number($('#bill-day-'+c.id).value)),from=$('#bill-from-'+c.id).value;
  if(amt==null||amt<=0){toast('Informe uma mensalidade válida.','err');return}if(!(day>=1&&day<=31)){toast('Dia de vencimento entre 1 e 31.','err');return}
  const oldAmt=F.engine.valueAt(r,from)/100,oldDay=F.engine.dueDayAt?F.engine.dueDayAt(r,from):r.dueDay;
  const ch={from,pending:'apply'};if(Math.round(amt*100)!==Math.round(oldAmt*100))ch.amountCents=Math.round(amt*100);if(day!==oldDay)ch.dueDay=day;
  if(ch.amountCents==null&&ch.dueDay==null){toast('Nada mudou em '+mkLabel(from)+'.','info');return}
  const pv=F.billing.preview(r.id,ch);
  const m=modal({title:'Revisar alteração de cobrança',sub:esc(c.name),cls:'mid',body:`<div class="kv"><span>Vigência</span><b>a partir de ${mkLabel(from)}</b></div>
   ${ch.amountCents!=null?`<div class="kv"><span>Mensalidade</span><b class="num">${brl(oldAmt)} → ${brl(amt)}</b></div>`:''}${ch.dueDay!=null?`<div class="kv"><span>Vencimento</span><b>dia ${oldDay} → dia ${day}</b></div>`:''}
   <div class="note g" style="margin:12px 0">${ic('lock','sm')}<span>${pv.paidKept?`${pv.paidKept} recebimento(s) já registrado(s) nesta vigência continuam exatamente como estão.`:'Nenhum recebimento registrado é alterado.'} Meses anteriores à vigência não mudam.${pv.futureFollow?' Os meses seguintes já seguem o novo valor.':''}</span></div>
   ${pv.affected.length?`<b class="small">Cobranças pendentes já emitidas dentro da vigência (${pv.affected.length})</b>${chargeRows(pv.affected)}
    <label class="row small" style="margin-top:10px;gap:8px"><input type="radio" name="pend" value="apply" checked>Atualizar estas cobranças pendentes</label>
    <label class="row small" style="gap:8px"><input type="radio" name="pend" value="keep">Manter estas cobranças como estão</label>`:'<p class="muted small">Nenhuma cobrança pendente já emitida é afetada.</p>'}`,
   foot:`<div class="r"><button class="btn ghost" data-x2>Cancelar</button><button class="btn pri" data-ok>Aplicar no Financeiro</button></div>`});
  $('[data-x2]',m).onclick=()=>m.close();
  $('[data-ok]',m).onclick=()=>{const v=vals(m);ch.pending=v.pend||'apply';const ok=F.billing.apply(r.id,ch,c.id);m.close();
    if(ok){if(ch.amountCents!=null)c.fee=amt;if(ch.dueDay!=null)c.payDay=day;save('clients');toast('Cobrança atualizada a partir de '+mkLabel(from))}else toast('Não foi possível gravar no Financeiro agora.','err');rerenderClientFin(c)}};

/** Cria a mensalidade no Financeiro a partir do cadastro do cliente. */
function billCreateModal(c,{onDone}={}){const F=FIN();if(!F||!F.billing){toast('O Financeiro ainda está carregando.','err');return}
  const d=F.billing.defaults();const td=today();
  const m=modal({title:'Criar cobrança no Financeiro',sub:esc(c.name),body:`<div class="form-grid"><label class="f">Mensalidade (R$)<input class="in" name="amt" data-num inputmode="decimal" value="${c.fee!=null?esc(String(c.fee).replace('.',',')):''}"></label>
   <label class="f">Dia de vencimento<input class="in" name="day" type="number" min="1" max="31" value="${c.payDay||''}"></label>
   <label class="f">Primeira cobrança<input class="in" name="start" type="date" value="${c.payDay?td.slice(0,8)+pad(Math.min(c.payDay,dim(+td.slice(0,4),+td.slice(5,7)))):td}"></label>
   <label class="f">Perfil<select class="in" name="profile"><option value="elev" selected>Criô</option><option value="pessoal">Pessoal</option></select></label></div>
   <p class="muted xs">Entra como receita recorrente (${esc(d.category)} · ${esc(d.method)}), ligada a este cliente pelo id. Aparece no Dashboard, Calendário, Lançamentos e Contas.</p>`,
   foot:`<div class="r"><button class="btn ghost" data-x2>Cancelar</button><button class="btn pri" data-ok>Criar cobrança</button></div>`});
  $('[data-x2]',m).onclick=()=>m.close();
  $('[data-ok]',m).onclick=()=>{const v=vals(m);const day=Math.round(Number(v.day));if(!(v.amt>0)){toast('Informe a mensalidade.','err');return}if(!(day>=1&&day<=31)){toast('Dia de vencimento entre 1 e 31.','err');return}if(!/^\d{4}-\d\d-\d\d$/.test(v.start)){toast('Informe a data da primeira cobrança.','err');return}
    if(finIncomeRecs().some(r=>r.clientId===c.id&&!recEnded(r))){toast('Este cliente já tem uma cobrança ativa no Financeiro.','err');return}
    const id=F.billing.create({clientId:c.id,name:c.name,amountCents:Math.round(v.amt*100),dueDay:day,startDate:v.start,profile:v.profile});
    m.close();if(!id){toast('Não foi possível gravar no Financeiro agora.','err');return}
    c.finRec=id;c.fee=v.amt;c.payDay=day;save('clients');toast('Cobrança criada no Financeiro');onDone?onDone():rerenderClientFin(c)}}
ACT.billCreate=el=>billCreateModal(client(el.dataset.id));

/** Interromper cobranças (inativar, pausar ou cliente sem cobrança). Devolve true se o usuário concluiu. */
function billStopModal(c,reason=''){return new Promise(res=>{const F=FIN(),r=finRecFor(c);if(!F||!r||recEnded(r)){res(false);return}let done=false;
  const cur=curMk(),minM=F.billing.minStop(r.id);const def=cur<minM?minM:cur;const endM=r.endDate?r.endDate.slice(0,7):mkAdd(cur,24);
  const m=modal({title:'Interromper cobranças?',sub:esc(c.name)+(reason?' · '+esc(reason):''),cls:'mid',body:`<p class="ink2">As cobranças já recebidas e as pendentes até a última cobrança continuam no Financeiro. Depois dela, nada novo é gerado.</p>
   <label class="f" style="margin-top:10px">Última cobrança<select class="in" name="last">${mkOptions(def,minM,endM<mkAdd(cur,12)?endM:mkAdd(cur,12))}</select></label><div id="bstop-pv"></div>`,
   foot:`<div class="r"><button class="btn ghost" data-skip>${reason?'Só mudar o status':'Cancelar'}</button><button class="btn pri" data-ok>Interromper cobranças</button></div>`,onClose:()=>{if(!done)res(false)}});
  const pv=()=>{const list=F.billing.stopPreview(r.id,$('[name=last]',m).value);$('#bstop-pv',m).innerHTML=list.length?`<div class="note y" style="margin-top:12px">${ic('alert','sm')}<span>${list.length} cobrança(s) pendente(s) depois da última cobrança deixariam de existir:</span></div>${chargeRows(list)}<label class="row small" style="gap:8px;margin-top:8px"><input type="checkbox" name="okdel">Autorizo remover estas cobranças pendentes</label>`:''};
  $('[name=last]',m).onchange=pv;pv();
  $('[data-skip]',m).onclick=()=>{done=true;m.close();res(false)};
  $('[data-ok]',m).onclick=()=>{const v=vals(m);if($('[name=okdel]',m)&&!v.okdel){toast('Marque a autorização ou escolha outro mês.','err');return}
    const ok=F.billing.stop(r.id,v.last);done=true;m.close();toast(ok?'Cobranças interrompidas após '+mkLabel(v.last):'Nada mudou no Financeiro',ok?'ok':'info');res(ok)}})}
ACT.billStop=async el=>{const c=client(el.dataset.id);await billStopModal(c);rerenderClientFin(c)};

function billResumeModal(c,reason=''){return new Promise(res=>{const F=FIN(),r=finRecFor(c);if(!F||!r||!r.endDate){res(false);return}let done=false;
  const cur=curMk(),endM=r.endDate.slice(0,7);const first=mkAdd(endM,1);const def=cur<first?first:cur;
  const m=modal({title:'Retomar cobranças?',sub:esc(c.name)+(reason?' · '+esc(reason):''),body:`<p class="ink2">A última cobrança foi em ${mkLabel(endM)}. Escolha quando volta a cobrar — os meses parados não geram cobrança.</p>
   <label class="f" style="margin-top:10px">Retomar a partir de<select class="in" name="from">${mkOptions(def,first,mkAdd(cur,12))}</select></label>`,
   foot:`<div class="r"><button class="btn ghost" data-skip>${reason?'Só mudar o status':'Cancelar'}</button><button class="btn pri" data-ok>Retomar cobranças</button></div>`,onClose:()=>{if(!done)res(false)}});
  $('[data-skip]',m).onclick=()=>{done=true;m.close();res(false)};
  $('[data-ok]',m).onclick=()=>{const v=vals(m);const ok=F.billing.resume(r.id,v.from);done=true;m.close();toast(ok?'Cobranças retomadas a partir de '+mkLabel(v.from):'Nada mudou no Financeiro',ok?'ok':'info');res(ok)}})}
ACT.billResume=async el=>{const c=client(el.dataset.id);await billResumeModal(c);rerenderClientFin(c)};

/** Mudança de status/cobrança do cliente → pergunta o que fazer com as cobranças. */
// A data inicial é o primeiro vencimento elegível, sem gerar atrasados.
function billingFloor(){return today()<'2027-01-01'?'2027-01-01':today()}
function billingDue(mk,day){const [y,m]=mk.split('-').map(Number);return mk+'-'+pad(Math.min(day,dim(y,m)))}
function firstBillingDate(day,from=billingFloor()){
  const mk=from.slice(0,7),due=billingDue(mk,day);
  return due<from?billingDue(mkAdd(mk,1),day):due
}
function needsBilling(c){
  return !!FB()&&c.status==='ativo'&&!c.free&&!c.finRec&&Math.round(c.fee*100)>0&&
    c.payDay>=1&&c.payDay<=31&&!finRecFor(c)
}
function ensureClientBilling(c,from){
  if(!needsBilling(c))return false;
  const id=FB().create({clientId:c.id,name:c.name,amountCents:Math.round(c.fee*100),
    dueDay:+c.payDay,startDate:firstBillingDate(+c.payDay,from||billingFloor()),profile:'elev'});
  if(!id)return false;
  c.finRec=id;save('clients');return true
}
function stopClientBilling(c){
  const r=finRecFor(c);if(!r)return !c.finRec||c.finRec==='none';
  const mk=curMk(),item=FIN().items(mk+'-31').find(i=>i.refId===r.id&&i.occ===mk);
  const last=item&&(item.status==='paid'||item.date<today())?mk:mkAdd(mk,-1);
  if(r.endDate&&r.endDate.slice(0,7)<=last)return true;
  return FB().stop(r.id,last)
}
function changeClientBilling(c,patch){
  if(!FB()){toast('Aguarde o Financeiro carregar e tente novamente.','err');render();return false}
  const previous={...c},wasActive=c.status==='ativo'&&!c.free;
  Object.assign(c,patch);
  const r=finRecFor(c);
  let ok=true;
  if(c.status!=='ativo'||c.free)ok=stopClientBilling(c);
  else if(!wasActive&&r&&r.endDate)ok=FB().resume(r.id,firstBillingDate(r.dueDay).slice(0,7));
  else if(needsBilling(c))ok=ensureClientBilling(c);
  if(!ok){Object.assign(c,previous);toast('Confira o vínculo no Financeiro antes de alterar.','err');render();return false}
  save('clients');render();return true
}
ACT.syncClientFees=()=>{
  if(!FB())return;
  const pending=S.clients.filter(needsBilling);
  for(const c of pending)ensureClientBilling(c);
  const mk=billingFloor().slice(0,7);
  const ids=new Set(S.clients.filter(c=>c.status==='ativo'&&!c.free).map(c=>finRecFor(c)?.id).filter(Boolean));
  const items=FIN().items(mk+'-31').filter(i=>i.source==='rec'&&ids.has(i.refId)&&i.occ===mk);
  render();toast(mkLabel(mk)+' • '+items.length+' mensalidades no Financeiro • '+fmtC(items.reduce((a,i)=>a+i.amountCents,0))+(S.clients.some(needsBilling)?' • Confira os vínculos pendentes.':''))
};

function rerenderClientFin(c){if(route().page==='cliente'&&$('#ctab')){render()}}

// Só conciliar a carteira depois de carregar as duas bases. Não reabrir
// cobranças encerradas, vínculos manuais ou receitas de identificação ambígua.
function autoLinkClientFees(){
  const f=FIN(),st=f?.status;
  if(!FB()||!st||['error','offline','saving'].includes(st.save))return false;
  if(SYNC.db){
    if(!SYNC.ready||st.mode!=='cloud'||!st.lastSyncAt)return false;
  }else if(gsCfg()){
    if(!GS.on||GS.busy||!GS.lastOk||GS.err||st.mode!=='gist'||!st.verified)return false;
  }else if(st.mode!=='local')return false;
  const candidates=S.clients.filter(needsBilling);
  if(!candidates.length)return true;
  const recs=finIncomeRecs();
  let count=0;
  for(const c of candidates){
    const n=normName(c.name);
    if(!n||!c.id||S.clients.some(x=>x!==c&&normName(x.name)===n))continue;
    if(recs.some(r=>r.clientId===c.id||normName(r.origin)===n||(!r.origin&&normName(r.description).startsWith(n+' '))))continue;
    if(ensureClientBilling(c))count++;
  }
  if(count){softRender();toast(count===1?'1 mensalidade vinculada ao Financeiro':count+' mensalidades vinculadas ao Financeiro')}
  return true
}
function startAutoLink(){
  let attempts=0;
  const check=()=>{
    if(!autoLinkClientFees()&&++attempts<90)setTimeout(check,1000)
  };
  check();
}
