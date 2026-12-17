/* ================= Clientes › ficha › Lembretes de pagamento =================
   ETAPA DE PRÉVIA: nada é enviado. Não existe chamada à API do WhatsApp neste arquivo, nada é marcado como
   enviado e não há agendamento. A configuração fica no cadastro do cliente (c.reminder); a mensalidade vem
   do Financeiro, só do perfil Criô, apenas para leitura. */
const LB_INTEGRATION={ready:false,label:'Ainda não configurada no servidor (etapa de prévia).'};
CTABS.splice(CTABS.findIndex(t=>t[0]==='notas'),0,['lembretes','Lembretes de pagamento','bell']);
const LBV={sim:{}};
const lbCfg=c=>{c.reminder=LB.cfg(c.reminder);return c.reminder};
const lbNowAt=()=>today()+'T'+hhmm(Date.now());
/** Mensalidade do cliente no Financeiro (somente o perfil Criô). */
function lbRec(c){const r=finRecFor(c);return r&&r.profile==='elev'?r:null}
function lbCharges(c){const F=FIN(),r=lbRec(c);if(!F||!r)return[];const td=today();const from=addMonths(td.slice(0,8)+'01',-12),to=monthRange(addMonths(td.slice(0,8)+'01',14))[1];
  return F.items(to).filter(i=>i.source==='rec'&&i.refId===r.id&&i.occ&&i.date>=from).map(i=>({mk:i.occ,dueDate:i.date,amountCents:i.amountCents,status:i.status==='paid'?'paid':'pending',paidDate:i.paidDate||null}))}
const lbSent=c=>new Set(lbCfg(c).history.filter(h=>h.kind==='real').map(h=>h.chargeKey));
const lbPix=()=>(S.settings.company&&S.settings.company.pix)||'';
function lbSave(c,msg){save('clients');if(msg)toast(msg)}
function lbRender(c){const el=$('#ctab');if(el&&CLV.tab==='lembretes'){const y=window.scrollY;el.innerHTML=CT.lembretes(c);window.scrollTo(0,y)}}
const lbTag=(ok,t)=>`<span class="tag ${ok?'g':'y'}">${t}</span>`;

