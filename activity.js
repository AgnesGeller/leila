(() => {
  'use strict';
  const tab=crypto.randomUUID();
  let enabled=false,lastInput=performance.now(),lastTick=performance.now(),seconds=0;
  try{const session=JSON.parse(localStorage.getItem('leila.sync.v1')||'null');enabled=session?.ready&&session.role==='student';}catch{}
  document.addEventListener('leila:sync-role',event=>{enabled=event.detail.ready&&event.detail.role==='student';});
  for(const name of ['pointerdown','keydown','input','touchstart','scroll'])document.addEventListener(name,()=>{lastInput=performance.now();},{passive:true});
  function ownLease(){
    try{
      const current=JSON.parse(localStorage.getItem('leila.activity.lease')||'null');
      if(current&&current.tab!==tab&&current.until>Date.now())return false;
      localStorage.setItem('leila.activity.lease',JSON.stringify({tab,until:Date.now()+3000}));return true;
    }catch{return false;}
  }
  function flush(){
    const whole=Math.min(60,Math.floor(seconds));if(whole<1)return;seconds-=whole;
    const detail={};document.dispatchEvent(new CustomEvent('leila:sync-read',{detail}));
    document.dispatchEvent(new CustomEvent('leila:activity',{detail:{kind:'time',seconds:whole,step:detail.data.step}}));
  }
  setInterval(()=>{
    const now=performance.now(),delta=Math.min(2,(now-lastTick)/1000);lastTick=now;
    if(enabled&&!document.hidden&&document.hasFocus()&&now-lastInput<60000&&ownLease())seconds+=delta;
    if(seconds>=30)flush();
  },1000);
  document.addEventListener('visibilitychange',()=>{lastTick=performance.now();if(document.hidden)flush();});
  window.addEventListener('pagehide',flush);
})();
