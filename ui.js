"use strict";
const byId = id => document.getElementById(id);
let current;
let generation = 0;

function reset() {
  generation++;
  notice = null;
  current = null;
  byId("report").hidden = true;
  byId("list").replaceChildren();
  byId("status").textContent = "";
  byId("files").value = "";
  byId("response").value = "";
}

function select(project) {
  reset();
  byId("folder").hidden = !project;
  byId("web").hidden = project;
  byId("project").setAttribute("aria-pressed", String(project));
  byId("site").setAttribute("aria-pressed", String(!project));
}

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

const englishChecks = {
  PR01: ["Security policy", "List supported versions and a private reporting channel in SECURITY.md."],
  PR02: ["Git exclusions", "Review local exclusions and list private and generated files in .gitignore."],
  PR03: ["Separate local environment settings", "Keep local environment files out of version control. Their presence in a folder does not prove they were published."],
  PR04: ["Automated updates", "Confirm how dependencies are updated. Central configuration may live outside this folder."],
  JS01: ["Recorded dependency versions", "For applications, generate and commit the lockfile for your team’s package manager."],
  DK01: ["Docker build exclusions", "Use .dockerignore to keep unnecessary local data out of the build context."],
  WEB01: ["Browser HTTPS enforcement", "Once HTTPS works across the domain, roll out Strict-Transport-Security gradually with a positive max-age."],
  WEB02: ["Content policy for scripts", "Set Content-Security-Policy with script-src or default-src. Test allowed sources in staging before enforcement."],
  WEB03: ["MIME sniffing protection", "Send X-Content-Type-Options: nosniff and check the content type of each resource."],
  WEB04: ["Explicit referrer policy", "Choose an appropriate Referrer-Policy such as strict-origin-when-cross-origin."],
  WEB05: ["Frame embedding policy", "Use frame-ancestors in the content security policy to specify which origins may embed the page."]
};

const errors = new Map([
  ["A pasta está vazia ou não há arquivos acessíveis.", "The folder is empty or no files are accessible."],
  ["Use até 65.536 caracteres.", "Use up to 65,536 characters."],
  ["Cole só os cabeçalhos de uma resposta, um por linha.", "Paste only the headers from one response, one per line."],
  ["Há controles repetidos. Revise a resposta antes de continuar.", "Duplicate headers found. Review the response before continuing."],
  ["Faltam cabeçalhos para avaliar.", "No headers to check."],
  ["Use a URL autorizada https://loja.brunnojob.tech/", "Use the authorized URL https://loja.brunnojob.tech/"],
  ["Falha na conexão HTTPS. Verifique a rede e o certificado da loja.", "HTTPS connection failed. Check your network and the store certificate."],
  ["A resposta da loja não é uma página HTML.", "The store did not return an HTML page."],
  ["Entrada inválida.", "Invalid input."],
  ["Não foi possível confirmar a resposta HTTPS da loja nesta verificação.", "The store’s HTTPS response could not be confirmed during this check."]
]);

const labels = [...document.querySelectorAll("[data-en]")].map(node => [node, node.textContent]);
const sourceLabels = {
  project: ["Projeto", "Project"],
  headers: ["Site HTTPS", "HTTPS site"],
  demo: ["Exemplo fictício", "Sample report"]
};
const priorities = { alta: "high", revisão: "review", ok: "ok" };
let language;
let notice;

function preference(key, options, fallback) {
  let value;
  try { value = localStorage.getItem("failuretools." + key); } catch {}
  return options.includes(value) ? value : fallback;
}

function choose(key, value, apply) {
  apply(value);
  try { localStorage.setItem("failuretools." + key, value); } catch {}
}

function t(pt, en) {
  return language === "en" ? en : pt;
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const label = theme === "dark" ? t("Usar tema claro", "Use light mode") : t("Usar tema escuro", "Use dark mode");
  byId("themeLabel").textContent = theme === "dark" ? t("Modo claro", "Light mode") : t("Modo escuro", "Dark mode");
  byId("theme").title = label;
  byId("theme").setAttribute("aria-label", label);
}

function setLanguage(value) {
  language = value;
  document.documentElement.lang = t("pt-BR", "en");
  for (const [node, pt] of labels) node.textContent = t(pt, node.dataset.en);
  for (const id of ["pt", "en"]) byId(id).setAttribute("aria-pressed", id === language);
  byId("analyze").textContent = pages ? t("Ver última análise", "View latest report") : t("Analisar URL", "Analyze URL");
  setTheme(document.documentElement.dataset.theme);
  render();
}

function dateText(time) {
  return new Date(time).toLocaleString(document.documentElement.lang);
}

