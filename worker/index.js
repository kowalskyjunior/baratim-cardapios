/**
 * Baratim Cardápios — Cloudflare Worker
 * Secrets: OPENAI_API_KEY, APP_PASSWORD
 * Variable: ALLOWED_ORIGIN (ex.: https://kowalskyjunior.github.io)
 */
const MODEL = "gpt-image-2.6-sunburst";
const MAX_DISH_LENGTH = 70;

function headersFor(origin, env) {
  const allowed = env.ALLOWED_ORIGIN || "";
  const permitted = Boolean(allowed && origin === allowed);
  return {
    "Access-Control-Allow-Origin": permitted ? allowed : "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-App-Password",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers }
  });
}

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = headersFor(origin, env);
    const allowedOrigin = env.ALLOWED_ORIGIN || "";

    if (!allowedOrigin || origin !== allowedOrigin) {
      return json({ error: "Origem não autorizada. Configure ALLOWED_ORIGIN no Worker." }, 403, headers);
    }

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "POST") return json({ error: "Método não permitido." }, 405, headers);

    const url = new URL(request.url);
    if (url.pathname !== "/generate-image") return json({ error: "Rota não encontrada." }, 404, headers);

    if (!env.APP_PASSWORD || !constantTimeEqual(request.headers.get("X-App-Password"), env.APP_PASSWORD)) {
      return json({ error: "Senha incorreta ou acesso não autorizado." }, 401, headers);
    }
    if (!env.OPENAI_API_KEY) {
      return json({ error: "A chave da OpenAI ainda não foi configurada no Worker." }, 503, headers);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Requisição inválida." }, 400, headers);
    }

    const dish = typeof body.dish === "string" ? body.dish.trim() : "";
    if (!dish || dish.length > MAX_DISH_LENGTH) {
      return json({ error: "Informe um prato com até 70 caracteres." }, 400, headers);
    }

    const prompt = [
      "Create a realistic professional food photograph of the Brazilian dish: " + dish + ".",
      "Show the actual dish clearly, freshly cooked and appetizing, served on a simple ceramic plate.",
      "Authentic Brazilian home-style restaurant food photography, warm natural light, realistic ingredients and texture, subtle rustic dark-wood restaurant setting.",
      "Photograph only: absolutely no text, letters, prices, logos, watermark, collage or menu design.",
      "Square composition, centered plate, high detail, suitable for cropping into a restaurant menu card."
    ].join(" ");

    try {
      const response = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + env.OPENAI_API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: env.OPENAI_IMAGE_MODEL || MODEL,
          prompt,
          n: 1,
          size: "1024x1024",
          quality: "low"
        })
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        return json({ error: payload?.error?.message || "A OpenAI não conseguiu gerar a imagem." }, response.status, headers);
      }

      const image = payload?.data?.[0]?.b64_json;
      if (!image) return json({ error: "A OpenAI não retornou os dados da imagem." }, 502, headers);
      return json({ image }, 200, headers);
    } catch {
      return json({ error: "Falha de comunicação com a API de imagens." }, 502, headers);
    }
  }
};
