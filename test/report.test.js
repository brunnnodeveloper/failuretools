"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { rootCertificates } = require("node:tls");
const { spawnSync } = require("node:child_process");
const { buildReport } = require("../lib/report.js");
const { render } = require("../lib/render.js");

const at = "2026-01-01T00:00:00.000Z";
const certificate = rootCertificates[0];
const input = {
  version: 1, total: 5, alerts: 1, high: 1,
  checks: ["WEB01", "WEB02", "WEB03", "WEB04", "WEB05"].map((id, i) => ({
    id, ok: i !== 0, priority: i === 0 ? "alta" : "ok"
  }))
};

function imported(data) {
  return buildReport({ headers: Buffer.from(JSON.stringify(data)), at });
}

test("points to source fields without inventing severity", () => {
  const report = imported(input);
  const first = report.headers.checks[0];
  assert.deepEqual(first.evidence, { pointer: "/checks/0/ok", value: false });
  assert.equal(first.severity, null);
  assert.equal(report.headers.checks[1].guidance, null);
  assert.equal(report.certificate, null);
  assert.deepEqual(JSON.parse(render(report, "json")), report);
  assert.match(render(report, "markdown"), /~~~nginx/);
  assert.equal(render(imported(input), "text"), render(report, "text"));
});

test("does not propagate untrusted free text or unknown fields", () => {
  const data = structuredClone(input);
  data.checks[0].title = "<script>PRIVATE</script>";
  data.url = "https://example.org/?key=PRIVATE";
  for (const format of ["markdown", "text", "json"]) assert.doesNotMatch(render(imported(data), format), /PRIVATE/);
});

test("rejects inconsistent counts, duplicate IDs, demo and missing data", () => {
  for (const change of [{ alerts: 4 }, { high: 0 }, { source: "Sample report" }, { source: "Exemplo fictício" },
    { checks: Array(5).fill(input.checks[0]) }, { checks: [] }, { version: 2 }]) {
    assert.throws(() => imported({ ...input, ...change }));
  }
  assert.throws(() => buildReport({ at }));
});

test("certificate dates are inclusive and independent from HTTP data", () => {
  const { notBefore, notAfter } = buildReport({ certificate, at }).certificate;
  for (const boundary of [notBefore, notAfter]) {
    assert.equal(buildReport({ certificate, at: boundary }).certificate.withinValidityPeriod, true);
  }
  for (const time of [Date.parse(notBefore) - 1, Date.parse(notAfter) + 1]) {
    assert.equal(buildReport({ certificate, at: new Date(time).toISOString() }).certificate.withinValidityPeriod, false);
  }
  const report = buildReport({ certificate, headers: JSON.stringify(input), at });
  assert.match(render(report, "markdown"), /X.509/);
  assert.equal(report.headers.high, 1);
});

test("rejects mixed PEM input, malformed data and ambiguous dates", () => {
  for (const value of ["invalid", certificate + "\n" + certificate, certificate + "\nPRIVATE"]) {
    assert.throws(() => buildReport({ certificate: value, at }));
  }
  assert.throws(() => buildReport({ certificate, at: "2026-01-01" }));
});

test("CLI emits stable JSON and keeps failures off stdout", t => {
  const fs = require("node:fs");
  const { join } = require("node:path");
  const dir = fs.mkdtempSync(join(require("node:os").tmpdir(), "ft-report-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "input.json");
  const run = (...args) => spawnSync(process.execPath, ["cli.js", "report", "--headers-json", file, "--at", at, ...args], { encoding: "utf8" });
  fs.writeFileSync(file, JSON.stringify(input));
  const result = run("--format", "json");
  assert.equal(result.status, 0);
  assert.deepEqual(JSON.parse(result.stdout), imported(input));
  assert.equal(run("--format", "html").status, 1);
  for (const text of ["PRIVATE", "x".repeat(1048577)]) {
    fs.writeFileSync(file, text);
    const failure = run();
    assert.equal(failure.status, 1);
    assert.equal(failure.stdout, "");
    assert.doesNotMatch(failure.stderr, /PRIVATE/);
  }
});
