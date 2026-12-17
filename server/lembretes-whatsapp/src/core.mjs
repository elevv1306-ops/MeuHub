// GERADO por build.mjs a partir de src/hub/17-lembretes-core.js — não edite aqui.
/* ================= Lembretes de pagamento — regras (sem tela, sem rede) =================
   Este bloco decide SE e O QUE seria enviado. É o mesmo código usado na prévia do HUB e, no futuro,
   pela rotina do servidor (o build gera server/lembretes-whatsapp/src/core.mjs a partir daqui).
   Datas e horas são sempre no fuso America/Sao_Paulo, no formato 'AAAA-MM-DD' e 'HH:MM'. */
const LB=(()=>{
  const DEFAULT_TEXT='Bom dia, [nome]! Tudo bem? Já deixo aqui o Pix da mensalidade da Criô, com vencimento em [vencimento]. Valor: [valor]. Chave Pix: [chave]. Qualquer dúvida, me chama por aqui!';
  const VARS=[['nome','Nome do responsável'],['valor','Valor'],['vencimento','Vencimento'],['chave','Chave Pix']];
  const p2=n=>String(n).padStart(2,'0');
  const lastDay=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();
  const fmtDate=iso=>iso?`${iso.slice(8,10)}/${iso.slice(5,7)}/${iso.slice(0,4)}`:'';
  const fmtBRL=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  const mkLabel=mk=>MESES[+mk.slice(5,7)-1]+' de '+mk.slice(0,4);

  /** Número no formato internacional só com dígitos (Brasil: 55 + DDD + número). */
  function normPhone(s){let d=String(s||'').replace(/\D/g,'');if(!d)return'';if(d.length===10||d.length===11)d='55'+d;return d}
  const phoneOk=d=>/^55\d{10,11}$/.test(d)||(/^[1-9]\d{10,14}$/.test(d)&&!d.startsWith('55'));
  function fmtPhone(d){if(!d)return'';const m=d.match(/^55(\d{2})(\d{4,5})(\d{4})$/);return m?`+55 (${m[1]}) ${m[2]}-${m[3]}`:'+'+d}

  function blank(){return{enabled:false,target:'private',name:'',phone:'',consent:null,group:{name:'',authorized:false},
    when:{mode:'due',day:10,time:'09:00'},text:null,template:{name:'',status:'draft',approvedText:'',lang:'pt_BR'},history:[]}}
  function cfg(raw){const b=blank(),r=raw||{};return{...b,...r,group:{...b.group,...(r.group||{})},when:{...b.when,...(r.when||{})},template:{...b.template,...(r.template||{})},history:Array.isArray(r.history)?r.history:[]}}
  const draftText=c=>c.text!=null&&String(c.text).trim()?c.text:DEFAULT_TEXT;
  const consentOk=c=>!!(c.consent&&c.consent.phone&&c.consent.phone===normPhone(c.phone));

  /** Dia do aviso de uma cobrança. Mudar o dia do aviso nunca muda o vencimento. */
  function sendDateFor(c,charge){if(c.when.mode!=='day')return{date:charge.dueDate,adjusted:false};
    const y=+charge.mk.slice(0,4),m=+charge.mk.slice(5,7),want=Math.min(31,Math.max(1,+c.when.day||1)),ld=lastDay(y,m),d=Math.min(want,ld);
    return{date:`${charge.mk}-${p2(d)}`,adjusted:want>ld,want}}
  const chargeKey=(clientId,recId,mk)=>`${clientId}|${recId}|${mk}`;

  /** Preenche [nome], [valor], [vencimento] e [chave]. O que não existe fica marcado, nunca inventado. */
  function fill(text,v){const missing=[];const map={nome:v.nome,valor:v.amountCents!=null?fmtBRL(v.amountCents):'',vencimento:v.dueDate?fmtDate(v.dueDate):'',chave:v.pix||''};
    const out=String(text).replace(/\[(nome|valor|vencimento|chave)\]/gi,(m0,k)=>{const val=map[k.toLowerCase()];if(val&&String(val).trim())return val;missing.push(k.toLowerCase());return `[${k.toLowerCase()} não cadastrado]`});
    return{text:out,missing:[...new Set(missing)]}}
  /** Texto no formato de modelo da Meta: variáveis viram {{1}}, {{2}}… na ordem em que aparecem. */
  function toTemplate(text){const order=[];const body=String(text).replace(/\[(nome|valor|vencimento|chave)\]/gi,(m0,k)=>{k=k.toLowerCase();let i=order.indexOf(k);if(i<0){order.push(k);i=order.length-1}return `{{${i+1}}}`});return{body,order}}

  /**
   * Decide o que a rotina faria num momento `at` ('AAAA-MM-DDTHH:MM', horário de Brasília).
   * charges: cobranças da mensalidade (perfil Criô) — {mk, dueDate, amountCents, status:'paid'|'pending', paidDate}.
   * sent: chaves de cobrança que já têm envio real registrado.
   * integration: {ready:boolean, label} — integração oficial configurada no servidor.
   */
  function decide({clientId,recId,clientName,cfg:c,charges,at,pix,sent,integration}){
    const date=at.slice(0,10),time=at.slice(11,16);const checks=[];const add=(ok,label,detail,kind='rule')=>checks.push({ok,label,detail,kind});
    const list=(charges||[]).map(ch=>({...ch,send:sendDateFor(c,ch)})).sort((a,b)=>a.send.date.localeCompare(b.send.date));
    let charge=list.find(x=>x.send.date===date)||null,relation='today';
    let nextCh=null;if(!charge){const next=list.find(x=>x.send.date>date),prev=[...list].reverse().find(x=>x.send.date<date);nextCh=next||null;
      // aviso que já passou e a cobrança segue em aberto: explica que não há envio retroativo
      if(prev&&prev.status!=='paid'){charge=prev;relation='past'}else{charge=next||prev||null;relation=next?'future':prev?'past':'none'}}
    const to=c.target==='group'?{type:'group',name:c.group.name||'Grupo'}:{type:'private',name:c.name,phone:normPhone(c.phone)};
    const tplApproved=c.template.status==='approved'&&!!String(c.template.approvedText||'').trim();
    const baseText=tplApproved?c.template.approvedText:draftText(c);
    const vals={nome:c.name||'',amountCents:charge?charge.amountCents:null,dueDate:charge?charge.dueDate:'',pix:pix||''};
    const filled=fill(baseText,vals);
    const key=charge&&recId?chargeKey(clientId,recId,charge.mk):null;

    add(!!c.enabled,'Lembrete ligado para este cliente',c.enabled?'':'O lembrete deste cliente está desligado.');
    if(!recId)add(false,'Mensalidade no Financeiro (perfil Criô)','Este cliente não tem mensalidade do perfil Criô vinculada.');
    else if(!charge)add(false,'Cobrança para este aviso','Não há cobrança da mensalidade perto desta data.');
    else{
      const label=`Aviso de ${mkLabel(charge.mk)}: ${fmtDate(charge.send.date)} às ${c.when.time}`+(charge.send.adjusted?` (dia ${charge.send.want} ajustado ao último dia do mês)`:'');
      if(relation==='today'){const timeOk=time>=c.when.time;add(timeOk,'Dia e horário do aviso',timeOk?label:`${label} — às ${time} ainda não é a hora.`)}
      else if(relation==='future')add(false,'Dia e horário do aviso',`Nesta data não há aviso. O próximo é ${label.replace(/^Aviso de [^:]+: /,'')} (${mkLabel(charge.mk)}).`);
      else add(false,'Sem envio retroativo',`O aviso de ${mkLabel(charge.mk)} era em ${fmtDate(charge.send.date)} às ${c.when.time}. Depois que o prazo passa, nada é enviado automaticamente.`+(nextCh?` O próximo aviso é em ${fmtDate(nextCh.send.date)} (${mkLabel(nextCh.mk)}).`:''));
      add(charge.status!=='paid','Mensalidade em aberto',charge.status==='paid'?`A cobrança de ${mkLabel(charge.mk)} já foi baixada${charge.paidDate?' em '+fmtDate(charge.paidDate):''} no Financeiro.`:`${fmtBRL(charge.amountCents)}, vence em ${fmtDate(charge.dueDate)}.`);
      add(!(sent&&key&&sent.has(key)),'Apenas um aviso por cobrança',sent&&key&&sent.has(key)?`Já existe um envio para a cobrança de ${mkLabel(charge.mk)}. Mesmo trocando número ou horário, não sai outro.`:'Nenhum envio anterior para esta cobrança.');
    }
    if(c.target==='group')add(false,'Destinatário compatível com envio automático',`“${c.group.name||'Grupo'}” é um grupo do aplicativo do WhatsApp, que a integração oficial da Meta não atende. Use “Copiar mensagem” e envie você mesmo no grupo.`);
    else{const ph=normPhone(c.phone);
      if(!c.name||!ph||!phoneOk(ph))add(false,'Destinatário completo',!c.name?'Falta o nome do responsável pelo pagamento.':'Número de WhatsApp ausente ou inválido.');
      else add(true,'Destinatário completo',`${c.name} · ${fmtPhone(ph)}`);
      add(consentOk(c),'Autorização do destinatário',consentOk(c)?`Autorização registrada em ${fmtDate(c.consent.at.slice(0,10))} para ${fmtPhone(c.consent.phone)}.`:c.consent&&c.consent.phone?`A autorização registrada é do número ${fmtPhone(c.consent.phone)}. O número mudou, então é preciso registrar de novo.`:'Ainda não há autorização registrada para este número.')}
    add(!filled.missing.length,'Dados da mensagem completos',filled.missing.length?'Falta: '+filled.missing.map(k=>({nome:'nome do responsável',valor:'valor',vencimento:'vencimento',chave:'chave Pix'})[k]).join(', ')+'.':'Nome, valor, vencimento e chave Pix preenchidos.');
    add(tplApproved,'Modelo aprovado pela Meta',tplApproved?`Modelo “${c.template.name||'sem nome'}” aprovado.`:'O texto ainda é rascunho. Mensagens automáticas só saem com um modelo aprovado pela Meta.','meta');
    add(!!(integration&&integration.ready),'Integração oficial do WhatsApp',integration&&integration.ready?integration.label:(integration&&integration.label)||'Ainda não configurada no servidor.','meta');
    const rulesOk=checks.filter(x=>x.kind==='rule').every(x=>x.ok);const allOk=checks.every(x=>x.ok);
    return{verdict:allOk?'send':'block',rulesOk,checks,charge,relation,to,text:filled.text,usesApproved:tplApproved,missing:filled.missing,chargeKey:key,date,time}}

  /** Próximos avisos (para mostrar a data e hora calculadas). */
  function upcoming(c,charges,nowAt,n=3){const d=nowAt.slice(0,10),t=nowAt.slice(11,16);
    return (charges||[]).filter(ch=>ch.status!=='paid').map(ch=>({...ch,send:sendDateFor(c,ch)})).filter(x=>x.send.date>d||(x.send.date===d&&c.when.time>=t)).sort((a,b)=>a.send.date.localeCompare(b.send.date)).slice(0,n)}

  return{DEFAULT_TEXT,VARS,blank,cfg,draftText,consentOk,normPhone,phoneOk,fmtPhone,fmtDate,fmtBRL,mkLabel,sendDateFor,chargeKey,fill,toTemplate,decide,upcoming}
})();

export default LB;
