const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const reply = (value: unknown, status = 200) => Response.json(value, { status, headers: cors });
const uuid = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
const metrics = "distance_m,duration_s,pace_s";
const columns = "id,athlete_name,status,revision," + metrics;

class HttpError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

function evidence(value: unknown) {
  if (typeof value !== "string" || value.length > 1400000 || !value.startsWith("/9j/") ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new HttpError("Envie um print JPEG válido de até 1 MB.");
  try {
    if (!atob(value).endsWith("\xff\xd9")) throw new Error();
  } catch { throw new HttpError("Print JPEG inválido."); }
  return value;
}

async function input(req: Request) {
  const reader = req.body?.getReader();
  const decoder = new TextDecoder();
  let size = 0, content = "";
  if (!reader) throw new HttpError("Envie os dados do ranking.");
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 1410000) {
      await reader.cancel();
      throw new HttpError("O print ultrapassa o tamanho permitido.", 413);
    }
    content += decoder.decode(value, { stream: true });
  }
  try {
    const result = JSON.parse(content + decoder.decode());
    if (!result || Array.isArray(result) || typeof result !== "object") throw new Error();
    return result;
  } catch { throw new HttpError("Dados inválidos."); }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return reply({ error: "Método inválido." }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const service = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ||
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const publicKey = req.headers.get("apikey") || "";
    const publishable = Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}"));
    if (!publicKey || (!publishable.includes(publicKey) && publicKey !== Deno.env.get("SUPABASE_ANON_KEY"))) {
      throw new HttpError("Acesso inválido.", 401);
    }
    if (!url || !service) throw new Error("Supabase indisponível");
    const headers: Record<string, string> = { apikey: service, "Content-Type": "application/json", Prefer: "return=representation" };
    if (!service.startsWith("sb_secret_")) headers.Authorization = "Bearer " + service;
    const x = await input(req);

    async function db(path: string, method = "GET", data?: object) {
      const res = await fetch(url + "/rest/v1/" + path, {
        headers, method, body: data ? JSON.stringify(data) : undefined,
      });
      const result = await res.json();
      if (!res.ok) {
        const conflicts: Record<string, string> = {
          training_closed: "O envio para este treino está encerrado.",
          already_approved: "Este resultado já foi aprovado.",
          registration_required: "Seu cadastro precisa pertencer ao evento do treino.",
        };
        if (Object.hasOwn(conflicts, result.message)) throw new HttpError(conflicts[result.message], 409);
        console.error("FTB Ranking PostgREST:", res.status, result.code);
        throw new Error("Falha do banco de dados");
      }
      return result;
    }

    async function registeredAthlete(event: string) {
      if (typeof x.access_token !== "string" || x.access_token.length > 4096) {
        throw new HttpError("Confirme seu e-mail para continuar.", 401);
      }
      const res = await fetch(url + "/auth/v1/user", { headers: {
        apikey: publicKey, Authorization: "Bearer " + x.access_token,
      } });
      if (!res.ok) throw new HttpError("Seu acesso expirou. Confirme o e-mail novamente.", 401);
      const user = await res.json();
      if (!user.email_confirmed_at || typeof user.email !== "string") {
        throw new HttpError("Confirme seu e-mail para continuar.", 401);
      }
      const query = new URLSearchParams({ select: "id", event_id: "eq." + event,
        email: "eq." + user.email.trim().toLowerCase(), limit: "1" });
      const [athlete] = await db("ftb_participants?" + query);
      if (!athlete) throw new HttpError("Cadastro FTB não encontrado para este evento.", 403);
      return athlete.id;
    }

    async function administrator() {
      if (typeof x.secret !== "string" || !/^[a-f0-9]{64}$/.test(x.secret)) {
        throw new HttpError("Acesso ADM necessário.", 403);
      }
      const res = await fetch(url + "/functions/v1/ftb-dados", {
        method: "POST", headers: { apikey: publicKey, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "admin_status", secret: x.secret }),
      });
      if (res.status >= 500) throw new Error("Autorização ADM indisponível");
      const admin = await res.json();
      if (!res.ok || admin.approved !== true || !uuid(admin.request)) {
        throw new HttpError("Acesso ADM necessário.", 403);
      }
      return admin.request;
    }

    if (x.action === "trainings") {
      if (!uuid(x.event)) throw new HttpError("Evento inválido.");
      return reply(await db("ftb_rank_trainings?event_id=eq." + x.event + "&order=opens_at.desc,id"));
    }
    if (x.action === "board") {
      if (!uuid(x.training) || !integer(x.offset, 0, 1000000)) throw new HttpError("Treino inválido.");
      const rows = await db("ftb_rank_entries?select=athlete_name," + metrics +
        "&status=eq.approved&training_id=eq." + x.training +
        "&order=distance_m.desc,duration_s.asc,created_at.asc,id.asc&limit=51&offset=" + x.offset);
      return reply({ rows: rows.slice(0, 50), more: rows.length > 50 });
    }
    if (x.action === "mine" || x.action === "submit") {
      if (!uuid(x.training)) throw new HttpError("Treino inválido.");
      const [training] = await db("ftb_rank_trainings?select=event_id&id=eq." + x.training);
      if (!training) throw new HttpError("Treino não encontrado.", 404);
      const athlete = await registeredAthlete(training.event_id);
      if (x.action === "mine") {
        const [row] = await db("ftb_rank_entries?select=status," + metrics +
          "&training_id=eq." + x.training + "&athlete_id=eq." + athlete);
        return reply(row ?? null);
      }
      if (!integer(x.distance, 1, 300000) || !integer(x.duration, 1, 172800) ||
          !integer(x.pace, 1, 36000)) throw new HttpError("Confira a distância, o tempo e o pace.");
      await db("rpc/ftb_rank_submit", "POST", {
        p_training: x.training, p_athlete: athlete, p_distance: x.distance, p_duration: x.duration,
        p_pace: x.pace, p_evidence: evidence(x.evidence),
      });
      return reply({ status: "pending" }, 201);
    }

    if (!["save_training", "entries", "evidence", "review"].includes(x.action)) {
      throw new HttpError("Ação inválida.");
    }
    const reviewer = await administrator();
    if (x.action === "save_training") {
      const title = typeof x.title === "string" ? x.title.trim() : "";
      const opens = typeof x.opens_at === "string" ? Date.parse(x.opens_at) : NaN;
      const closes = x.closes_at === null ? null : typeof x.closes_at === "string" ? Date.parse(x.closes_at) : NaN;
      if (!title || title.length > 120 || !Number.isFinite(opens) ||
          (closes !== null && (!Number.isFinite(closes) || closes <= opens)) || typeof x.is_open !== "boolean" ||
          !(uuid(x.training) || (x.training === null && uuid(x.event)))) throw new HttpError("Confira os dados do treino.");
      const data = { title, opens_at: new Date(opens).toISOString(),
        closes_at: closes === null ? null : new Date(closes).toISOString(), is_open: x.is_open };
      const [saved] = x.training
        ? await db("ftb_rank_trainings?id=eq." + x.training, "PATCH", data)
        : await db("ftb_rank_trainings", "POST", { ...data, event_id: x.event });
      if (!saved) throw new HttpError("Treino não encontrado.", 404);
      return reply(saved);
    }
    if (x.action === "entries") {
      if (!uuid(x.training) || !integer(x.offset, 0, 1000000) ||
          !["pending", "approved", "rejected"].includes(x.status)) throw new HttpError("Filtro inválido.");
      const rows = await db("ftb_rank_entries?select=" + columns + "&training_id=eq." + x.training +
        "&status=eq." + x.status + "&order=created_at.asc,id.asc&limit=51&offset=" + x.offset);
      return reply({ rows: rows.slice(0, 50), more: rows.length > 50 });
    }
    if (!uuid(x.entry) || !integer(x.revision, 1, 2147483647)) throw new HttpError("Envio inválido.");
    const current = "ftb_rank_entries?id=eq." + x.entry + "&revision=eq." + x.revision;
    if (x.action === "evidence") {
      const [row] = await db(current + "&select=evidence");
      if (!row) throw new HttpError("O envio mudou. Atualize a lista.", 409);
      return reply(row);
    }
    if (!["approved", "rejected"].includes(x.status)) throw new HttpError("Revisão inválida.");
    const [reviewed] = await db(current + "&status=eq.pending&select=id,status", "PATCH", {
      status: x.status, reviewed_at: new Date().toISOString(), reviewer_id: reviewer,
    });
    if (!reviewed) throw new HttpError("O envio mudou. Atualize a lista.", 409);
    return reply(reviewed);
  } catch (error) {
    if (error instanceof HttpError) return reply({ error: error.message }, error.status);
    console.error("FTB Ranking:", error instanceof Error ? error.message : "erro interno");
    return reply({ error: "Ranking indisponível. Tente novamente." }, 500);
  }
});
