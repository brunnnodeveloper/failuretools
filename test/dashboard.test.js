"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { rootCertificates } = require("node:tls");
const { buildReport } = require("../lib/report.js");
const { parseReport, remainingDays, filtered } = require("../lib/model.js");
const { render } = require("../lib/render.js");
const { disclosure } = require("../lib/disclosure.js");

const at = "2026-01-01T00:00:00.000Z";
function fixture() {
  const checks = ["WEB01", "WEB02", "WEB03", "WEB04", "WEB05"].map((id, index) => ({
    id, ok: index === 4, priority: ["high", "high", "review", "review", "ok"][index]
  }));
  const headers = JSON.stringify({ version: 1, total: 5, high: 2, alerts: 4, checkedAt: at, checks });
  return buildReport({ headers, at });
}

test("rebuilds trusted snippets for older reports and discards arbitrary text", () => {
  const input = fixture();
  input.headers.checks[0].guidance = { nginx: "untrusted" };
  input.headers.checks[2].reference = "untrusted";
  input.scope = "untrusted";
  assert.deepEqual(parseReport(JSON.stringify(input)), fixture());
});

test("renders matching header values for all four platforms", () => {
  const report = fixture();
  const guidance = report.headers.checks[2].guidance;
  assert.equal(guidance.nginx, 'add_header X-Content-Type-Options "nosniff" always;');
  assert.equal(guidance.apache, 'Header always set X-Content-Type-Options "nosniff"');
  assert.equal(guidance.express, 'res.setHeader("X-Content-Type-Options", "nosniff");');
  assert.equal(guidance.headers, "X-Content-Type-Options: nosniff");
  const markdown = render(report, "markdown", "en", "WEB03");
  for (const key of ["nginx", "apache", "express", "headers"]) assert.ok(markdown.includes(guidance[key]));
  assert.doesNotMatch(markdown, /WEB01|WEB02|WEB04|WEB05/);
  assert.equal(report.headers.checks[4].guidance, null);
});

test("combines priority and status without changing the report", () => {
  const report = fixture();
  assert.equal(filtered(report, "high", "alert").length, 2);
  assert.equal(filtered(report, "review", "ok").length, 0);
  assert.equal(filtered(report, "", "ok").length, 1);
  assert.equal(filtered(report).length, 5);
});

test("rejects invalid schema, oversized payload, altered pointers and counters", () => {
  const report = fixture();
  assert.throws(() => parseReport(" ".repeat(1048577)));
  assert.throws(() => parseReport("{}"));
  report.headers.alerts = 3;
  assert.throws(() => parseReport(JSON.stringify(report)));
  report.headers.alerts = 4;
  report.headers.checks[0].evidence.pointer = "/other";
  assert.throws(() => parseReport(JSON.stringify(report)));
});

test("certificate-only imports use assessment time and reject inconsistent dates", () => {
  const certificate = rootCertificates[0];
  const end = Date.parse(buildReport({ certificate, at }).certificate.notAfter);
  const report = buildReport({ certificate, at: new Date(end - 2.5 * 86400000).toISOString() });
  assert.equal(remainingDays(parseReport(JSON.stringify(report))), 2);
  assert.ok(disclosure(report).includes(report.certificate.fingerprint256));
  report.certificate.withinValidityPeriod = false;
  assert.throws(() => parseReport(JSON.stringify(report)));
});

test("private draft lists evidence and dates without claiming impact", () => {
  const report = fixture();
  const draft = disclosure(report);
  assert.ok(draft.includes(at));
  assert.ok(draft.includes(report.headers.sha256));
  assert.match(draft, /WEB03.*\/checks\/2\/ok = false/);
  assert.doesNotMatch(draft, /WEB05/);
  assert.match(disclosure(report, "en"), /Impact has not been confirmed/);
});
