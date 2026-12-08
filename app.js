const CONFIG = {
  workerUrl: "https://SEU-WORKER.seu-subdominio.workers.dev",
  maxDishes: 8,
  businessName: "BARATIM DISTRIBUIDORA",
  slogan: "Comida boa, todo dia!",
  whatsapp: "99983-2026  •  99218-2302",
  address: "Trav. Jaguari, 10 - Isaura Parente"
};

const $ = (selector) => document.querySelector(selector);
const dishList = $("#dishList");
let posterBlob = null;
let posterUrl = null;
let isGenerating = false;

function addDish(name = "", price = "") {
  if (dishList.querySelectorAll(".dish-row").length >= CONFIG.maxDishes) return;
  const row = document.createElement("div");
  row.className = "dish-row";

  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.maxLength = 70;
  nameInput.placeholder = "Ex.: Carne na chapa";
  nameInput.setAttribute("aria-label", "Nome do prato");
  nameInput.value = name;

  const priceInput = document.createElement("input");
  priceInput.type = "text";
  priceInput.inputMode = "decimal";
  priceInput.maxLength = 14;
  priceInput.placeholder = "R$ 20,00";
  priceInput.className = "price";
  priceInput.setAttribute("aria-label", "Preço opcional");
  priceInput.value = price;

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "remove";
  remove.textContent = "×";
  remove.title = "Remover prato";
  remove.setAttribute("aria-label", "Remover prato");
  remove.addEventListener("click", () => { row.remove(); updateCount(); });

  row.append(nameInput, priceInput, remove);
  dishList.append(row);
  updateCount();
}

function updateCount() {
  const count = dishList.querySelectorAll(".dish-row").length;
  $("#dishCount").textContent = count + (count === 1 ? " prato" : " pratos");
  $("#addDish").disabled = count >= CONFIG.maxDishes;
}

function normalizePrice(value) {
  const clean = value.trim().replace(/^R\$\s*/i, "");
  if (!clean) return "";
  if (!/^[0-9.,]+$/.test(clean)) throw new Error("Use somente números no preço (ex.: 20,00).");

  let amount;
  if (clean.includes(",")) amount = Number(clean.replace(/\./g, "").replace(",", "."));
  else if (/^\d+\.\d{1,2}$/.test(clean)) amount = Number(clean);
  else amount = Number(clean.replace(/\./g, ""));

  if (!Number.isFinite(amount) || amount <= 0 || amount > 9999) {
    throw new Error("Confira um dos preços informados.");
  }
  return amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function collectDishes() {
  return [...dishList.querySelectorAll(".dish-row")].map((row) => {
    const [name, price] = row.querySelectorAll("input");
    return { name: name.value.trim(), price: normalizePrice(price.value) };
  }).filter((dish) => dish.name);
}

function showError(message) {
  $("#errorBox").textContent = message;
  $("#errorBox").hidden = false;
}

function setView(view) {
  $("#emptyState").hidden = view !== "empty";
  $("#loadingState").hidden = view !== "loading";
  $("#resultState").hidden = view !== "result";
}

function setProgress(done, total, message) {
  $("#loadingMessage").textContent = message;
  $("#progressText").textContent = done + " de " + total;
  $("#progressBar").style.width = (total ? (done / total * 100) : 0) + "%";
}

function askPassword(force = false) {
  if (!force) {
    const current = sessionStorage.getItem("baratim_team_password");
    if (current) return Promise.resolve(current);
  } else {
    sessionStorage.removeItem("baratim_team_password");
  }

  const dialog = $("#passwordDialog");
  const input = $("#teamPassword");
  const save = $("#savePassword");
  const cancel = $("#cancelPassword");
  const hint = $("#passwordHint");
  input.value = "";
  hint.textContent = "A senha fica salva somente nesta sessão do navegador.";

  return new Promise((resolve) => {
    let finished = false;
    const finish = (value) => {
      if (finished) return;
      finished = true;
      save.removeEventListener("click", onSave);
      cancel.removeEventListener("click", onCancel);
      dialog.removeEventListener("cancel", onCancel);
      if (value) sessionStorage.setItem("baratim_team_password", value);
      if (dialog.open) dialog.close();
      resolve(value);
    };
    const onSave = () => {
      const value = input.value.trim();
      if (!value) { hint.textContent = "Digite a senha da equipe."; input.focus(); return; }
      finish(value);
    };
    const onCancel = () => finish("");
    save.addEventListener("click", onSave);
    cancel.addEventListener("click", onCancel);
    dialog.addEventListener("cancel", onCancel);
    dialog.showModal();
    input.focus();
  });
}

async function requestDishImage(dish, password) {
  if (CONFIG.workerUrl.includes("SEU-WORKER")) {
    throw new Error("Configure a URL do Cloudflare Worker no início do arquivo app.js.");
  }
  const response = await fetch(CONFIG.workerUrl.replace(/\/$/, "") + "/generate-image", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-App-Password": password
    },
    body: JSON.stringify({ dish: dish.name })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Falha ao gerar a foto de " + dish.name + ".");
  if (!payload.image) throw new Error("A IA não retornou uma imagem para " + dish.name + ".");
  return "data:image/png;base64," + payload.image;
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawCover(ctx, image, x, y, width, height) {
  const scale = Math.max(width / image.width, height / image.height);
  const sw = width / scale;
  const sh = height / scale;
  ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, width, height);
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? line + " " + word : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  return lines;
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Não foi possível carregar uma das fotos geradas."));
    image.src = source;
  });
}

