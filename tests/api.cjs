const assert=require('node:assert/strict');
const {randomUUID,randomBytes}=require('node:crypto');
const endpoint=process.env.LEILA_TEST_ENDPOINT||'https://cszsxjsiwaaibrocibyd.supabase.co/functions/v1/leila-sync';
const email=process.env.LEILA_TEST_EMAIL,managerPIN=process.env.LEILA_TEST_MANAGER_PIN,studentPIN=process.env.LEILA_TEST_STUDENT_PIN;
if(!email||!managerPIN||!studentPIN)throw Error('Use isolated test accounts through LEILA_TEST_EMAIL and test PIN environment variables.');
const device=()=>({device:randomUUID(),key:randomBytes(32).toString('hex')});
async function call(who,action,extra={},origin='https://agnesgeller.github.io'){
 const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({...who,action,...extra})});
 return {status:response.status,data:await response.json().catch(()=>({}))};
}
(async()=>{
 const manager=device(),student=device();
 let result=await call(manager,'login',{role:'manager',data:{email,pin:managerPIN}});assert.equal(result.status,200);assert.equal(result.data.role,'manager');
 result=await call(student,'login',{role:'student',data:{email,pin:studentPIN}});assert.equal(result.status,200);assert.equal(result.data.role,'student');
 const original=result.data.data;
 result=await call({...student,key:'0'.repeat(64)},'read');assert.equal(result.status,401);
 result=await call(student,'stats',{role:'manager'});assert.equal(result.status,401);
 const progress={...original,step:3,done:[0,1,2],courses:{'2':{a:{step:2,round:0,cycles:0,weak:[1]}}}};
 result=await call(student,'write',{revision:0,data:progress});assert.equal(result.status,200);assert.equal(result.data.revision,1);
 result=await call(manager,'read');assert.equal(result.data.student_data.step,3);assert.equal(result.data.data.step,0);assert.equal(result.data.student_data.courses['2'].a.step,2);
 result=await call(manager,'write',{revision:1,data:{...progress,step:12,courses:{'2':{a:{step:5}}},thesis:{'0-0':{note:'Izolált tesztjegyzet',done:true}}}});
 assert.equal(result.data.data.step,12);assert.equal(result.data.student_data.step,3);assert.equal(result.data.data.thesis['0-0'].note,'Izolált tesztjegyzet');
 result=await call(student,'read');assert.equal(result.data.data.step,3);assert.equal(result.data.data.courses['2'].a.step,2);
 const legacy={...result.data.data};delete legacy.courses;
 result=await call(student,'write',{revision:result.data.revision,data:legacy});assert.equal(result.data.data.courses['2'].a.step,2);
 result=await call(manager,'read');assert.equal(result.data.data.courses['2'].a.step,5);
 result=await call(student,'write',{revision:0,data:original});assert.equal(result.data.conflict,true);
 const event={id:randomUUID(),kind:'time',seconds:60,step:3,at:new Date().toISOString()};
 assert.equal((await call(student,'activity',{data:event})).status,200);
 assert.equal((await call(student,'activity',{data:event})).status,200);
 assert.equal((await call(student,'activity',{data:{...event,id:randomUUID(),kind:'success',seconds:0}})).status,200);
 result=await call(manager,'stats');assert.equal(result.status,200);assert.equal(result.data.days.reduce((n,d)=>n+d.seconds,0),60);assert.equal(result.data.days.reduce((n,d)=>n+d.success,0),1);
 assert.equal((await call(manager,'activity',{data:{...event,id:randomUUID()}})).status,401);
 assert.equal((await call(student,'read',{},'https://unrelated.example')).status,403);
 assert.equal((await call(student,'logout')).status,200);
 assert.equal((await call(student,'read')).status,401);
 const incorrect=device();result=await call(incorrect,'login',{role:'student',data:{email,pin:'000000'}});assert.equal(result.status,400);assert.equal(result.data.error,'invalid_login');
 console.log('PASS: real isolated API login, teacher/student authorization, invalid device key, shared progress, teacher write isolation, revision conflict, idempotent active time, teacher statistics, CORS, logout revocation, incorrect PIN.');
})().catch(error=>{console.error(error.message);process.exitCode=1;});
