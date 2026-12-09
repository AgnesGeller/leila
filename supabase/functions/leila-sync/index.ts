const ALLOWED = new Set(['https://agnesgeller.github.io']);
const extraOrigin = (origin) => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
Deno.serve(async (req) => {
  const origin=req.headers.get('origin') || '';
  if (origin && !ALLOWED.has(origin) && !extraOrigin(origin)) return new Response('Forbidden',{status:403});
  const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Origin':origin || 'https://agnesgeller.github.io','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type'};
  if(req.method==='OPTIONS') return new Response(null,{status:204,headers});
  const reply=(value,status=200)=>new Response(JSON.stringify(value),{status,headers});
  if(req.method!=='POST') return reply({error:'method'},405);
  try {
    if(Number(req.headers.get('content-length')||0)>600000) return reply({error:'too_large'},413);
    const reader=req.body?.getReader(); if(!reader) return reply({error:'invalid_request'},400);
    let total=0; const chunks=[];
    while(true){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>600000){await reader.cancel();return reply({error:'too_large'},413);}chunks.push(value);}
    const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
    const body=JSON.parse(new TextDecoder().decode(bytes));
    if(!['login','read','write','activity','stats','logout'].includes(body.action) || !/^[a-f0-9]{64}$/.test(body.key||'') || !/^[a-f0-9-]{36}$/.test(body.device||'')) return reply({error:'invalid_request'},400);
    const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const base=Deno.env.get('SUPABASE_URL');
    if(!key||!base) return reply({error:'unavailable'},503);
    const ip=req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key+':leila:'+ip));
    const ipHash=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
    const response=await fetch(base+'/rest/v1/rpc/leila_sync_operation',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({p_action:body.action,p_device_id:body.device,p_device_key:body.key,p_pair_token:body.token||null,p_data:body.data||null,p_revision:body.revision??null,p_ip_hash:ipHash,p_role:body.role==='manager'?'manager':'student'}),signal:AbortSignal.timeout(10000)});
    if(!response.ok) return reply({error:'unavailable'},503);
    const result=await response.json();
    return reply(result,result.error==='unauthorized'?401:result.error==='rate_limit'?429:result.error?400:200);
  } catch {return reply({error:'unavailable'},503);}
});
