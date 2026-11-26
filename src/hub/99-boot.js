/* ================= Inicialização ================= */
loadLocal();
for(const id of Object.keys(HOME_BLOCKS))if(!S.layout.home.some(b=>b.id===id)){const i=S.layout.home.findIndex(b=>b.id==='notes');S.layout.home.splice(i<0?S.layout.home.length:i+1,0,{id,span:id==='fin'?12:6,on:true})}
if(!S.timer||!Array.isArray(S.timer.segs))S.timer=defaults().timer;
if(!S.timer.pomo)S.timer.pomo=defaults().timer.pomo;
shell();applyTheme();render();refreshTimers();
setInterval(()=>{tick();pomoTick()},1000);
setInterval(checkReminders,30000);setTimeout(checkReminders,4000);
let lastDay=today();setInterval(()=>{if(today()!==lastDay){lastDay=today();softRender()}},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();checkReminders()}});
if(window.ElevFinance){window.ElevFinance.onChange(()=>{if(route().page!=='financeiro')softRender();renderBell()});window.ElevFinance.init()}
initRemote().then(()=>{renderTop()});
})();
