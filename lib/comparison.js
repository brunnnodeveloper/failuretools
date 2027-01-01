"use strict";

const { requireValid } = require("./model.js");

function findings(report) {
  const items = (report.headers?.checks ?? []).filter(check => !check.evidence.value)
    .map(({ id, control, priority, evidence }) => ({ id, control, priority, evidence }));
  if (report.certificate?.withinValidityPeriod === false) {
    items.push({
      id: "CERT01", control: "X.509 · Fora do período de validade", priority: "high",
      evidence: { pointer: "/certificate/withinValidityPeriod", value: false }
    });
  }
  return items;
}

function compare(baseline, current) {
  requireValid(Boolean(baseline.headers) === Boolean(current.headers) &&
    Boolean(baseline.certificate) === Boolean(current.certificate));
  const before = findings(baseline);
  const after = findings(current);
  const has = (list, item) => list.some(other => other.id === item.id);
  return {
    schema: "failuretools.diff/1",
    baselineAt: baseline.evaluatedAt, currentAt: current.evaluatedAt,
    new: after.filter(item => !has(before, item)),
    fixed: before.filter(item => !has(after, item)),
    persistent: after.filter(item => has(before, item))
  };
}

function renderDiff(diff, format) {
  if (format === "json") return JSON.stringify(diff, null, 2);
  const md = format === "markdown";
  const lines = [(md ? "# " : "") + "FailureTools · " + diff.baselineAt + " → " + diff.currentAt];
  for (const [key, title] of [["new", "Novos"], ["fixed", "Corrigidos"], ["persistent", "Persistentes"]]) {
    lines.push("", (md ? "## " : "") + title + " · " + diff[key].length, "");
    for (const item of diff[key]) lines.push("- " + item.id + " · " + item.control + " · " + item.priority);
  }
  return lines.join("\n").trim();
}

module.exports = { compare, findings, renderDiff };
