"use strict";

const platforms = [
  ["nginx", "Nginx", "nginx"], ["apache", "Apache · mod_headers", "apache"],
  ["express", "Express · Node.js", "js"], ["headers", "Cloudflare / HTTP", "http"]
];

const priorityLabels = { high: "Alta", review: "Revisão", ok: "OK" };

const englishScope = "Local data only. Raw headers are unavailable. Alerts do not establish cause or impact. The certificate is independent of the HTTP report. Trust chain, hostname and TLS connection were not checked.";
const descriptions = {
  WEB01: ["Keeps future visits on HTTPS.", "Confirm HTTPS support and roll out HSTS gradually."],
  WEB02: ["Limits permitted script sources.", "Test in report-only mode before enforcement. Adjust sources for your app."],
  WEB03: ["Prevents scripts and styles from being interpreted with incompatible types.", "Check MIME types before enabling nosniff."],
  WEB04: ["Controls how much of the referring URL is shared.", "Choose a policy compatible with your navigation flows."],
  WEB05: ["Restricts which pages can embed content.", "Check integrations and adjust frame-ancestors in the existing policy."]
};

function renderReport(report, format, language = "pt", onlyId) {
  const en = language === "en";
  const labels = en ? { high: "High", review: "Review", ok: "OK" } : priorityLabels;
  if (format === "json") return JSON.stringify(report, null, 2);
  const md = format === "markdown";
  const lines = [];
  const heading = (level, title) => lines.push("", (md ? "#".repeat(level) + " " : "") + title, "");
  heading(1, "FailureTools · " + report.evaluatedAt);
  lines.push(en ? englishScope : report.scope);
  const { headers, certificate } = report;
  if (headers) {
    heading(2, headers.source + " · HTTP");
    lines.push("SHA-256 · " + headers.sha256, "",
      (en ? "Reported date · " : "Data declarada · ") + (headers.checkedAt ?? (en ? "Unknown" : "Não informada")), "");
    if (!onlyId) lines.push((en ? "Alerts · " : "Alertas · ") + headers.alerts + " / " + headers.checks.length +
      (en ? " · High priority · " : " · Prioridade alta · ") + headers.high, "");
    lines.push(en ? "Severity unavailable. Test examples in staging and preserve existing directives." :
      "Severidade não informada. Revise os exemplos em homologação e preserve as diretivas existentes.");
    for (const check of headers.checks) {
      if (onlyId && onlyId !== check.id) continue;
      heading(3, check.id + " · " + check.control + " · " + labels[check.priority]);
      lines.push(check.evidence.pointer + " = " + check.evidence.value, "", en ? descriptions[check.id][0] : check.purpose);
      if (check.guidance) {
        lines.push("", en ? descriptions[check.id][1] : check.guidance.action, "");
        for (const [key, label, syntax] of platforms) {
          lines.push(label, "");
          if (md) lines.push("~~~" + syntax);
          lines.push(check.guidance[key]);
          if (md) lines.push("~~~");
          lines.push("");
        }
      }
      lines.push("", check.reference);
    }
  }
  if (certificate && !onlyId) {
    heading(2, en ? "X.509 certificate · Local PEM" : "Certificado X.509 · PEM local");
    lines.push("SHA-256 · " + certificate.fingerprint256, "",
      "notBefore · " + certificate.notBefore, "", "notAfter · " + certificate.notAfter, "",
      en ? (certificate.withinValidityPeriod ? "Within validity period." : "Outside validity period.") :
      certificate.withinValidityPeriod ? "Dentro do período de validade." : "Fora do período de validade.",
      "", certificate.reference);
  }
  return lines.join("\n").trim();
}

if (typeof module !== "undefined") module.exports = { render: renderReport };
