"use strict";

const fs = require("node:fs");
const { parseArgs } = require("node:util");
const { buildReport } = require("../lib/report.js");
const { parseReport, requireValid } = require("../lib/model.js");
const { render } = require("../lib/render.js");
const { compare, findings, renderDiff } = require("../lib/comparison.js");
const { sarif } = require("../lib/sarif.js");

const usage = [
  "failuretools report [--headers-json arquivo.json] [--cert certificado.pem] [--at AAAA-MM-DDTHH:mm:ss.sssZ]",
  "failuretools --input report.json",
  "failuretools --diff baseline.json current.json",
  "Opções: [--format text|json|markdown|sarif] [--fail-on high|review]"
].join("\n");

function read(path) {
  if (path === undefined) return;
  const info = fs.lstatSync(path);
  requireValid(info.isFile() && info.size <= 1048576);
  return fs.readFileSync(path);
}

function load(path) {
  const report = parseReport(read(path).toString("utf8"));
  requireValid(!report.sample);
  return report;
}

function report(args) {
  try {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
      "headers-json": { type: "string" }, cert: { type: "string" },
      at: { type: "string" }, format: { type: "string", default: "text" },
      diff: { type: "string" }, input: { type: "string" },
      "fail-on": { type: "string" }, help: { type: "boolean" }
    } });
    if (values.help) {
      console.log(usage);
      return 0;
    }
    const { format, diff, input, cert, at, "headers-json": headers, "fail-on": threshold } = values;
    requireValid(["text", "json", "markdown", "sarif"].includes(format));
    requireValid([undefined, "high", "review"].includes(threshold));
    requireValid(positionals.length === (diff === undefined ? 0 : 1));
    requireValid(diff === undefined || input === undefined);
    const file = input ?? positionals[0];
    if (file !== undefined) requireValid([headers, cert, at].every(value => value === undefined));
    const current = file !== undefined ? load(file) : buildReport({ headers: read(headers), certificate: read(cert), at });
    const changes = diff === undefined ? null : compare(load(diff), current);
    const items = findings(current);
    if (format === "sarif") console.log(sarif(items, changes, { headers: file ?? headers, cert: file ?? cert }));
    else console.log(changes ? renderDiff(changes, format) : render(current, format));
    return threshold && items.some(item => threshold === "review" || item.priority === threshold) ? 2 : 0;
  } catch {
    console.error("Confira as opções, os arquivos e as seções comparadas. Limite de 1 MiB por arquivo.\n" + usage);
    return 1;
  }
}

module.exports = { report };
