const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey,content-type",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Cache-Control": "no-store",
};
const json = (body: unknown, status = 200) => Response.json(body, { headers, status });
const failures: Record<string, string> = {
  registration_closed: "As inscrições abrem na quinta-feira, no horário de Belém.",
  draw_closed: "Os sorteios ocorrem na sexta-feira, no horário de Belém.",
  draw_running: "Aguarde o fim da apresentação do sorteio atual.",
  no_participants: "Todos os inscritos disponíveis já foram sorteados.",
  "23505": "Este e-mail já está inscrito nesta semana.",
};

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response(null, { headers, status: 204 });
  if (request.method !== "POST") return json({ error: "Método inválido." }, 405);
  try {
    const key = request.headers.get("apikey");
    const publicKeys = Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}"));
    if (!key || (!publicKeys.includes(key) && key !== Deno.env.get("SUPABASE_ANON_KEY"))) {
      return json({ error: "Acesso inválido." }, 401);
    }
    const body = await request.text();
    if (body.length > 2048) return json({ error: "Dados acima do limite." }, 413);
    let data;
    try { data = JSON.parse(body); } catch { return json({ error: "Dados inválidos." }, 400); }
    const url = Deno.env.get("SUPABASE_URL");
    const service = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ||
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !service) throw Error("Supabase indisponível");
    const databaseHeaders: Record<string, string> = { apikey: service, "Content-Type": "application/json" };
    if (!service.startsWith("sb_secret_")) databaseHeaders.Authorization = "Bearer " + service;

    async function rpc(name: string, args: object) {
      const response = await fetch(url + "/rest/v1/rpc/" + name, {
        method: "POST", headers: databaseHeaders, body: JSON.stringify(args),
      });
      const payload = await response.json();
      if (response.ok) return json(payload);
      const error = failures[payload.message] || failures[payload.code];
      if (error) return json({ error }, 409);
      console.error("FTB semanal RPC", name, response.status, payload.code);
      return json({ error: "Não foi possível concluir. Tente novamente." }, 503);
    }

    if (data?.action === "state") return await rpc("ftb_weekly_state", {});
    if (data?.action === "register") {
      const name = typeof data.name === "string" ? data.name.trim() : "";
      const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
      if (name.length < 2 || name.length > 80 || email.length > 254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || data.consent !== true) {
        return json({ error: "Informe nome, e-mail e confirme a autorização para o sorteio semanal." }, 400);
      }
      return await rpc("ftb_weekly_register", { p_name: name, p_email: email });
    }
    if (!["admin_state", "draw"].includes(data?.action)) return json({ error: "Operação inválida." }, 400);
    if (typeof data.secret !== "string" || !/^[a-f0-9]{64}$/.test(data.secret)) {
      return json({ error: "Aparelho administrativo não autorizado." }, 403);
    }
    const auth = await fetch(url + "/functions/v1/ftb-dados", {
      method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "admin_status", secret: data.secret }),
    });
    if (auth.status >= 500) throw Error("Autorização ADM indisponível");
    if (!auth.ok || (await auth.json()).approved !== true) {
      return json({ error: "Aparelho administrativo não autorizado." }, 403);
    }
    if (data.action === "admin_state") return await rpc("ftb_weekly_state", { p_admin: true });
    if (typeof data.id !== "string" || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(data.id)) {
      return json({ error: "Solicitação de sorteio inválida." }, 400);
    }
    return await rpc("ftb_weekly_draw", { p_request: data.id });
  } catch (error) {
    console.error("FTB semanal", error instanceof Error ? error.name : "erro");
    return json({ error: "Serviço temporariamente indisponível. Tente novamente." }, 503);
  }
});
