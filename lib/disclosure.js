"use strict";

function disclosure(report, language = "pt") {
  const en = language === "en";
  const lines = [
    en ? "Private review request" : "Pedido de revisão privada", "",
    en ? "Hello, please confirm the following observations in the authorized environment." :
      "Olá, peço que confirmem estas observações no ambiente autorizado.",
    "", (en ? "Assessment" : "Avaliação") + " · " + report.evaluatedAt
  ];
  if (report.headers) {
    const { checkedAt, checks, sha256 } = report.headers;
    lines.push("HTTP · " + (checkedAt ?? (en ? "Date unavailable" : "Data indisponível")), "SHA-256 · " + sha256);
    for (const check of checks.filter(item => !item.evidence.value)) {
      lines.push("- " + check.id + " · " + check.control + " · " + check.evidence.pointer + " = false");
    }
  }
  const cert = report.certificate;
  if (cert) lines.push("X.509 · " + cert.fingerprint256, cert.notBefore + " — " + cert.notAfter);
  lines.push("", en ? "Impact has not been confirmed. Please reply privately with your assessment." :
    "O impacto ainda não foi confirmado. Por favor, respondam em canal privado com a avaliação da equipe.");
  return lines.join("\n");
}

if (typeof module !== "undefined") module.exports = { disclosure };
