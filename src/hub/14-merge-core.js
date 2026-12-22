/* ================= Mescla de dados entre aparelhos (regras puras, sem tela e sem rede) =================
   Mescla em 3 vias: "base" é a última versão que este aparelho confirmou na nuvem; "local" é o que está aqui;
   "remote" é o que está na nuvem agora. O que só mudou de um lado vale; o que mudou nos dois lados é mesclado
   campo a campo; um conflito real no mesmo campo fica com a alteração mais recente da área (carimbo por área).
   Listas de registros com "id" são mescladas registro a registro: nada é duplicado, um registro apagado num
   aparelho só some se não tiver sido editado no outro. Usado pelo HUB e pela rotina do servidor (lembretes). */
const MG=(()=>{
const isObj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const J=v=>JSON.stringify(v);
const eq=(a,b)=>a===b||J(a)===J(b);
const idArr=(...arrs)=>{let any=false;for(const a of arrs){if(a==null)continue;if(!Array.isArray(a))return false;for(const x of a){if(!isObj(x)||x.id==null||x.id==='')return false;any=true}}return any};
/** Chave "natural" para reconhecer o mesmo registro criado em dois aparelhos com ids diferentes (só na 1ª mescla). */
function natKey(x){const n=x.name??x.title??'';if(typeof n!=='string'||!n.trim())return '';return n.trim().toLowerCase().replace(/\s+/g,' ')+'|'+(x.date||x.start||x.due||'')}
const blank=v=>v==null||v===''||(Array.isArray(v)&&!v.length);
/** Mantém o registro da nuvem e completa só os campos que estavam vazios nele. */
function fillGaps(r,l){const o={...r};for(const k of Object.keys(l)){if(k==='id')continue;if(blank(o[k])&&!blank(l[k]))o[k]=l[k]}return o}
function m3(b,l,r,ctx,path){
  if(eq(l,r))return l;
  if(b===undefined){if(l===undefined)return r;if(r===undefined)return l}
  else{if(eq(l,b))return r;if(eq(r,b))return l;
    if(l===undefined){ctx.kept.push(path);return r}   // apagado aqui, editado na nuvem → mantém a edição
    if(r===undefined){ctx.kept.push(path);return l}}  // apagado na nuvem, editado aqui → mantém a edição
  if(idArr(b,l,r))return mArr(Array.isArray(b)?b:[],l||[],r||[],ctx,path);
  if(isObj(l)&&isObj(r)){const o={},bb=isObj(b)?b:undefined;
    for(const k of new Set([...Object.keys(r),...Object.keys(l)])){const v=m3(bb?bb[k]:undefined,l[k],r[k],ctx,path+'.'+k);if(v!==undefined)o[k]=v}return o}
  ctx.conflicts.push(path);return ctx.localNewer?l:r;
}
function mArr(b,l,r,ctx,path){
  const key=x=>String(x.id);
  const B=new Map(b.map(x=>[key(x),x])),R=new Map(r.map(x=>[key(x),x]));let L=new Map(l.map(x=>[key(x),x]));
  if(ctx.first){ // primeira mescla deste aparelho: o mesmo registro pode existir com ids diferentes
    const used=new Set();const L2=new Map();
    for(const [id,x] of L){if(R.has(id)){L2.set(id,x);continue}const nk=natKey(x);
      const m=nk&&r.find(y=>!L.has(key(y))&&!used.has(key(y))&&natKey(y)===nk);
      if(m){used.add(key(m));L2.set(key(m),fillGaps(m,x));ctx.dedup++}else L2.set(id,x)}
    L=L2}
  const bo=b.map(key),lo=[...L.keys()],ro=r.map(key);
  const localOrder=!eq(bo,lo)&&eq(bo,ro);
  const seq=[...new Set(localOrder?[...lo,...ro]:[...ro,...lo])];
  const out=[];for(const id of seq){const v=m3(B.get(id),L.get(id),R.get(id),ctx,path+'['+id+']');if(v!==undefined)out.push(v)}
  return out;
}
/** Mescla os mapas de dados {área: valor}. tsL/tsR = carimbo da última alteração de cada área em cada lado. */
function merge(base,local,remote,tsL={},tsR={},opt={}){
  const res={data:{},conflicts:[],kept:[],dedup:0};
  const keys=new Set([...Object.keys(remote||{}),...Object.keys(local||{})]);
  for(const k of keys){const ctx={first:!base,localNewer:(tsL[k]||0)>=(tsR[k]||0),conflicts:res.conflicts,kept:res.kept,dedup:0};
    const v=m3(base?base[k]:undefined,local?local[k]:undefined,remote?remote[k]:undefined,ctx,k);res.dedup+=ctx.dedup;
    if(v!==undefined)res.data[k]=v}
  return res;
}
/** Resumo para a tela de primeira sincronização: o que é igual, o que só existe aqui e o que só existe na nuvem. */
function diffSummary(local,remote){const out=[];const keys=new Set([...Object.keys(local||{}),...Object.keys(remote||{})]);
  for(const k of keys){const a=local?.[k],b=remote?.[k];
    if(idArr(a,b)){const A=a||[],Bv=b||[];const ib=new Set(Bv.map(x=>String(x.id))),nb=new Set(Bv.map(natKey).filter(Boolean));
      let same=0,onlyL=0;for(const x of A){if(ib.has(String(x.id))||(natKey(x)&&nb.has(natKey(x))))same++;else onlyL++}
      out.push({k,local:A.length,remote:Bv.length,same,onlyLocal:onlyL,onlyRemote:Math.max(0,Bv.length-same)})}
    else if(!eq(a,b))out.push({k,local:a===undefined?0:1,remote:b===undefined?0:1,same:0,onlyLocal:0,onlyRemote:0,differs:true})}
  return out;
}
return {merge,diffSummary,eq,natKey};
})();
