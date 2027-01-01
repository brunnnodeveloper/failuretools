"use strict";

const labels = { high: "Alta", review: "Revisão", ok: "OK" };

function render(report, format) {
  if (format === "json") return JSON.stringify(report, null, 2);
  const md = format === "markdown";
  const lines = [];
  const heading = (level, title) => lines.push("", (md ? "#".repeat(level) + " " : "") + title, "");
  heading(1, "FailureTools · " + report.evaluatedAt);
  lines.push(report.scope);
  const { headers, certificate } = report;
  if (headers) {
    heading(2, headers.source + " · HTTP");
    lines.push("SHA-256 do arquivo · " + headers.sha256, "",
      "Data declarada · " + (headers.checkedAt ?? "Não informada"), "",
      "Alertas · " + headers.alerts + " de " + headers.checks.length + " · Prioridade alta · " + headers.high,
      "", "Severidade não informada. Revise os exemplos Nginx em homologação e preserve as diretivas existentes.");
    for (const check of headers.checks) {
      heading(3, check.id + " · " + check.control + " · " + labels[check.priority]);
      lines.push(check.evidence.pointer + " = " + check.evidence.value, "", check.purpose);
      if (check.guidance) {
        lines.push("", check.guidance.action, "");
        if (md) lines.push("~~~nginx");
        lines.push(check.guidance.nginx);
        if (md) lines.push("~~~");
      }
      lines.push("", check.reference);
    }
  }
  if (certificate) {
    heading(2, "Certificado X.509 · PEM local");
    lines.push("SHA-256 · " + certificate.fingerprint256, "",
      "Início · " + certificate.notBefore, "", "Fim · " + certificate.notAfter, "",
      certificate.withinValidityPeriod ? "Dentro do período de validade." : "Fora do período de validade.",
      "", certificate.reference);
  }
  return lines.join("\n").trim();
}

module.exports = { render };
