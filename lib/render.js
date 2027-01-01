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
  if (report.sample) lines.push(en ? "Fictional example" : "Exemplo fictício", "");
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

function standalone(report, language = "pt", onlyId) {
  const escape = value => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const content = renderReport(report, "markdown", language, onlyId).split("\n");
  let code = false;
  const body = content.map(line => {
    if (line.startsWith("~~~")) {
      code = !code;
      return code ? "<pre><code>" : "</code></pre>";
    }
    if (code) return escape(line);
    const heading = /^(#{1,3}) (.*)$/.exec(line);
    if (heading) {
      const tag = "h" + heading[1].length;
      return "<" + tag + ">" + escape(heading[2]) + "</" + tag + ">";
    }
    return line ? "<p>" + escape(line) + "</p>" : "";
  });
  return `<!doctype html>
<html lang="${language === "en" ? "en" : "pt-BR"}">
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>FailureTools · ${escape(report.evaluatedAt)}</title>
<style>
body{max-width:52rem;margin:auto;padding:4vw;color:#182944;font:16px/1.55 system-ui;overflow-wrap:anywhere}
h1,h2,h3{line-height:1.3;break-after:avoid}h1{font-size:1.6rem}h2{color:#164db5}
h3{border-top:1px solid #bac9de;padding-top:1.5rem;margin-top:2rem}
p{margin:.5rem 0}pre{white-space:pre-wrap;background:#edf4ff;padding:1rem;border-left:4px solid #164db5;break-inside:avoid}
</style>
<main>${body.join("\n")}</main></html>`;
}

if (typeof module !== "undefined") module.exports = { render: renderReport, standalone };
