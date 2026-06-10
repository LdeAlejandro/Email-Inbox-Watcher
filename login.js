import { chromium } from "playwright";

const PROTON_URL = "https://mail.proton.me/u/1/inbox";

const context = await chromium.launchPersistentContext("./proton-session", {
  headless: false
});

const page = await context.newPage();

await page.goto(PROTON_URL, {
  waitUntil: "domcontentloaded"
});

console.log("Abra http://localhost:6080/vnc.html no navegador.");
console.log("Clique em Connect e faça login no Proton.");
console.log("Quando a inbox abrir, pare este container com Ctrl+C.");

process.on("SIGINT", async () => {
  console.log("Salvando sessão...");
  await context.close();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  console.log("Salvando sessão...");
  await context.close();
  process.exit(0);
});

setInterval(async () => {
  console.log("URL atual:", page.url());
  console.log("Título:", await page.title().catch(() => ""));
}, 10000);