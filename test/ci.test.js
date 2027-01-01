"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { writeFileSync, mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { rootCertificates } = require("node:tls");
const { buildReport } = require("../lib/report.js");
const { parseReport, sampleReport } = require("../lib/model.js");
const { standalone } = require("../lib/render.js");

const at = "2026-01-01T00:00:00.000Z";

function fixture(...alerts) {
  const checks = ["WEB01", "WEB02", "WEB03", "WEB04", "WEB05"].map((id, i) => {
    const ok = !alerts.includes(i);
    return { id, ok, priority: ok ? "ok" : i < 2 ? "high" : "review" };
  });
  const high = checks.filter(c => c.priority === "high").length;
  const headers = JSON.stringify({ version: 1, checks, total: 5, alerts: alerts.length, high });
  return buildReport({ headers, at });
}

function files(t, ...reports) {
  const dir = mkdtempSync(join(tmpdir(), "failuretools-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return reports.map((report, i) => {
    const path = join(dir, "report " + i + ".json");
    writeFileSync(path, JSON.stringify(report));
    return path;
  });
}

function run(...args) {
  return spawnSync(process.execPath, ["bin/failuretools.js", ...args], { encoding: "utf8" });
}

test("diff distinguishes new, fixed and persistent checks by ID", t => {
  const paths = files(t, fixture(0, 1), fixture(1, 3));
  const result = run("--diff", ...paths, "--format", "json", "--fail-on", "high");
  assert.equal(result.status, 2);
  const data = JSON.parse(result.stdout);
  assert.deepEqual([data.new, data.fixed, data.persistent].map(list => list.map(c => c.id)),
    [["WEB04"], ["WEB01"], ["WEB02"]]);
  assert.match(run("report", "--diff", ...paths, "--format", "markdown").stdout, /## Corrigidos · 1/);
});

test("thresholds include current findings only and preserve stdout", t => {
  const [old, current, clean] = files(t, fixture(0), fixture(3), fixture());
  assert.equal(run("--diff", old, current, "--fail-on", "high").status, 0);
  assert.equal(run("--input", current, "--fail-on", "review").status, 2);
  assert.equal(run("--input", clean, "--fail-on", "review").status, 0);
  assert.equal(run("--input", old).status, 0);
});

test("SARIF links current evidence and keeps fixed checks out of results", t => {
  const paths = files(t, fixture(0, 1), fixture(1, 4));
  const result = run("--diff", ...paths, "--format", "sarif", "--fail-on", "high");
  assert.equal(result.status, 2);
  const data = JSON.parse(result.stdout);
  assert.equal(data.version, "2.1.0");
  const [scan] = data.runs;
  assert.deepEqual(scan.properties.fixedRuleIds, ["WEB01"]);
  assert.deepEqual(scan.results.map(r => [r.ruleId, r.level, r.baselineState]),
    [["WEB02", "warning", "unchanged"], ["WEB05", "note", "new"]]);
  assert.equal(scan.results[0].locations[0].physicalLocation.artifactLocation.uri, "report%201.json");
  assert.deepEqual(scan.tool.driver.rules.map(r => r.id), ["WEB02", "WEB05"]);
});

test("invalid comparisons and sample data never reach CI output", t => {
  const [file, demo, cert] = files(t, fixture(), sampleReport(),
    buildReport({ certificate: rootCertificates[0], at: "1900-01-01T00:00:00.000Z" }));
  for (const args of [["--diff", file], ["--diff", file, cert], ["--input", demo],
    ["--input", file, "--fail-on", "invalid"], ["--diff", file, file, "--cert", cert]]) {
    const result = run(...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
  }
  const result = run("--input", cert, "--format", "sarif", "--fail-on", "high");
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).runs[0].results[0].ruleId, "CERT01");
});

test("offline HTML preserves example labels, language, scope and literal text", () => {
  const report = parseReport(JSON.stringify(sampleReport()));
  assert.equal(report.headers.alerts, 2);
  report.scope = "<b>literal</b>";
  const html = standalone(report);
  assert.match(html, /Exemplo fictício/);
  assert.match(html, /&lt;b&gt;literal&lt;\/b&gt;/);
  assert.doesNotMatch(html, /<script|<link|<img/i);
  const single = standalone(report, "en", "WEB02");
  assert.match(single, /Fictional example/);
  assert.match(single, /WEB02/);
  assert.doesNotMatch(single, /WEB01|WEB03|notAfter/);
});
