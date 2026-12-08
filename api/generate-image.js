const crypto = require("node:crypto");

const MODEL = "gpt-image-2.6-sunburst";
const MAX_DISH_LENGTH = 70;

function send(res, status, payload) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.end(JSON.stringify(payload));
}

function safeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Método não permitido." });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  const appPassword = process.env.APP_PASSWORD;

  if (!apiKey || !appPassword) {
    return send(res, 503, {
      error: "A configuração do gerador ainda não foi concluída."
    });
  }

  const suppliedPassword = req.headers["x-app-password"];
  if (!safeEqual(suppliedPassword, appPassword)) {
    return send(res, 401, { error: "Senha incorreta ou acesso não autorizado." });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return send(res, 400, { error: "Requisição inválida." });
    }
  }

  const dish = typeof body?.dish === "string" ? body.dish.trim() : "";
  if (!dish || dish.length > MAX_DISH_LENGTH) {
    return send(res, 400, { error: "Informe um prato com até 70 caracteres." });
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
        Authorization: "Bearer " + apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_IMAGE_MODEL || MODEL,
        prompt,
        n: 1,
        size: "1024x1024",
        quality: "low",
        output_format: "jpeg",
        output_compression: 82,
        safety_identifier: crypto.createHash("sha256")
          .update("baratim-cardapios-team")
          .digest("hex")
      })
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      return send(res, response.status, {
        error: payload?.error?.message || "A OpenAI não conseguiu gerar a imagem."
      });
    }

    const image = payload?.data?.[0]?.b64_json;
    if (!image) {
      return send(res, 502, { error: "A OpenAI não retornou os dados da imagem." });
    }

    return send(res, 200, { image, mimeType: "image/jpeg" });
  } catch {
    return send(res, 502, { error: "Falha de comunicação com a API de imagens." });
  }
};
