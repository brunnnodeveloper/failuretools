"use strict";
const fs = require("node:fs");
const audit = require("./audit.js");

function names(root) {
  const paths = [];
  if (fs.lstatSync(root).isSymbolicLink()) throw new Error();
  for (const dir of ["", ".github", "docs"]) {
    const path = dir ? root + "/" + dir : root;
    if (dir) {
      const info = fs.lstatSync(path, { throwIfNoEntry: false });
      if (!info || !info.isDirectory()) continue;
    }
    for (const item of fs.readdirSync(path, { withFileTypes: true })) {
      if (item.isFile()) paths.push(dir ? dir + "/" + item.name : item.name);
    }
  }
  return paths;
}

async function readHeaders() {
  let text = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) {
    text += chunk;
    if (text.length > 65536) throw new Error();
  }
  return text;
}

async function run() {
  const [mode, ...args] = process.argv.slice(2);
  if (mode === "report") return require("./cli/report.js").report(args);
  if (mode?.startsWith("--")) return require("./cli/report.js").report([mode, ...args]);
  const json = args.at(-1) === "--json";
  if (json) args.pop();
  let report;
  if (mode === "projeto" && args.length === 1) report = audit.project(names(args[0]));
  else if (mode === "site" && args.length === 1) {
    try {
      report = await require("./site.js").reviewSite(args[0]);
    } catch (error) {
      console.error(error.message);
      return 1;
    }
  }
  else if (mode === "site" && !args.length) report = audit.headers(await readHeaders());
  else {
    console.error("node cli.js projeto PASTA [--json]  |  node cli.js site [URL] [--json]");
    return 1;
  }
  if (json) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(report.alerts + " alerta(s) em " + report.total + " verificações.");
    for (const item of report.checks.filter(c => !c.ok))
      console.log("[" + item.priority + "] " + item.id + " " + item.title + " — " + item.fix);
  }
  return report.high ? 2 : 0;
}

run().then(code => { process.exitCode = code; }).catch(() => {
  console.error("Entrada inválida ou inacessível. Confira a pasta ou os cabeçalhos.");
  process.exitCode = 1;
});
