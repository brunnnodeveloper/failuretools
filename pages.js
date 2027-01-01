"use strict";
const { mkdir, readFile, writeFile } = require("node:fs/promises");
const { createHash } = require("node:crypto");
const { reviewSite } = require("./site.js");

async function publishInterface(destination) {
  await mkdir(destination, { recursive: true });
  await mkdir(destination + "/lib", { recursive: true });
  let html = await readFile("index.html", "utf8");
  for (const name of ["favicon.svg", "style.css", "ui.js", "audit.js", "lib/model.js", "lib/render.js", "lib/disclosure.js"]) {
    const content = await readFile(name);
    const version = createHash("sha256").update(content).digest("hex").slice(0, 16);
    html = html.replaceAll(`"${name}"`, `"${name}?v=${version}"`);
    await writeFile(destination + "/" + name, content);
  }
  await writeFile(destination + "/index.html", html);
}

async function build() {
  await publishInterface("public");
  const url = "https://loja.brunnojob.tech/";
  const report = await reviewSite(url).catch(() => ({
    url, checkedAt: new Date().toISOString(), error: "Não foi possível confirmar a resposta HTTPS da loja nesta verificação."
  }));
  await writeFile("public/review.json", JSON.stringify(report));
  if (report.error) console.warn("::warning::" + report.error);
}

if (require.main === module) build().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

module.exports = { publishInterface };
