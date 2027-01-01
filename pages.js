"use strict";
const { mkdir, copyFile, writeFile } = require("node:fs/promises");
const { reviewSite } = require("./site.js");

async function build() {
  await mkdir("public", { recursive: true });
  for (const name of ["index.html", "favicon.svg", "style.css", "ui.js", "audit.js"]) {
    await copyFile(name, "public/" + name);
  }
  const url = "https://loja.brunnojob.tech/";
  const report = await reviewSite(url).catch(() => ({
    url, checkedAt: new Date().toISOString(), error: "Não foi possível confirmar a resposta HTTPS da loja nesta verificação."
  }));
  await writeFile("public/review.json", JSON.stringify(report));
  if (report.error) console.warn("::warning::" + report.error);
}

build().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
