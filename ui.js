"use strict";
const byId = id => document.getElementById(id);
let current;

function reset() {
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
