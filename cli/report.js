"use strict";

const fs = require("node:fs");
const { parseArgs } = require("node:util");
const { buildReport } = require("../lib/report.js");
const { render } = require("../lib/render.js");

const usage = "node cli.js report [--headers-json arquivo.json] [--cert certificado.pem] [--at AAAA-MM-DDTHH:mm:ss.sssZ] [--format text|json|markdown]";

function read(path) {
  if (path === undefined) return;
  const info = fs.lstatSync(path);
  if (!info.isFile() || info.size > 1048576) throw new Error();
  return fs.readFileSync(path);
}

function report(args) {
  try {
    const { values } = parseArgs({ args, options: {
      "headers-json": { type: "string" }, cert: { type: "string" },
      at: { type: "string" }, format: { type: "string", default: "text" },
      help: { type: "boolean" }
    } });
    if (values.help) {
      console.log(usage);
      return 0;
    }
    if (!["text", "json", "markdown"].includes(values.format)) throw new Error();
    const result = buildReport({
      headers: read(values["headers-json"]), certificate: read(values.cert), at: values.at
    });
    console.log(render(result, values.format));
    return 0;
  } catch {
    console.error("Confira as opções, o JSON de headers v1 ou o certificado PEM único. Limite de 1 MiB por arquivo.\n" + usage);
    return 1;
  }
}

module.exports = { report };