async function composePoster(dishes, sources) {
  const images = await Promise.all(sources.map(loadImage));
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");

  const background = ctx.createLinearGradient(0, 0, 1080, 1350);
  background.addColorStop(0, "#17140f");
  background.addColorStop(.55, "#302416");
  background.addColorStop(1, "#17130e");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 1080, 1350);

  for (let i = 0; i < 34; i++) {
    const y = 18 + i * 40;
    ctx.strokeStyle = i % 2 ? "rgba(255,220,140,.035)" : "rgba(0,0,0,.12)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(270, y + 6, 690, y - 5, 1080, y + 3);
    ctx.stroke();
  }

  ctx.strokeStyle = "#d7a938";
  ctx.lineWidth = 5;
  ctx.strokeRect(23, 23, 1034, 1304);
  ctx.textAlign = "center";
  ctx.fillStyle = "#e8bd55";
  ctx.font = "800 25px Arial";
  ctx.fillText("✦ SABOR E QUALIDADE EM CADA REFEIÇÃO ✦", 540, 76);
  ctx.fillStyle = "#fff8e8";
  ctx.font = "900 64px Arial";
  ctx.fillText(CONFIG.businessName, 540, 151);
  ctx.fillStyle = "#e8bd55";
  ctx.font = "italic 700 54px Georgia";
  ctx.fillText("Cardápio do Dia", 540, 213);
  ctx.fillStyle = "#fff4d6";
  ctx.font = "italic 24px Georgia";
  ctx.fillText(CONFIG.slogan, 540, 252);

  const top = 285;
  const bottom = 1150;
  const padding = 34;
  const gap = 18;
  const columns = dishes.length === 1 ? 1 : (dishes.length <= 6 ? 2 : 3);
  const rows = Math.ceil(dishes.length / columns);
  const cardWidth = columns === 1 ? 720 : (1080 - padding * 2 - gap * (columns - 1)) / columns;
  const cardHeight = (bottom - top - gap * (rows - 1)) / rows;

  for (let i = 0; i < dishes.length; i++) {
    const row = Math.floor(i / columns);
    const col = i % columns;
    const x = columns === 1 ? (1080 - cardWidth) / 2 : padding + col * (cardWidth + gap);
    const y = top + row * (cardHeight + gap);
    const dish = dishes[i];

    ctx.save();
    roundedRect(ctx, x, y, cardWidth, cardHeight, 17);
    ctx.fillStyle = "#f2d58b";
    ctx.fill();
    ctx.save();
    roundedRect(ctx, x + 5, y + 5, cardWidth - 10, cardHeight - 10, 13);
    ctx.clip();
    drawCover(ctx, images[i], x + 5, y + 5, cardWidth - 10, cardHeight - 10);

    const shade = ctx.createLinearGradient(0, y + cardHeight * .53, 0, y + cardHeight);
    shade.addColorStop(0, "rgba(10,8,5,0)");
    shade.addColorStop(.3, "rgba(10,8,5,.82)");
    shade.addColorStop(1, "rgba(10,8,5,.97)");
    ctx.fillStyle = shade;
    ctx.fillRect(x + 5, y + cardHeight * .48, cardWidth - 10, cardHeight * .52 - 5);
    ctx.restore();

    let fontSize = columns === 3 ? 23 : (cardHeight < 300 ? 25 : 31);
    if (dish.name.length > 24) fontSize -= 3;
    if (dish.name.length > 34) fontSize -= 3;
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.font = "900 " + fontSize + "px Arial";
    const lines = wrapText(ctx, dish.name.toLocaleUpperCase("pt-BR"), cardWidth - 34).slice(0, 2);
    const labelY = y + cardHeight - (dish.price ? 58 : 25) - (lines.length > 1 ? fontSize + 5 : 0);
    lines.forEach((line, index) => ctx.fillText(line, x + cardWidth / 2, labelY + index * (fontSize + 5)));

    if (dish.price) {
      ctx.fillStyle = "#f5cf63";
      ctx.font = "800 23px Arial";
      ctx.fillText(dish.price, x + cardWidth / 2, y + cardHeight - 16);
    }
    ctx.restore();
  }

  ctx.fillStyle = "#e7bc53";
  ctx.fillRect(34, 1172, 1012, 3);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff3d1";
  ctx.font = "800 24px Arial";
  ctx.fillText("FAÇA JÁ SEU PEDIDO!", 540, 1208);
  ctx.fillStyle = "#e9c45f";
  ctx.font = "700 22px Arial";
  ctx.fillText("WhatsApp: " + CONFIG.whatsapp, 540, 1241);
  ctx.fillStyle = "#f6ecd7";
  ctx.font = "18px Arial";
  ctx.fillText(CONFIG.address, 540, 1274);
  ctx.fillStyle = "#b9a57a";
  ctx.font = "16px Arial";
  ctx.fillText(CONFIG.slogan.toUpperCase(), 540, 1307);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Não foi possível exportar o cardápio em PNG.")), "image/png");
  });
}

