const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey,content-type",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Cache-Control": "no-store",
};
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: cors });
const slug = "natal-2026";
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const columns = "id,name,email,registered_at,attended_at";

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response(null,{status:204,headers:cors});
  if (request.method !== "POST") return json({error:"Método inválido."},405);
  try {
    const key = request.headers.get("apikey");
    const keys = Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}"));
    if (!key || (!keys.includes(key) && key !== Deno.env.get("SUPABASE_ANON_KEY"))) {
      return json({error:"Acesso inválido."},401);
    }
    let input;
    try { input = await request.json(); } catch { return json({error:"Dados inválidos."},400); }
    const url = Deno.env.get("SUPABASE_URL");
    const service = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ||
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !service) throw Error("Configuração indisponível");
    async function db(path: string, method = "GET", body?: object, prefer = "return=representation") {
      const headers: Record<string,string> = {apikey:service,"Content-Type":"application/json",Prefer:prefer};
      if (!service.startsWith("sb_secret_")) headers.Authorization = "Bearer " + service;
      const response = await fetch(url + "/rest/v1/" + path, {method,headers,body:body ? JSON.stringify(body) : undefined});
      if (!response.ok) throw Error("Supabase HTTP " + response.status);
      return {data:await response.json(),count:Number(response.headers.get("content-range")?.split("/").pop() ?? 0)};
    }
    const event = "ftb_special_events?slug=eq." + slug;
    const entries = "ftb_special_entries?event_slug=eq." + slug;
    if (input?.action === "state") {
      const {data:[row]} = await db(event + "&select=registration_open");
      return json({open:row?.registration_open === true});
    }
    if (input?.action === "register") {
      const name = typeof input.name === "string" ? input.name.trim() : "";
      const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
      if (name.length < 2 || name.length > 120 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return json({error:"Informe o nome completo e um e-mail válido."},400);
      }
      const {data} = await db("rpc/ftb_special_register_ticket","POST",{p_event:slug,p_name:name,p_email:email});
      if (data.outcome === "closed") return json({error:"As inscrições estão encerradas."},409);
      if (data.outcome === "duplicate") return json({duplicate:true,ticket:data.ticket,server_time:data.server_time});
      if (data.outcome !== "registered") throw Error("Resposta inesperada");
      return json({registered:true,ticket:data.ticket,server_time:data.server_time},201);
    }
    if (!["list","open","attendance"].includes(input?.action)) return json({error:"Operação inválida."},400);
    if (typeof input.secret !== "string" || !/^[a-f0-9]{64}$/.test(input.secret)) return json({error:"Acesso ADM necessário."},403);
    const auth = await fetch(url + "/functions/v1/ftb-dados",{
      method:"POST",headers:{apikey:key,"Content-Type":"application/json"},
      body:JSON.stringify({action:"admin_status",secret:input.secret}),
    });
    if (auth.status >= 500) throw Error("Autorização indisponível");
    if (!auth.ok || (await auth.json()).approved !== true) return json({error:"Acesso ADM necessário."},403);
    if (input.action === "list") {
      const offset = input.offset ?? 0;
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100000) return json({error:"Página inválida."},400);
      const [list,settings] = await Promise.all([
        db(entries+"&select="+columns+"&order=registered_at.asc,id.asc&limit=200&offset="+offset,"GET",undefined,"count=exact"),
        db(event+"&select=registration_open"),
      ]);
      return json({rows:list.data,total:list.count,open:settings.data[0]?.registration_open === true});
    }
    if (input.action === "open" && typeof input.open === "boolean") {
      await db(event,"PATCH",{registration_open:input.open});
      return json({ok:true});
    }
    if (input.action === "attendance" && typeof input.id === "string" && uuid.test(input.id) && typeof input.present === "boolean") {
      const {data} = await db(entries+"&id=eq."+input.id,"PATCH",{attended_at:input.present ? new Date().toISOString() : null});
      return data.length ? json({ok:true}) : json({error:"Inscrição não encontrada."},404);
    }
    return json({error:"Dados inválidos."},400);
  } catch (error) {
    console.error("FTB eventos especiais",error instanceof Error ? error.message : "erro");
    return json({error:"Não foi possível concluir. Tente novamente."},503);
  }
});