CT.lembretes=c=>{const r=lbCfg(c);const F=FIN();const rec=lbRec(c);const charges=lbCharges(c);const now=lbNowAt();const next=LB.upcoming(r,charges,now,3);const id=c.id;
  const ph=LB.normPhone(r.phone);const cOk=LB.consentOk(r);
  const draft=LB.draftText(r);const ex=next[0]||charges.filter(x=>x.status!=='paid')[0]||charges[charges.length-1]||null;
  const prev=LB.fill(draft,{nome:r.name,amountCents:ex?ex.amountCents:null,dueDate:ex?ex.dueDate:'',pix:lbPix()});
  const tpl=LB.toTemplate(draft);const tApproved=r.template.status==='approved'&&r.template.approvedText;const drift=tApproved&&r.template.approvedText!==draft;
  const simAt=LBV.sim[id]||(next[0]?next[0].send.date+'T'+r.when.time:now);
  const finNote=!F?'Carregando o Financeiro…':!rec?(finRecFor(c)?'A mensalidade vinculada é do perfil Pessoal; lembretes usam só o perfil Criô.':'Este cliente não tem mensalidade do perfil Criô vinculada (veja Serviços › Cobrança no Financeiro).'):'';
  return `<div class="note" style="margin-bottom:var(--gap)">${ic('info','sm')}<span><b>Etapa de prévia.</b> Aqui você configura e simula. Nenhuma mensagem é enviada, nada é marcado como enviado e não há agendamento ligado.</span></div>
  <div class="grid lb">
  <div class="s7 col" style="gap:var(--gap)">
   <div class="card">${secHead('Lembrete de pagamento','bell',`<label class="row small" style="gap:8px;font-weight:700"><span class="switch"><input type="checkbox" data-c="lbOn" data-id="${id}" ${r.enabled?'checked':''}><span></span></span>${r.enabled?'Ligado':'Desligado'}</label>`)}
    <p class="muted small">Liga ou desliga só para este cliente. ${finNote?`<b style="color:var(--warn)">${esc(finNote)}</b>`:`Mensalidade: <b>${brl(F.engine.valueAt(rec,today().slice(0,7))/100)}</b>, vence todo dia <b>${rec.dueDay}</b> (Financeiro › perfil Criô).`}</p></div>

   <div class="card">${secHead('Destinatário','users')}
    <div class="seg" style="margin-bottom:12px"><button class="${r.target==='private'?'on':''}" data-a="lbTarget" data-id="${id}" data-v="private">${ic('phone','sm')}Privado</button><button class="${r.target==='group'?'on':''}" data-a="lbTarget" data-id="${id}" data-v="group">${ic('users','sm')}Grupo</button></div>
    ${r.target==='private'?`<div class="form-grid"><label class="f">Responsável pelo pagamento<input class="in" data-c="lbF" data-id="${id}" data-k="name" value="${esc(r.name)}" placeholder="Nome"></label>
      <label class="f">WhatsApp<input class="in" type="tel" data-c="lbF" data-id="${id}" data-k="phone" value="${esc(r.phone)}" placeholder="(62) 99999-0000"></label></div>
     ${r.phone&&!LB.phoneOk(ph)?`<p class="xs" style="color:var(--danger)">Número inválido. Use DDD + número.</p>`:''}
     <div class="lb-consent ${cOk?'ok':''}">${cOk?`${ic('check','sm')}<span>Autorização registrada em ${LB.fmtDate(r.consent.at.slice(0,10))} para <b>${esc(LB.fmtPhone(r.consent.phone))}</b>${r.consent.how?' · '+esc(r.consent.how):''}. <button class="link xs" data-a="lbConsentOff" data-id="${id}">Remover</button></span>`
      :`<div class="grow"><b class="small">Autorização do destinatário</b>${r.consent&&r.consent.phone?`<p class="xs" style="color:var(--warn)">A autorização anterior era do número ${esc(LB.fmtPhone(r.consent.phone))} e não vale para o número atual.</p>`:''}
       <div class="row wrap" style="gap:8px;margin-top:6px"><input class="in" id="lb-how-${id}" placeholder="Como autorizou (ex.: confirmou por mensagem em 12/12)" style="flex:1;min-width:200px"><button class="btn sm" data-a="lbConsent" data-id="${id}" ${LB.phoneOk(ph)?'':'disabled'}>${ic('check','sm')}Registrar autorização deste número</button></div></div>`}</div>`
    :`<div class="form-grid"><label class="f full">Nome do grupo (só para referência)<input class="in" data-c="lbGroup" data-id="${id}" data-k="name" value="${esc(r.group.name)}" placeholder="Ex.: Central Parafusos × Criô"></label></div>
     <div class="note y">${ic('alert','sm')}<span><b>Envio automático indisponível.</b> Grupos criados no aplicativo do WhatsApp não são compatíveis com a integração oficial da Meta. Para este cliente, use <b>Copiar mensagem</b> e envie você mesmo no grupo certo. O HUB não abre nem envia nada no grupo.</span></div>
     <label class="row small" style="gap:8px;margin-top:10px"><input type="checkbox" data-c="lbGroupAuth" data-id="${id}" ${r.group.authorized?'checked':''}>Confirmo que todos neste grupo podem ver valor, vencimento e chave Pix deste cliente</label>
     <button class="btn sm" style="margin-top:10px" data-a="lbCopy" data-id="${id}" ${r.group.authorized?'':'disabled'}>${ic('copy','sm')}Copiar mensagem</button>`}</div>

   <div class="card">${secHead('Quando o aviso sai','clock')}
    <div class="seg" style="margin-bottom:12px"><button class="${r.when.mode==='due'?'on':''}" data-a="lbMode" data-id="${id}" data-v="due">No dia do vencimento</button><button class="${r.when.mode==='day'?'on':''}" data-a="lbMode" data-id="${id}" data-v="day">Outro dia do mês</button></div>
    <div class="form-grid">${r.when.mode==='day'?`<label class="f">Dia do aviso<input class="in" type="number" min="1" max="31" data-c="lbWhen" data-id="${id}" data-k="day" value="${r.when.day}"></label>`:''}<label class="f">Horário (Brasília)<input class="in" type="time" data-c="lbWhen" data-id="${id}" data-k="time" value="${esc(r.when.time)}"></label></div>
    <p class="muted xs">Mudar o dia do aviso não muda o vencimento no Financeiro. Em meses sem o dia escolhido, o aviso sai no último dia do mês.</p>
    <b class="small" style="display:block;margin-top:10px">Próximos avisos calculados</b>
    ${next.length?next.map(x=>`<div class="kv"><span>${LB.mkLabel(x.mk)} · vence ${LB.fmtDate(x.dueDate)}</span><b>${LB.fmtDate(x.send.date)} às ${esc(r.when.time)}${x.send.adjusted?` <span class="tag y">dia ${x.send.want} → último dia</span>`:''}</b></div>`).join(''):'<p class="muted small">Nenhuma cobrança em aberto à frente.</p>'}</div>

   <div class="card">${secHead('Mensagem','note',`<button class="btn xs ghost" data-a="lbReset" data-id="${id}" ${r.text==null?'disabled':''}>${ic('refresh','sm')}Restaurar padrão</button>`)}
    <div class="row wrap" style="gap:6px;margin-bottom:8px">${LB.VARS.map(([k,l])=>`<button class="btn xs" data-a="lbVar" data-id="${id}" data-v="${k}">+ ${l}</button>`).join('')}</div>
    <textarea class="in" id="lb-text-${id}" rows="5" data-c="lbText" data-id="${id}">${esc(draft)}</textarea>
    <label class="f" style="margin-top:10px">Chave Pix da Criô <span class="hint">vale para todos os clientes</span><input class="in" data-c="lbPix" value="${esc(lbPix())}" placeholder="CNPJ, e-mail, telefone ou chave aleatória"></label>
    <b class="small" style="display:block;margin-top:12px">Prévia com os dados atuais</b>
    <div class="lb-bubble" id="lb-prev-${id}">${esc(prev.text)}</div>
    ${prev.missing.length?`<p class="xs" style="color:var(--warn)">Sem ${prev.missing.map(k=>({nome:'nome do responsável',valor:'valor',vencimento:'vencimento',chave:'chave Pix'})[k]).join(', ')} — nada é inventado; o envio fica bloqueado até completar.</p>`:''}
    <div class="divider" style="margin:14px 0"></div>
    <div class="row between"><b class="small">Modelo na Meta</b>${tApproved?lbTag(true,'Aprovado'):r.template.status==='submitted'?lbTag(false,'Em análise'):r.template.status==='rejected'?'<span class="tag r">Rejeitado</span>':lbTag(false,'Rascunho')}</div>
    <p class="muted xs">O texto acima é um <b>rascunho</b>. Para envio automático, a Meta precisa aprovar um modelo. Só o texto aprovado é usado; os valores das variáveis são preenchidos a cada envio.</p>
    <div class="form-grid"><label class="f">Nome do modelo<input class="in" data-c="lbTpl" data-id="${id}" data-k="name" value="${esc(r.template.name)}" placeholder="ex.: lembrete_mensalidade_crio"></label>
     <label class="f">Situação<select class="in" data-c="lbTpl" data-id="${id}" data-k="status">${[['draft','Rascunho'],['submitted','Enviado para análise'],['approved','Aprovado'],['rejected','Rejeitado']].map(([v,l])=>`<option value="${v}" ${r.template.status===v?'selected':''}>${l}</option>`).join('')}</select></label></div>
    <b class="xs muted" style="display:block;margin-top:8px">Texto para cadastrar na Meta (categoria Utilidade)</b><div class="lb-code">${esc(tpl.body)}</div>
    <p class="muted xs">Variáveis: ${tpl.order.map((k,i)=>`{{${i+1}}} = ${({nome:'nome',valor:'valor',vencimento:'vencimento',chave:'chave Pix'})[k]}`).join(' · ')||'nenhuma'}</p>
    ${tApproved?`<b class="xs muted" style="display:block;margin-top:8px">Texto aprovado em uso</b><div class="lb-code">${esc(r.template.approvedText)}</div>${drift?`<p class="xs" style="color:var(--warn)">O rascunho está diferente do modelo aprovado. O envio automático continua usando o aprovado até um novo ser aprovado.</p>`:''}`:''}
    ${r.template.status==='approved'&&!tApproved?`<button class="btn sm" style="margin-top:8px" data-a="lbApprove" data-id="${id}">Usar o rascunho atual como texto aprovado</button><p class="muted xs">Só faça isso se este texto for exatamente o que a Meta aprovou.</p>`:''}</div>
  </div>

  <div class="s5 col" style="gap:var(--gap)">
   <div class="card">${secHead('Simular lembrete','play')}
    <p class="muted xs">Escolha um momento e veja o que a rotina faria. A simulação não envia, não marca como enviado e fica no histórico como simulação.</p>
    <div class="row wrap" style="gap:8px;margin-top:8px"><input class="in" type="datetime-local" id="lb-sim-${id}" value="${esc(simAt)}" style="flex:1;min-width:190px"><button class="btn pri sm" data-a="lbSim" data-id="${id}">${ic('play','sm')}Simular lembrete</button></div>
    <div id="lb-res-${id}">${LBV.last&&LBV.last.id===id?lbResultHTML(LBV.last):''}</div></div>
   <div class="card">${secHead('Histórico','history')}${r.history.length?r.history.slice(0,30).map(h=>`<div class="lb-h"><span class="tag ${h.kind==='real'?'g':h.kind==='fail'?'r':''}">${h.kind==='real'?'Envio real':h.kind==='fail'?'Falha':'Simulação'}</span><span class="grow"><b class="small">${esc(h.title)}</b><span class="muted xs" style="display:block">${esc(h.detail)}</span></span><span class="muted xs">${LB.fmtDate(h.at.slice(0,10))}</span></div>`).join('')+`<button class="btn xs ghost" style="margin-top:8px" data-a="lbHistClear" data-id="${id}">Limpar simulações</button>`:'<p class="muted small">Nenhum registro ainda.</p>'}</div>
  </div></div>`};

