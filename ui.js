"use strict";
const byId = id => document.getElementById(id);
let current;
let generation = 0;

function reset() {
  generation++;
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

function show(source, analyze) {
  generation++;
  try {
    const result = analyze();
    reset();
    current = { source, ...result };
    byId("status").textContent = source + " · " + result.total + " verificações concluídas";
    byId("title").textContent = result.alerts + " alerta(s) · " + result.high + " de prioridade alta";
    for (const level of ["alta", "revisão", "ok"]) {
      for (const check of result.checks.filter(item => item.priority === level)) {
        const row = document.createElement("article");
        row.className = level;
        row.append(element("b", check.id + " / " + level.toUpperCase()), element("h3", check.title));
        if (check.fix) row.append(element("p", check.fix));
        byId("list").append(row);
      }
    }
    byId("report").hidden = false;
    byId("status").scrollIntoView({ block: "start" });
  } catch (error) {
    current = null;
    byId("report").hidden = true;
    byId("status").textContent = error.message;
  }
}

byId("project").onclick = () => select(true);
byId("site").onclick = () => select(false);
byId("pick").onclick = () => byId("files").click();
byId("files").onchange = event => {
  const paths = Array.from(event.target.files, file => file.webkitRelativePath.split("/").slice(1).join("/"));
  show("Projeto", () => FailureTools.project(paths));
};
byId("check").onclick = () => show("Site HTTPS", () => FailureTools.headers(byId("response").value));
byId("demo").onclick = () => show("Exemplo fictício", () => byId("web").hidden
  ? FailureTools.project(["package.json", ".gitignore", "Dockerfile"])
  : FailureTools.headers("Content-Type: text/html\nX-Content-Type-Options: nosniff"));
byId("clear").onclick = reset;
byId("export").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(current, null, 2)], { type: "application/json" }));
  link.download = "failuretools.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

const pages = location.origin === "https://brunnnodeveloper.github.io";
const online = pages || location.origin === "http://127.0.0.1:8787";
if (pages) {
  byId("analyze").textContent = "Ver última análise";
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
  byId("status").textContent = pages ? "Carregando o relatório…" : "Consultando a loja por HTTPS…";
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
    const when = new Date(result.checkedAt).toLocaleString("pt-BR");
    if (result.error) {
      byId("status").textContent = result.error + (pages ? " Última tentativa em " + when : "");
      return;
    }
    if (!response.ok) {
      byId("status").textContent = "Consulta indisponível.";
      return;
    }
    const stale = pages && Date.now() - Date.parse(result.checkedAt) > 8 * 3600000;
    show(result.url + " · HTTP " + result.status + " · " + when + (stale ? " · Relatório antigo" : ""), () => result);
  } catch {
    if (requestId === generation) byId("status").textContent = pages ? "Relatório indisponível. Tente novamente mais tarde." : "Verifique o servidor local e tente novamente.";
  } finally {
    byId("analyze").disabled = false;
  }
};