async function generateMenu() {
  if (isGenerating) return;
  $("#errorBox").hidden = true;

  let dishes;
  try {
    dishes = collectDishes();
    if (!dishes.length) throw new Error("Adicione pelo menos um prato para gerar o cardápio.");
    if (dishes.length > CONFIG.maxDishes) throw new Error("O limite é de " + CONFIG.maxDishes + " pratos por cardápio.");
  } catch (error) {
    showError(error.message);
    return;
  }

  const password = await askPassword();
  if (!password) return;

  isGenerating = true;
  $("#generate").disabled = true;
  setView("loading");
  setProgress(0, dishes.length, "Gerando fotografias realistas dos pratos.");

  try {
    const sources = [];
    for (let i = 0; i < dishes.length; i++) {
      setProgress(i, dishes.length, "Criando foto: " + dishes[i].name);
      sources.push(await requestDishImage(dishes[i], password));
      setProgress(i + 1, dishes.length, "Foto " + (i + 1) + " de " + dishes.length + " concluída.");
    }

    setProgress(dishes.length, dishes.length, "Montando a arte final em PNG.");
    posterBlob = await composePoster(dishes, sources);
    if (posterUrl) URL.revokeObjectURL(posterUrl);
    posterUrl = URL.createObjectURL(posterBlob);
    $("#posterPreview").src = posterUrl;
    setView("result");
  } catch (error) {
    if (/401|senha|autorizado/i.test(error.message)) sessionStorage.removeItem("baratim_team_password");
    setView("empty");
    showError(error.message || "Não foi possível gerar o cardápio. Tente novamente.");
  } finally {
    isGenerating = false;
    $("#generate").disabled = false;
  }
}

$("#addDish").addEventListener("click", () => addDish());
$("#generate").addEventListener("click", generateMenu);
$("#teamAccess").addEventListener("click", async () => { await askPassword(true); });

$("#savePassword").addEventListener("click", () => {});
$("#cancelPassword").addEventListener("click", () => { if ($("#passwordDialog").open) $("#passwordDialog").close(); });

$("#download").addEventListener("click", () => {
  if (!posterBlob) return;
  const link = document.createElement("a");
  link.href = posterUrl;
  link.download = "cardapio-baratim-" + new Date().toISOString().slice(0, 10) + ".png";
  link.click();
});

$("#share").addEventListener("click", async () => {
  if (!posterBlob) return;
  const file = new File([posterBlob], "cardapio-baratim.png", { type: "image/png" });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ title: "Cardápio do Dia - Baratim", text: CONFIG.slogan, files: [file] });
    } else {
      await navigator.clipboard.writeText(CONFIG.businessName + " — " + CONFIG.slogan + "\nWhatsApp: " + CONFIG.whatsapp);
      alert("Texto copiado. Baixe o PNG e anexe no WhatsApp.");
    }
  } catch (error) {
    if (error.name !== "AbortError") alert("Não foi possível compartilhar. Baixe o PNG e envie pelo WhatsApp.");
  }
});

addDish();