function lbResultHTML(R){const d=R.d,dup=R.dup;
  return `<div class="lb-res ${d.verdict==='send'?'ok':''}"><div class="row between"><b>${d.verdict==='send'?'Enviaria agora':'Bloquearia'}</b><span class="muted xs">${LB.fmtDate(d.date)} às ${d.time}</span></div>
   ${d.rulesOk&&d.verdict!=='send'?'<p class="xs" style="margin-top:4px">As regras do lembrete estão ok; falta só o que depende da Meta.</p>':''}
   <div class="kv"><span>Para</span><b>${d.to.type==='group'?'Grupo · '+esc(d.to.name)+' (só cópia manual)':esc(d.to.name||'—')+(d.to.phone?' · '+esc(LB.fmtPhone(d.to.phone)):'')}</b></div>
   ${d.charge?`<div class="kv"><span>Cobrança</span><b>${LB.mkLabel(d.charge.mk)} · ${LB.fmtBRL(d.charge.amountCents)} · vence ${LB.fmtDate(d.charge.dueDate)}</b></div>`:''}
   <b class="xs muted" style="display:block;margin-top:8px">Texto que chegaria${d.usesApproved?' (modelo aprovado)':' (rascunho — ainda não aprovado)'}</b><div class="lb-bubble">${esc(d.text)}</div>
   <div class="lb-checks">${d.checks.map(x=>`<div class="lb-ck ${x.ok?'ok':'no'}">${ic(x.ok?'check':'x','sm')}<span><b>${esc(x.label)}</b>${x.kind==='meta'?' <span class="tag">Meta</span>':''}${x.detail?`<span class="muted xs" style="display:block">${esc(x.detail)}</span>`:''}</span></div>`).join('')}</div>
   ${dup?`<div class="lb-ck no" style="margin-top:8px">${ic('refresh','sm')}<span><b>Se a rotina rodar de novo para a mesma cobrança</b><span class="muted xs" style="display:block">${esc(dup)}</span></span></div>`:''}</div>`}