function failure(message, time) {
  const code = /^A loja retornou HTTP (\d{3})/.exec(message)?.[1];
  const fallback = pages ? t("Relatório indisponível. Tente novamente mais tarde.", "Report unavailable. Try again later.")
    : t("Não foi possível concluir a análise. Confira os dados ou o servidor local.", "Review failed. Check your input or local server.");
  const reason = code ? t(message, "The store returned HTTP " + code + ". Review canceled.")
    : errors.has(message) ? t(message, errors.get(message)) : fallback;
  return reason + (time ? t(" Última tentativa em ", " Last attempt on ") + dateText(time) : "");
}

function localizedReport() {
  const { source, result } = current;
  const stale = pages && Date.now() - Date.parse(result.checkedAt) > 8 * 3600000;
  const name = source === "url"
    ? result.url + " · HTTP " + result.status + " · " + dateText(result.checkedAt) + (stale ? t(" · Relatório antigo", " · Outdated report") : "")
    : t(...sourceLabels[source]);
  const checks = result.checks.map(check => {
    if (language === "pt") return check;
    const [title, fix] = englishChecks[check.id] || [check.id, "Review this setting."];
    return { ...check, title, fix: check.fix ? fix : "", priority: priorities[check.priority] };
  });
  return { source: name, ...result, checks };
}

function render() {
  byId("list").replaceChildren();
  byId("report").hidden = !current;
  byId("status").textContent = notice ? notice() : "";
  if (!current) return;
  const report = localizedReport();
  byId("status").textContent = report.source + " · " + report.total + t(" verificações concluídas", " checks completed");
  const plural = report.alerts === 1 ? "" : "s";
  byId("title").textContent = report.alerts + t(" alerta", " alert") + plural + " · " + report.high + t(" de prioridade alta", " high priority");
  for (const level of Object.keys(priorities)) {
    for (const check of report.checks.filter(item => item.priority === t(level, priorities[level]))) {
      const row = document.createElement("article");
      row.className = level;
      row.append(element("b", check.id + " / " + check.priority.toUpperCase()), element("h3", check.title));
      if (check.fix) row.append(element("p", check.fix));
      byId("list").append(row);
    }
  }
}

function show(source, analyze) {
  try {
    const result = analyze();
    reset();
    current = { source, result };
  } catch (error) {
    current = null;
    notice = () => failure(error.message);
  }
  render();
  byId("status").scrollIntoView({ block: "start" });
}

byId("project").onclick = () => select(true);
byId("site").onclick = () => select(false);
byId("pick").onclick = () => byId("files").click();
byId("files").onchange = event => {
  const paths = Array.from(event.target.files, file => file.webkitRelativePath.split("/").slice(1).join("/"));
  show("project", () => FailureTools.project(paths));
};
byId("check").onclick = () => show("headers", () => FailureTools.headers(byId("response").value));
byId("demo").onclick = () => show("demo", () => byId("web").hidden
  ? FailureTools.project(["package.json", ".gitignore", "Dockerfile"])
  : FailureTools.headers("Content-Type: text/html\nX-Content-Type-Options: nosniff"));
byId("clear").onclick = reset;
byId("export").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(localizedReport(), null, 2)], { type: "application/json" }));
  link.download = "failuretools.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

const pages = ["https://brunnnodeveloper.github.io", "https://security.brunnodev.store"].includes(location.origin);
const online = pages || location.origin === "http://127.0.0.1:8787";
if (pages) {
  byId("schedule").hidden = false;
  byId("url").readOnly = true;
}
byId("localHelp").hidden = online;
byId("analyze").disabled = !online;
if (online) select(false);

byId("url").oninput = reset;
byId("url").onkeydown = event => {
  if (event.key === "Enter") byId("analyze").click();
};
byId("analyze").onclick = async () => {
  reset();
  const requestId = generation;
  const url = byId("url").value.trim();
  notice = () => pages ? t("Carregando o relatório…", "Loading report…") : t("Consultando a loja por HTTPS…", "Contacting the store over HTTPS…");
  render();
  byId("analyze").disabled = true;
  try {
    const response = pages
      ? await fetch("./review.json", { cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(15000) })
      : await fetch("/review", {
      method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }), signal: AbortSignal.timeout(15000)
    });
    const result = await response.json();
    if (requestId !== generation) return;
    if (result.error || !response.ok || !Array.isArray(result.checks)) {
      notice = () => failure(result.error, result.checkedAt);
      render();
      return;
    }
    show("url", () => result);
  } catch {
    if (requestId === generation) {
      notice = () => failure();
      render();
    }
  } finally {
    byId("analyze").disabled = false;
  }
};

const systemTheme = matchMedia("(prefers-color-scheme: dark)");
const themePreference = () => preference("theme", ["light", "dark"], systemTheme.matches ? "dark" : "light");
setTheme(themePreference());
setLanguage(preference("language", ["pt", "en"], navigator.language.startsWith("pt") ? "pt" : "en"));
systemTheme.onchange = () => setTheme(themePreference());
for (const id of ["pt", "en"]) byId(id).onclick = () => choose("language", id, setLanguage);
byId("theme").onclick = () => choose("theme", document.documentElement.dataset.theme === "dark" ? "light" : "dark", setTheme);
