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
const metrics = "distance_m,duration_s,pace_s,activity_date";
const activityFields = "id,revision,source,legacy_status,created_at,updated_at,deleted_at," + metrics;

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

function activityData(x: Record<string, unknown>) {
  if (!integer(x.distance, 1, 300000) || !integer(x.duration, 1, 172800) || !integer(x.pace, 30, 7200)) {
    throw new HttpError("Confira distância, tempo e pace.");
  }
  const expected = x.duration * 1000 / x.distance;
  if (Math.abs(x.pace - expected) > Math.max(4, expected * 0.02, (expected * 5 + 1000) / x.distance)) {
    throw new HttpError("Distância, tempo e pace não correspondem. Confira o print.");
  }
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const day = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const today = [day.year, day.month, day.day].join("-");
  const date = x.date;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < "2009-01-01" || date > today) {
    throw new HttpError("Confira a data da atividade.");
  }
  const parsed = new Date(date + "T00:00:00Z");
  if (isNaN(+parsed) || parsed.toISOString().slice(0, 10) !== date) throw new HttpError("Data inválida.");
  return { distance_m: x.distance, duration_s: x.duration, pace_s: x.pace, activity_date: date };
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
    const table = "ftb_rank_activities";

    async function db(path: string, method = "GET", data?: object) {
      const res = await fetch(url + "/rest/v1/" + path, {
        headers, method, body: data ? JSON.stringify(data) : undefined,
      });
      const result = await res.json().catch(() => null);
      if (!res.ok) {
        if (result?.code === "23505") throw new HttpError("Esta atividade já está registrada.", 409);
        console.error("FTB Ranking PostgREST:", res.status, result?.code);
        if (path.startsWith(table + "?") && method === "POST") {
          if (res.status === 401 || res.status === 403) {
            throw new HttpError("O serviço de gravação está sem permissão. Tente novamente mais tarde.", 503);
          }
          if (result?.code === "23514" || result?.code === "22001") {
            throw new HttpError("O Supabase recusou os dados ou o tamanho do print. Confira as informações.", 422);
          }
          throw new HttpError("Não foi possível gravar a atividade e o print no Supabase. Tente novamente.", 503);
        }
        throw new Error("Falha do banco de dados");
      }
      return result;
    }

    async function athlete() {
      // The athlete portal already issues and stores this private UUID for
      // both fresh registrations and recoveries. Resolve the owner server-side.
      if (!uuid(x.athlete_token) || !uuid(x.athlete_event)) {
        throw new HttpError("Acesse sua área do atleta para continuar.", 401);
      }
      const query = new URLSearchParams({ select: "id,name", id: "eq." + x.athlete_token,
        event_id: "eq." + x.athlete_event, limit: "1" });
      const [person] = await db("ftb_participants?" + query);
      if (!person) throw new HttpError("Cadastro do atleta indisponível nesta sessão.", 401);
      return { key: "participant:" + person.id, name: person.name };
    }
    async function legacy(action: string, args: object) {
      return fetch(url + "/functions/v1/ftb-dados", {
        method: "POST", headers: { apikey: publicKey, "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...args }),
      });
    }

    async function administrator() {
      if (typeof x.secret !== "string" || !/^[a-f0-9]{64}$/.test(x.secret)) {
        throw new HttpError("Acesso ADM necessário.", 403);
      }
      const res = await legacy("admin_status", { secret: x.secret });
      if (res.status >= 500) throw new Error("Autorização ADM indisponível");
      const admin = await res.json();
      if (!res.ok || admin.approved !== true || !uuid(admin.request)) {
        throw new HttpError("Acesso ADM necessário.", 403);
      }
      return admin.request;
    }

    function offset() {
      if (!integer(x.offset, 0, 1000000)) throw new HttpError("Página inválida.");
      return x.offset;
    }

    if (x.action === "board") {
      const person = x.athlete_token != null || x.athlete_event != null ? await athlete() : null;
      const board = await db("rpc/ftb_rank_permanent_board", "POST", {
        p_viewer: person?.key ?? null, p_offset: offset(),
      });
      return reply({ ...board, name: person?.name ?? null });
    }
    if (x.action === "mine") {
      const person = await athlete();
      const query = new URLSearchParams({ select: metrics,
        athlete_key: "eq." + person.key, deleted_at: "is.null",
        or: "(legacy_status.is.null,legacy_status.eq.approved)",
        order: "activity_date.desc.nullslast,created_at.desc,id", limit: "51", offset: String(offset()) });
      const rows = await db(table + "?" + query);
      return reply({ rows: rows.slice(0, 50), more: rows.length > 50 });
    }
    if (x.action === "submit") {
      const person = await athlete();
      const data = activityData(x);
      if (x.source !== "manual" && !(x.source === "ocr" && integer(x.confidence, 80, 100))) {
        throw new HttpError("Confira as informações lidas e corrija os campos indicados.");
      }
      const [saved] = await db(table + "?select=id", "POST", {
        ...data, athlete_key: person.key, athlete_name: person.name,
        evidence: evidence(x.evidence), source: x.source,
      });
      if (!saved?.id) throw new HttpError("A gravação ainda não foi confirmada. Atualize o ranking antes de reenviar.", 503);
      return reply({ registered: true }, 201);
    }

    if (!["admin_history", "admin_totals", "evidence", "edit", "delete"].includes(x.action)) {
      throw new HttpError("Ação inválida.");
    }
    const reviewer = await administrator();
    if (x.action === "admin_totals") return reply(await db("rpc/ftb_rank_admin_totals", "POST", { p_offset: offset() }));
    if (x.action === "admin_history") {
      const rows = await db(table + "?select=athlete_name," + activityFields +
        "&order=created_at.desc,id&limit=51&offset=" + offset());
      return reply({ rows: rows.slice(0, 50), more: rows.length > 50 });
    }
    if (!uuid(x.entry) || !integer(x.revision, 1, 2147483646)) throw new HttpError("Atividade inválida.");
    const current = table + "?id=eq." + x.entry + "&revision=eq." + x.revision;
    if (x.action === "evidence") {
      const [row] = await db(current + "&select=evidence");
      if (!row) throw new HttpError("A atividade mudou. Atualize a lista.", 409);
      return reply(row);
    }
    const now = new Date().toISOString();
    const change = x.action === "edit" ? activityData(x) : { deleted_at: now };
    const [updated] = await db(current + "&deleted_at=is.null&select=id", "PATCH", {
      ...change, updated_at: now, updated_by: reviewer, revision: x.revision + 1,
    });
    if (!updated) throw new HttpError("A atividade mudou. Atualize a lista.", 409);
    return reply({ updated: true });
  } catch (error) {
    if (error instanceof HttpError) return reply({ error: error.message }, error.status);
    console.error("FTB Ranking:", error instanceof Error ? error.message : "erro interno");
    return reply({ error: "Ranking indisponível. Tente novamente." }, 500);
  }
});