/* ---------- Ações ---------- */
const lbC=el=>client(el.dataset.id);
CH.lbOn=el=>{const c=lbC(el);lbCfg(c).enabled=el.checked;lbSave(c,el.checked?'Lembrete ligado (prévia: nada é enviado)':'Lembrete desligado');lbRender(c)};
ACT.lbTarget=el=>{const c=lbC(el);lbCfg(c).target=el.dataset.v;lbSave(c);lbRender(c)};
CH.lbF=el=>{const c=lbC(el);const r=lbCfg(c);const k=el.dataset.k;const v=el.value.trim();
  if(k==='phone'){const before=LB.normPhone(r.phone);r.phone=v;if(r.consent&&LB.normPhone(v)!==before&&r.consent.phone!==LB.normPhone(v))toast('Número alterado: a autorização anterior não vale para o novo número.','info')}else r[k]=v;lbSave(c);lbRender(c)};
ACT.lbConsent=el=>{const c=lbC(el);const r=lbCfg(c);const ph=LB.normPhone(r.phone);if(!LB.phoneOk(ph))return;const how=($('#lb-how-'+c.id)||{}).value||'';
  r.consent={phone:ph,at:new Date().toISOString(),how:how.trim()};lbSave(c,'Autorização registrada para '+LB.fmtPhone(ph));lbRender(c)};
