const STREAM_ORIGIN = "http://167.114.131.90:4490";
const STREAM_PATH = "/stream/1/";
const METADATA_CALLBACK = "mesceRadioMetadata";

function responseHeaders(request, env, contentType) {
  const headers = new Headers({
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "X-Content-Type-Options": "nosniff",
  });
  if (contentType) headers.set("Content-Type", contentType);

  const origin = request.headers.get("Origin");
  if (origin && env.SITE_ORIGIN && origin === env.SITE_ORIGIN) {
    headers.set("Access-Control-Allow-Origin", env.SITE_ORIGIN);
    headers.set("Vary", "Origin");
  }
  return headers;
}

function originIsAllowed(request, env, requireOrigin = false) {
  const origin = request.headers.get("Origin");
  if (!origin) return !requireOrigin;
  return Boolean(env.SITE_ORIGIN) && origin === env.SITE_ORIGIN;
}

function jsonpToJson(body) {
  const source = body.trim();
  const prefix = `${METADATA_CALLBACK}(`;
  if (!source.startsWith(prefix) || (!source.endsWith(")") && !source.endsWith(");"))) {
    throw new Error("Resposta JSONP inesperada do servidor de rádio.");
  }

  let payload = source.slice(prefix.length);
  if (payload.endsWith(");")) payload = payload.slice(0, -2);
  else if (payload.endsWith(")")) payload = payload.slice(0, -1);
  else throw new Error("JSONP incompleto.");
  return JSON.parse(payload);
}

async function transmitir(request, env) {
  if (!env.SITE_ORIGIN) {
    return new Response("Configure SITE_ORIGIN no Worker.", { status: 503 });
  }
  if (!originIsAllowed(request, env)) {
    return new Response("Origem não permitida.", { status: 403 });
  }

  const headers = new Headers();
  for (const nome of ["Accept", "Icy-MetaData", "Range"]) {
    const valor = request.headers.get(nome);
    if (valor) headers.set(nome, valor);
  }

  try {
    const upstream = await fetch(`${STREAM_ORIGIN}${STREAM_PATH}`, {
      method: request.method,
      headers,
      redirect: "follow",
      cache: "no-store",
      signal: request.signal,
    });

    const respostaHeaders = responseHeaders(
      request,
      env,
      upstream.headers.get("Content-Type") || "audio/mpeg"
    );
    for (const [nome, valor] of upstream.headers) {
      const lower = nome.toLowerCase();
      if (
        lower.startsWith("icy-") ||
        ["accept-ranges", "content-range", "expires", "pragma"].includes(lower)
      ) {
        respostaHeaders.set(nome, valor);
      }
    }

    return new Response(request.method === "HEAD" ? null : upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: respostaHeaders,
    });
  } catch {
    return new Response("Não foi possível conectar ao streaming.", {
      status: 502,
      headers: responseHeaders(request, env, "text/plain; charset=utf-8"),
    });
  }
}

async function metadados(request, env) {
  if (!env.SITE_ORIGIN) {
    return new Response("Configure SITE_ORIGIN no Worker.", { status: 503 });
  }
  if (!originIsAllowed(request, env, true)) {
    return new Response("Origem não permitida.", { status: 403 });
  }

  const headers = responseHeaders(request, env, "application/json; charset=utf-8");
  if (request.method === "OPTIONS") {
    headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Accept, Content-Type");
    headers.set("Access-Control-Max-Age", "600");
    return new Response(null, { status: 204, headers });
  }

  const url = new URL("/stats", STREAM_ORIGIN);
  url.searchParams.set("sid", "1");
  url.searchParams.set("json", "1");
  url.searchParams.set("callback", METADATA_CALLBACK);

  try {
    const upstream = await fetch(url, { cache: "no-store" });
    if (!upstream.ok) throw new Error(`HTTP ${upstream.status}`);
    const dados = jsonpToJson(await upstream.text());
    return new Response(JSON.stringify(dados), { status: 200, headers });
  } catch {
    return new Response(JSON.stringify({ error: "Metadados indisponíveis." }), {
      status: 502,
      headers,
    });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const metodo = request.method.toUpperCase();

    if (url.pathname === "/health" && metodo === "GET") {
      return Response.json({ ok: true });
    }

    if (url.pathname === "/metadata") {
      if (metodo === "OPTIONS") return metadados(request, env);
      if (metodo !== "GET") return new Response("Método não permitido.", { status: 405 });
      return metadados(request, env);
    }

    if (url.pathname === "/stream") {
      if (!new Set(["GET", "HEAD"]).has(metodo)) {
        return new Response("Método não permitido.", { status: 405 });
      }
      return transmitir(request, env);
    }

    return new Response("Não encontrado.", { status: 404 });
  },
};
