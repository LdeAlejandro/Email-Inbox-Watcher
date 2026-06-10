import { chromium } from "playwright";
import "dotenv/config";

const processedEmails = new Set();

const CHECK_INTERVAL_MS = Number(process.env.CHECK_INTERVAL_SECONDS || 60) * 1000;
const PROTON_URL = "https://mail.proton.me/u/1/inbox";

const keywords = (process.env.KEYWORDS || "")
  .split(",")
  .map(k => k.trim().toLowerCase())
  .filter(Boolean);

async function sendDiscord(message) {
  if (!process.env.DISCORD_WEBHOOK_URL) {
    console.log("DISCORD_WEBHOOK_URL não configurado.");
    return;
  }

  const response = await fetch(process.env.DISCORD_WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: message })
  });

  if (!response.ok) {
    console.log("Erro Discord:", response.status, await response.text());
    return;
  }

  console.log("Alerta enviado para Discord.");
}

function shouldAnalyzeEmail(previewText) {
  const text = previewText.toLowerCase();
  return keywords.some(keyword => text.includes(keyword));
}

function shouldSendAlert({ sender = "", subject = "", content = "" }) {
  const senderText = String(sender).toLowerCase();
  const subjectText = String(subject).toLowerCase();
  const contentText = String(content).toLowerCase();

  const trustedSenders = [
    "account.netflix.com",
    "security",
    "no-reply",
    "noreply"
  ];

  const subjectRules = [
    "código",
    "codigo",
    "acesso",
    "login",
    "verification",
    "verificação",
    "temporário",
    "temporario",
    "novo aparelho",
    "nova tentativa"
  ];

  const contentRules = [
    "código",
    "codigo",
    "use este código",
    "verification code",
    "temporário",
    "temporario",
    "login",
    "acesso",
    "aparelho"
  ];

  const blockedWords = [
    "newsletter",
    "promoção",
    "promocao",
    "oferta",
    "novidade",
    "curtir",
    "marketing"
  ];

  const fullText = `${senderText} ${subjectText} ${contentText}`;

  if (blockedWords.some(word => fullText.includes(word))) {
    return false;
  }

  const senderOk = trustedSenders.some(rule => senderText.includes(rule));
  const subjectOk = subjectRules.some(rule => subjectText.includes(rule));
  const contentOk = contentRules.some(rule => contentText.includes(rule));

  console.log("Validação fina:");
  console.log("Sender OK:", senderOk);
  console.log("Subject OK:", subjectOk);
  console.log("Content OK:", contentOk);

  return subjectOk || contentOk || (senderOk && subjectOk);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function isLoginPage(page) {
  const url = page.url();
  const title = await page.title();

  return (
    url.includes("account.proton.me") ||
    title.includes("Iniciar sessão") ||
    title.includes("Sign in") ||
    title.includes("Login")
  );
}

async function debugPage(page) {
  console.log("URL:", page.url());
  console.log("Título:", await page.title());
}

async function openBrowser() {
  const context = await chromium.launchPersistentContext("./proton-session", {
    headless: true
  });

  const page = await context.newPage();
  return { context, page };
}

async function readVisibleEmails(page) {
  const emails = page.locator('[data-testid^="message-item:"]');
  const count = await emails.count();

  console.log(`Emails encontrados: ${count}`);

  const detectedEmails = [];

  for (let i = 0; i < count; i++) {
    const emailElement = emails.nth(i);

    const fromName = await emailElement
      .locator('[data-testid="message-column:sender-address"]')
      .innerText()
      .catch(() => "");

    const fromEmail = await emailElement
      .locator('[data-testid="message-column:sender-address"]')
      .getAttribute("title")
      .catch(() => "");

    const subjectRaw = await emailElement
      .locator('[data-testid="message-row:subject"]')
      .innerText()
      .catch(() => "");

    const subject = subjectRaw.replace(/^\[\d+\]\s*/, "").trim();

    const date = await emailElement
      .locator('time[data-testid="item-date-simple"]')
      .getAttribute("title")
      .catch(() => "");

    const text = `${fromName} ${fromEmail} ${subject} ${date}`;

    detectedEmails.push({
      index: i,
      text,
      preview: {
        fromName,
        fromEmail,
        subject,
        date
      }
    });
  }

  return detectedEmails;
}

function parseEmailPreview(text) {
  const lines = text
    .split("\n")
    .map(line => line.trim())
    .filter(Boolean);

  return {
    fromName: lines[0] || "Desconhecido",
    fromEmail: lines[1] || "",
    subject: lines.slice(2, -1).join("\n") || "Sem assunto",
    date: lines[lines.length - 1] || "Data não encontrada"
  };
}

// Abre um email pelo índice da lista e confirma se saiu da inbox
async function openEmailByIndex(page, index) {
  const emails = page.locator('[data-shortcut-target="item-container-wrapper"]');
  const emailElement = emails.nth(index);

  await emailElement.scrollIntoViewIfNeeded();
  await emailElement.dblclick();

  await page.waitForTimeout(5000);

  console.log("URL após abrir:", page.url());
}

// Debug dos seletores possíveis dentro do email aberto
async function debugOpenedEmailSelectors(page) {
  const selectors = [
    '[data-testid="message-view:body"]',
    '[data-testid="message-content"]',
    '[data-testid*="message-view"]',
    '[data-testid*="message-body"]',
    '.message-content',
    '[class*="message-content"]',
    'iframe'
  ];

  for (const selector of selectors) {
    const count = await page.locator(selector).count().catch(() => 0);
    console.log(`Aberto ${selector} => ${count}`);
  }
}

// Lê somente o conteúdo visível da conversa aberta
async function getLastEmailFrame(page) {
  const frameHandle = await page
    .locator(".message-iframe iframe")
    .last()
    .elementHandle();

  if (!frameHandle) return null;

  return await frameHandle.contentFrame();
}

async function readOpenedEmailContent(page) {
  const frame = await getLastEmailFrame(page);

  if (!frame) {
    return "Não foi possível acessar o iframe.";
  }

  const envelopeCount = await frame.locator(".envelope").count().catch(() => 0);

  const text = envelopeCount > 0
    ? await frame.locator(".envelope").innerText().catch(() => "")
    : await frame.locator("body").innerText().catch(() => "");

  if (!text.trim()) {
    return "Conteúdo vazio.";
  }

  return cleanEmailContent(text);
}

function cleanEmailContent(text) {

  if (text.includes("Equipe Netflix")) {
    text = text.split("Equipe Netflix")[0];
  }
  return text
    .split("\n")
    .map(line => line.trim())
    .filter(Boolean)
    .filter(line => ![
      "Favoritar mensagem",
      "Caixa de entrada",
      "Nenhum rastreador encontrado",
      "Nenhum link limpo",
      "Armazenado com criptografia de acesso zero",
      "De"
    ].includes(line))
    .join("\n")
    .slice(0, 1200);
}

async function goBackToInbox(page) {
  await page.goto(PROTON_URL, {
    waitUntil: "domcontentloaded",
    timeout: 60_000
  });

  await page.waitForTimeout(3000);
}



function limitText(text, max = 1800) {
  text = String(text || "");

  if (text.length <= max) return text;

  return text.slice(0, max - 30) + "\n...[cortado por limite]";
}

async function notifyOpenedEmail(preview, content, links = []) {
  const linksText = links.length
    ? links
        .slice(0, 5)
        .map((link, index) => `${index + 1}. ${link.text}\n${link.href}`)
        .join("\n\n")
    : "Nenhum link encontrado.";

  const message =
`( ͡° ͜ʖ ͡°) ──────────────────────────────==≡≡ΣΣ((( つºل͜º)つ
\n 📩 Email importante detectado no Proton.

De: ${preview.fromName} ${preview.fromEmail}
Assunto: ${preview.subject}
Data: ${preview.date}

Conteúdo:
${limitText(content, 900)}

Links:
${limitText(linksText, 700)}
`;

  await sendDiscord(limitText(message, 1990));
}

async function processEmails(page, emails) {
  for (const email of emails) {
    const preview = email.preview;

    const emailKey = `${preview.fromName}|${preview.fromEmail}|${preview.subject}|${preview.date}`;

    if (processedEmails.has(emailKey)) {
      continue;
    }

    if (!isRecentEmail(preview.date, 15)) {
  console.log("Email ignorado: fora da janela de 15 minutos.");
  processedEmails.add(emailKey);
  continue;
}

    if (!shouldAnalyzeEmail(email.text)) {
      processedEmails.add(emailKey);
      continue;
    }

    console.log("Abrindo email para análise:", emailKey);

    await openEmailByIndex(page, email.index);

    await debugOpenedEmailSelectors(page);

    const content = await readOpenedEmailContent(page);
    const links = await readOpenedEmailLinks(page);

    console.log("Conteúdo extraído:");
    console.log(content);

    const shouldSend = shouldSendAlert({
      sender: `${preview.fromName} ${preview.fromEmail}`,
      subject: preview.subject,
      content
    });

    if (!shouldSend) {
      console.log("Email ignorado: critérios insuficientes.");
      processedEmails.add(emailKey);
      await goBackToInbox(page);
      continue;
    }

    processedEmails.add(emailKey);

    await notifyOpenedEmail(preview, content, links);

    await goBackToInbox(page);

    console.log("URL depois do clique:", page.url());
  }
}

async function readOpenedEmailLinks(page) {
  const frame = await getLastEmailFrame(page);

  if (!frame) return [];

  const links = await frame.locator("a").evaluateAll(anchors =>
    anchors
      .map(a => ({
        text: (a.innerText || a.textContent || "Link").trim(),
        href: a.href || a.getAttribute("href")
      }))
      .filter(link => link.href)
  ).catch(() => []);

  return links;
}

async function checkProton(page) {
  await page.goto(PROTON_URL, {
    waitUntil: "domcontentloaded",
    timeout: 60_000
  });

  await sleep(5000);

  await debugPage(page);

  if (await isLoginPage(page)) {
    console.log("Sessão caiu. Faça login novamente.");
    await sendDiscord("⚠️ Sessão do Proton caiu. Faça login novamente.");
    process.exit(1);
  }

  const emails = await readVisibleEmails(page);

  if (emails.length === 0) {
  console.log("Inbox vazia.");
  return;
}

const latestEmail = emails[0];

if (!isRecentEmail(latestEmail.preview.date, 15)) {
  console.log("Nenhum email novo nos últimos 15 minutos.");
  return;
}

  await processEmails(page, emails);
}

function parseProtonDate(dateText = "") {
  const match = dateText.match(/(\d{1,2}):(\d{2})/);

  if (!match) return null;

  const now = new Date();
  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  const date = new Date(now);
  date.setHours(hours, minutes, 0, 0);

  return date;
}

function isRecentEmail(dateText, maxMinutes = 15) {
  const emailDate = parseProtonDate(dateText);

  if (!emailDate) return false;

  const now = new Date();
  const diffMs = now - emailDate;
  const diffMinutes = diffMs / 1000 / 60;

  return diffMinutes >= 0 && diffMinutes <= maxMinutes;
}

async function main() {
  console.log("Bot iniciado.");

  if (keywords.length === 0) {
    console.log("Nenhuma KEYWORDS configurada no .env");
  } else {
    console.log("Palavras-chave iniciais:", keywords.join(", "));
  }

  const { context, page } = await openBrowser();

  process.on("SIGINT", async () => {
    console.log("Fechando navegador...");
    await context.close();
    process.exit(0);
  });

  while (true) {
    try {
      await checkProton(page);
    } catch (error) {
      console.error("Erro ao verificar Proton:", error.message);
      await sendDiscord(`⚠️ Erro no bot Proton:\n${error.message}`);
    }

    await sleep(CHECK_INTERVAL_MS);
  }
}

main();