ACT.lbConsentOff=el=>{const c=lbC(el);lbCfg(c).consent=null;lbSave(c,'Autorização removida');lbRender(c)};
CH.lbGroup=el=>{const c=lbC(el);lbCfg(c).group.name=el.value.trim();lbSave(c);lbRender(c)};
CH.lbGroupAuth=el=>{const c=lbC(el);lbCfg(c).group.authorized=el.checked;lbSave(c);lbRender(c)};
ACT.lbCopy=el=>{const c=lbC(el);const r=lbCfg(c);if(!r.group.authorized){toast('Confirme antes que o grupo pode ver os dados de cobrança.','err');return}
  const ch=LB.upcoming(r,lbCharges(c),lbNowAt(),1)[0];const f=LB.fill(LB.draftText(r),{nome:r.name,amountCents:ch?ch.amountCents:null,dueDate:ch?ch.dueDate:'',pix:lbPix()});
  if(f.missing.length){toast('Complete os dados da mensagem antes de copiar.','err');return}copyText(f.text,'Mensagem copiada. Cole no grupo certo.')};
ACT.lbMode=el=>{const c=lbC(el);const r=lbCfg(c);r.when.mode=el.dataset.v;if(r.when.mode==='day'&&!r.when.day){const rec=lbRec(c);r.when.day=rec?rec.dueDay:10}lbSave(c);lbRender(c)};
CH.lbWhen=el=>{const c=lbC(el);const r=lbCfg(c);if(el.dataset.k==='day'){const d=Math.round(+el.value);if(!(d>=1&&d<=31)){toast('Dia entre 1 e 31.','err');el.value=r.when.day;return}r.when.day=d}else{if(!/^\d\d:\d\d$/.test(el.value)){toast('Horário inválido.','err');return}r.when.time=el.value}lbSave(c);lbRender(c)};
CH.lbText=el=>{const c=lbC(el);const r=lbCfg(c);const v=el.value;r.text=v.trim()===LB.DEFAULT_TEXT||!v.trim()?null:v;lbSave(c);lbRender(c)};
ACT.lbReset=el=>{const c=lbC(el);lbCfg(c).text=null;lbSave(c,'Mensagem padrão restaurada');lbRender(c)};
ACT.lbVar=el=>{const ta=$('#lb-text-'+el.dataset.id);if(!ta)return;const t=`[${el.dataset.v}]`;const s=ta.selectionStart??ta.value.length,e=ta.selectionEnd??s;ta.value=ta.value.slice(0,s)+t+ta.value.slice(e);ta.focus();ta.selectionStart=ta.selectionEnd=s+t.length;ta.dispatchEvent(new Event('change',{bubbles:true}))};
CH.lbPix=el=>{S.settings.company=S.settings.company||{};S.settings.company.pix=el.value.trim();save('settings');toast('Chave Pix salva');const c=client(route().arg);if(c)lbRender(c)};
CH.lbTpl=el=>{const c=lbC(el);const r=lbCfg(c);r.template[el.dataset.k]=el.value.trim();if(el.dataset.k==='status'&&el.value!=='approved')r.template.approvedText='';lbSave(c);lbRender(c)};
ACT.lbApprove=async el=>{const c=lbC(el);const r=lbCfg(c);if(!await confirmDlg('Usar este texto como modelo aprovado?','Confirme que este é exatamente o texto aprovado pela Meta para o modelo “'+esc(r.template.name||'sem nome')+'”. Se não for, o envio real seria recusado.',{ok:'É o texto aprovado',danger:false}))return;
  r.template.approvedText=LB.draftText(r);lbSave(c,'Texto aprovado registrado');lbRender(c)};
