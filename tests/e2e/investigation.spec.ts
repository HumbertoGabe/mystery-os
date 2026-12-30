import { expect, test, type Page } from "@playwright/test";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { turnOffMiniGames } from "./without-minigames.ts";

const fixture = "fixtures/smoke-case/smoke-case.mystery";
const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const item = (page: Page, name: string) => page.getByRole("option", { name, exact: true });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

async function choose(page: Page, name: string, action: string) {
  await item(page, name).click({ button: "right" });
  await page.getByRole("menuitem", { name: action, exact: true }).click();
}

async function startCase(page: Page) {
  await page.goto("/");
  await turnOffMiniGames(page);
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await appWindow(page, "Central de casos").getByRole("button", { name: "Fechar" }).click();
  await item(page, "Documentos").dblclick();
  await expect(item(page, "leia-me.txt")).toBeVisible();
}

const report = (page: Page) => appWindow(page, "Laudo pericial");
const question = (page: Page, text: string | RegExp) =>
  report(page).getByRole("group", { name: text });

async function attach(page: Page, text: string | RegExp, evidence: string) {
  const group = question(page, text);
  await group.getByText(/Evidências anexadas/).click();
  await group.getByRole("checkbox", { name: evidence }).check();
}

async function submit(page: Page) {
  await report(page).getByRole("button", { name: "Entregar laudo" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Entregar" }).click();
}

/** The first delivery only closes the case when everything is proven. */
async function giveUp(page: Page) {
  await submit(page);
  const failed = page.getByRole("alertdialog", { name: "Laudo não confirmado" });
  await failed.getByRole("button", { name: "Desistir e ver a resolução" }).click();
  await page
    .getByRole("alertdialog", { name: "Desistir do caso" })
    .getByRole("button", { name: "Desistir e ver a resolução" })
    .click();
}

const conclusion = (page: Page) => report(page).getByRole("region", { name: "Conclusão" });

test("solves the fixture, from import to the proven ending", async ({ page }) => {
  test.setTimeout(40_000);
  await startCase(page);
  await choose(page, "leia-me.txt", "Salvar como evidência");
  await expect(page.getByRole("status")).toContainText("Evidência 1 salva");

  await choose(page, "imagem.jpg", "Extrair para a pasta do caso");
  await expect(item(page, "leia.txt")).toBeVisible();
  await item(page, "interno").dblclick();
  await item(page, "segredo.cofre").dblclick();

  const vault = appWindow(page, "segredo.cofre");
  await vault.getByLabel("Senha", { exact: true }).fill("errada");
  await vault.getByRole("button", { name: "Abrir arquivo" }).click();
  await expect(vault.getByRole("alert")).toHaveText("Essa senha não funcionou.");
  await vault.getByLabel("Senha", { exact: true }).fill("aguia 7");
  await vault.getByRole("button", { name: "Abrir arquivo" }).click();
  await expect(vault.getByText("codigo.txt foi salvo")).toBeVisible();
  await expect(vault.getByTitle("Usar esta senha")).toHaveText("aguia 7");
  await vault.getByRole("button", { name: "Fechar" }).click();

  await choose(page, "codigo.txt", "Salvar como evidência");
  await openApp(page, "Evidências");
  const evidence = appWindow(page, "Evidências");
  await evidence.getByRole("button", { name: "2. codigo.txt" }).click();
  await expect(evidence.getByText("imagem.jpg → segredo.cofre → codigo.txt")).toBeVisible();
  await expect(evidence.getByRole("region", { name: "Cadeia de custódia" })).toContainText(
    "Aberto com senha: codigo.txt",
  );
  await evidence.getByRole("button", { name: "Fechar" }).click();

  await openApp(page, "Laudo pericial");
  await report(page).getByRole("button", { name: "Conferência" }).click();
  const check = report(page).getByRole("region", { name: "Conferência" });
  await expect(check).toContainText("Quesito 1: sem resposta.");
  await question(page, /Qual opção/).getByRole("radio", { name: "Opção B" }).check();
  await expect(check).toContainText("Quesito 1: resposta sem evidência.");
  await attach(page, /Qual opção/, "1. leia-me.txt");
  await question(page, /Qual é o código/).getByLabel("Resposta").fill("ab 1234");
  await attach(page, /Qual é o código/, "2. codigo.txt");
  await expect(check).not.toContainText("Quesito 2");
  await question(page, /Qual é o código/).getByLabel(/Explicação/).fill("Estava no Cofre.");

  await page.reload();
  await expect(question(page, /Qual opção/).getByRole("radio", { name: "Opção B" })).toBeChecked();
  await expect(question(page, /Qual é o código/).getByLabel(/Explicação/)).toHaveValue(
    "Estava no Cofre.",
  );

  await giveUp(page);
  await expect(conclusion(page)).toContainText("Versão comprovada do final certo.");
  await expect(report(page).getByText("Comprovado", { exact: true })).toHaveCount(2);
  const sources = report(page).getByRole("region", { name: "Onde estava cada coisa" });
  await expect(sources).toContainText("leia.txt, em Notebook de teste. Você não salvou.");
  await expect(sources).toContainText("codigo.txt, em Notebook de teste. Sua evidência 2.");
  // The case answered to the first delivery, which was wrong.
  await expect(page.getByText("Sobre o seu laudo").first()).toBeAttached();
  await expect(report(page).getByText("Não confirmado", { exact: true })).toHaveCount(2);
});

test("the right answers without evidence reach the not proven version", async ({ page }) => {
  await startCase(page);
  await openApp(page, "Laudo pericial");
  await question(page, /Qual opção/).getByRole("radio", { name: "Opção B" }).check();
  await question(page, /Qual é o código/).getByLabel("Resposta").fill("1234");
  await giveUp(page);
  await expect(conclusion(page)).toContainText("Versão sem prova do final certo.");
  await expect(report(page).getByText("Correto, sem prova suficiente")).toHaveCount(2);
});

test("a report that fails can be tried again, and giving up tells what happened", async ({ page }) => {
  await startCase(page);
  await openApp(page, "Laudo pericial");
  await question(page, /Qual opção/).getByRole("radio", { name: "Opção A" }).check();
  await submit(page);
  const failed = page.getByRole("alertdialog", { name: "Laudo não confirmado" });
  await expect(failed).not.toContainText(/Quesito|Final/);
  await failed.getByRole("button", { name: "Tentar de novo" }).click();
  await question(page, /Qual opção/).getByRole("radio", { name: "Opção B" }).check();
  await submit(page);
  await failed.getByRole("button", { name: "Desistir e ver a resolução" }).click();
  const sure = page.getByRole("alertdialog", { name: "Desistir do caso" });
  await sure.getByRole("button", { name: "Continuar no caso" }).click();
  await expect(question(page, /Qual opção/).getByRole("radio", { name: "Opção B" })).toBeChecked();

  await giveUp(page);
  await expect(report(page).getByRole("region", { name: "Resolução" })).toContainText(
    "O código é AB-1234",
  );
  await expect(report(page).getByText("Entregas não confirmadas antes desta: 3")).toBeVisible();
  await expect(report(page).getByRole("button", { name: "Tentar de novo" })).toHaveCount(0);
});

test("a case without a resolution says so, and can be reopened after it closed", async ({ page }) => {
  const old = structuredClone(source);
  delete old.resolution;
  const buffer = Buffer.from(await buildCase(old, { kdfIterations: 1 }));
  await page.goto("/");
  await turnOffMiniGames(page);
  await openApp(page, "Central de casos");
  await page
    .getByLabel("Arquivo do caso")
    .setInputFiles({ name: "antigo.mystery", mimeType: "", buffer });
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await openApp(page, "Laudo pericial");
  await question(page, /Qual opção/).getByRole("radio", { name: "Opção A" }).check();
  await submit(page);
  await page.getByRole("button", { name: "Desistir e ver o final" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("não tem uma resolução escrita");
  await page.getByRole("button", { name: "Desistir e ver o final" }).click();
  await expect(conclusion(page)).toContainText("Final errado");
  await expect(report(page).getByRole("region", { name: "Resolução" })).toHaveCount(0);
  await openApp(page, "Quadro");
  const board = appWindow(page, "Quadro");
  await expect(board.getByRole("button", { name: "+ Pessoa" })).toBeVisible();
  await board.getByRole("button", { name: "Fechar" }).click();

  await report(page).getByRole("button", { name: "Tentar de novo" }).click();
  await expect(question(page, /Qual opção/).getByRole("radio", { name: "Opção A" })).toBeChecked();
  await expect(report(page).getByRole("navigation", { name: "Laudos" })).toContainText(
    "Caso de teste",
  );
});

test("a wrong accusation has its own ending, and the report survives a reset", async ({ page }) => {
  await startCase(page);
  await openApp(page, "Laudo pericial");
  await question(page, /Qual opção/).getByRole("radio", { name: "Opção A" }).check();
  await giveUp(page);
  await expect(conclusion(page)).toContainText("Final errado");

  await openApp(page, "Central de casos");
  await page.getByRole("button", { name: "Reiniciar" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Reiniciar" }).click();
  await expect(page.getByRole("button", { name: "Iniciar caso" })).toBeVisible();
  await page.reload();
  await expect(conclusion(page)).toContainText("Final errado");
});

for (const timezoneId of ["Asia/Tokyo", "America/Los_Angeles"]) {
  test.describe(`with the computer in ${timezoneId}`, () => {
    test.use({ timezoneId });

    test("photo and file dates stay the same", async ({ page }) => {
      await startCase(page);
      await choose(page, "foto.jpg", "Procurar data, lugar e aparelho Abrir com Metadados");
      const metadata = appWindow(page, "foto.jpg");
      await expect(metadata.getByRole("region", { name: /embutidos/ })).toContainText(
        "2026:02:27 22:41:09",
      );
      // 14:00 UTC, in the time zone of the device.
      await expect(metadata.getByRole("region", { name: "Sistema de arquivos" })).toContainText(
        "01/03/2026, 10:00 (America/Manaus)",
      );
      await metadata.getByRole("button", { name: "Salvar achado: Data original" }).click();
      await expect(page.getByRole("status")).toContainText("Achado salvo");
      await openApp(page, "Evidências");
      await expect(appWindow(page, "Evidências")).toContainText("Data original: 2026:02:27 22:41:09");
    });
  });
}

test("explains what cannot be extracted or opened", async ({ page }) => {
  await startCase(page);
  await choose(page, "leia-me.txt", "Extrair para a pasta do caso");
  await expect(page.getByRole("status")).toContainText("Não há nada para extrair");
  await choose(page, "leia-me.txt", "Tentar abrir com senha Abrir com Cofre");
  await expect(appWindow(page, "leia-me.txt")).toContainText("Este não é um arquivo protegido");
});

test("prints only the report", async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => undefined;
  });
  await startCase(page);
  await openApp(page, "Laudo pericial");
  await giveUp(page);
  await report(page).getByRole("button", { name: "Imprimir" }).click();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("navigation", { name: "Barra de tarefas" })).toBeHidden();
  await expect(page.getByRole("heading", { name: "Laudo pericial: Caso de teste" })).toBeVisible();
});

test("opening the protected file brings a device and a question", async ({ page }) => {
  await startCase(page);
  await choose(page, "imagem.jpg", "Extrair para a pasta do caso");
  await item(page, "interno").dblclick();
  await item(page, "segredo.cofre").dblclick();
  const vault = appWindow(page, "segredo.cofre");
  await vault.getByLabel("Senha", { exact: true }).fill("aguia 7");
  await vault.getByRole("button", { name: "Abrir arquivo" }).click();
  await expect(page.getByRole("status")).toContainText("Novo dispositivo");
  await expect(page.getByRole("status")).toContainText("Novo quesito no laudo");

  await page.reload();
  await expect(vault).toBeVisible();
  await openApp(page, "Central de casos");
  const center = appWindow(page, "Central de casos");
  await expect(center.getByRole("region", { name: "Novidades" })).toContainText("Aviso de teste");
  await expect(page.getByRole("status")).not.toContainText("Novo dispositivo");
  await center.getByRole("button", { name: "Pen drive de teste (Pen drive)" }).click();
  await expect(item(page, "etiqueta.txt")).toBeVisible();
  await openApp(page, "Laudo pericial");
  await expect(question(page, /etiqueta do pen drive/)).toBeVisible();
});


test("checks two questions together and decides what goes in the report", async ({ page }) => {
  await startCase(page);
  await choose(page, "leia-me.txt", "Salvar como evidência");
  await choose(page, "tabela.csv", "Salvar como evidência");
  await openApp(page, "Laudo pericial");
  const group = report(page).getByRole("region", { name: "Quesitos 1 e 2, em conjunto" });
  const check = group.getByRole("button", { name: "Conferir juntos" });
  await expect(check).toBeDisabled();
  await question(page, /Qual opção/).getByRole("radio", { name: "Opção A" }).check();
  await attach(page, /Qual opção/, "1. leia-me.txt");
  await question(page, /Qual é o código/).getByLabel("Resposta").fill("99");
  await attach(page, /Qual é o código/, "1. leia-me.txt");
  await check.click();
  await expect(group.getByRole("status")).toContainText("O conjunto não se sustenta.");
  await expect(check).toBeDisabled();
  await question(page, /Qual opção/).getByRole("radio", { name: "Opção B" }).check();
  await expect(check).toBeDisabled();
  await question(page, /Qual é o código/).getByRole("checkbox", { name: "2. tabela.csv" }).check();
  await expect(check).toBeEnabled();

  const decisions = report(page).getByRole("region", { name: "Decisões do perito" });
  await decisions.getByRole("radio", { name: "Vale a mensagem: foi" }).check();
  await question(page, /Qual é o código/).getByLabel("Resposta").fill("1234");
  await giveUp(page);
  await expect(conclusion(page)).toContainText("O laudo adotou a mensagem.");
  await expect(report(page).getByRole("region", { name: "Decisões do perito" })).toContainText(
    "Vale a mensagem: foi",
  );
});
