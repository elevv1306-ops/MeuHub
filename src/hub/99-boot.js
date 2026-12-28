/* ================= Inicialização ================= */
loadLocal();
/* Marca renomeada para Criô: só troca os nomes padrão antigos; nomes personalizados ficam como estão. */
function migrateBrand(){const st=S.settings;let ch=false;if(st.appName==='ELEV HUB'){st.appName='Criô HUB';ch=true}if(st.company&&st.company.trade==='ELEV'){st.company.trade='Criô';ch=true}
  // cores da marca Criô: só substitui a paleta padrão antiga (Esmeralda); paletas escolhidas por você ficam
  if(!st.brandCrio){st.brandCrio=1;ch=true;if(String(st.accent).toUpperCase()==='#34E89E'&&String(st.deep).toUpperCase()==='#0E4D33'){Object.assign(st,{accent:'#F1E9D5',deep:'#28466E',hl:'#C9D6EA',bg:'#04070D'})}}if(ch)save('settings');return ch}
migrateBrand();
for(const id of Object.keys(HOME_BLOCKS))if(!S.layout.home.some(b=>b.id===id)){const i=S.layout.home.findIndex(b=>b.id==='notes');S.layout.home.splice(i<0?S.layout.home.length:i+1,0,{id,span:id==='fin'?12:6,on:true})}
if(!S.timer||!Array.isArray(S.timer.segs))S.timer=defaults().timer;
if(!S.timer.pomo)S.timer.pomo=defaults().timer.pomo;
shell();applyTheme();render();refreshTimers();
setInterval(()=>{tick();pomoTick()},1000);
setInterval(checkReminders,30000);setTimeout(checkReminders,4000);
let lastDay=today();setInterval(()=>{if(today()!==lastDay){lastDay=today();softRender()}},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();checkReminders()}});
if(window.ElevFinance){window.ElevFinance.onChange(()=>{persistFinLinks();if(route().page!=='financeiro')softRender();renderBell()});window.ElevFinance.init()}
initRemote().then(()=>{if(migrateBrand())applyTheme();renderTop();if(!SYNC.db)gsStart();if(window.ElevFinance)window.ElevFinance.init().then(startAutoLink)});
})();