ACT.lbHistClear=el=>{const c=lbC(el);const r=lbCfg(c);r.history=r.history.filter(h=>h.kind!=='sim');lbSave(c,'Simulações removidas do histórico');lbRender(c)};
/** Simulação: mostra para quem iria, o texto e por que enviaria ou bloquearia. Nunca envia. */
ACT.lbSim=el=>{const c=lbC(el);const r=lbCfg(c);const at=($('#lb-sim-'+c.id)||{}).value;if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(at||'')){toast('Escolha a data e a hora.','err');return}LBV.sim[c.id]=at.slice(0,16);
  const rec=lbRec(c);const base={clientId:c.id,recId:rec?rec.id:null,clientName:c.name,cfg:r,charges:lbCharges(c),at:at.slice(0,16),pix:lbPix(),integration:LB_INTEGRATION};
  const d=LB.decide({...base,sent:lbSent(c)});
  // tentativa duplicada: a mesma cobrança como se o primeiro envio já tivesse acontecido (só nesta conta, nada é gravado como enviado)
  let dup='';if(d.chargeKey&&d.rulesOk){const d2=LB.decide({...base,at:at.slice(0,11)+'23:59',sent:new Set([...lbSent(c),d.chargeKey])});const ck=d2.checks.find(x=>x.label==='Apenas um aviso por cobrança');dup=ck&&!ck.ok?'Bloquearia: '+ck.detail:''}
  LBV.last={id:c.id,d,dup};
  r.history.unshift({id:uid('lb'),kind:'sim',at:new Date().toISOString(),simAt:at.slice(0,16),chargeKey:d.chargeKey,title:`Simulação de ${LB.fmtDate(d.date)} às ${d.time}: ${d.verdict==='send'?'enviaria':'bloquearia'}`,detail:d.checks.filter(x=>!x.ok).map(x=>x.label).join(' · ')||'Todas as condições atendidas'});
  r.history=r.history.slice(0,60);lbSave(c);lbRender(c)};
