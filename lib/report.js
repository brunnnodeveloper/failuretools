"use strict";

const { createHash, X509Certificate } = require("node:crypto");

const controls = new Map([
  ["WEB01", ["Strict-Transport-Security", "Ajuda o navegador a manter conexões HTTPS em visitas futuras.", "Confirme suporte a HTTPS e faça uma implantação gradual do HSTS.", "add_header Strict-Transport-Security \"max-age=300\" always;"]],
  ["WEB02", ["Content-Security-Policy", "Limita as origens de scripts permitidas no navegador.", "Teste em modo de relatório antes de aplicar a política. Ajuste as origens à aplicação.", "add_header Content-Security-Policy-Report-Only \"script-src 'self'\" always;"]],
  ["WEB03", ["X-Content-Type-Options", "Evita que o navegador interprete scripts e estilos com tipos incompatíveis.", "Confira os tipos MIME enviados antes de ativar nosniff.", "add_header X-Content-Type-Options \"nosniff\" always;"]],
  ["WEB04", ["Referrer-Policy", "Controla quanto da URL de origem acompanha uma navegação.", "Escolha uma política compatível com os fluxos de navegação.", "add_header Referrer-Policy \"strict-origin-when-cross-origin\" always;"]],
  ["WEB05", ["Frame embedding", "Restringe quais páginas podem incorporar o conteúdo em quadros.", "Confira as integrações autorizadas e ajuste frame-ancestors na política existente.", "add_header Content-Security-Policy \"frame-ancestors 'self'\" always;"]]
]);

function requireValid(condition) {
  if (!condition) throw new Error("Relatório de entrada inválido.");
}

function importHeaders(bytes) {
  const data = JSON.parse(bytes.toString("utf8"));
  requireValid(data?.version === 1 && Array.isArray(data.checks) &&
    data.checks.length === controls.size && data.total === controls.size);
  requireValid(!data.error && !/exemplo|sample|demo/i.test(data.source ?? ""));
  const ids = new Set();
  const checks = data.checks.map(({ id, ok, priority }, index) => {
    requireValid(controls.has(id) && !ids.has(id) && typeof ok === "boolean");
    ids.add(id);
    const high = id === "WEB01" || id === "WEB02";
    const expected = ok ? ["ok"] : high ? ["alta", "high"] : ["revisão", "review"];
    requireValid(expected.includes(priority));
    const [control, purpose, action, nginx] = controls.get(id);
    return {
      id, control, evidence: { pointer: "/checks/" + index + "/ok", value: ok },
      priority: ok ? "ok" : high ? "high" : "review",
      severity: null, purpose,
      guidance: ok ? null : { action, nginx },
      reference: "https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html"
    };
  });
  requireValid(data.alerts === checks.filter(c => !c.evidence.value).length &&
    data.high === checks.filter(c => c.priority === "high").length);
  const checkedAt = data.checkedAt ?? null;
  if (checkedAt !== null) requireValid(typeof checkedAt === "string" && new Date(checkedAt).toISOString() === checkedAt);
  return {
    source: "FailureTools v1", sha256: createHash("sha256").update(bytes).digest("hex"),
    checkedAt, checks, alerts: data.alerts, high: data.high
  };
}

function certificateInfo(pem, time) {
  const text = pem.toString("utf8").trim();
  requireValid(/^-----BEGIN CERTIFICATE-----\r?\n[A-Za-z0-9+/=\r\n]+\r?\n-----END CERTIFICATE-----$/.test(text));
  const cert = new X509Certificate(text);
  const start = new Date(cert.validFrom);
  const end = new Date(cert.validTo);
  return {
    fingerprint256: cert.fingerprint256,
    notBefore: start.toISOString(), notAfter: end.toISOString(),
    withinValidityPeriod: start <= time && time <= end,
    reference: "https://www.rfc-editor.org/rfc/rfc5280#section-4.1.2.5"
  };
}

function buildReport({ headers, certificate, at = new Date().toISOString() }) {
  const time = new Date(at);
  requireValid((headers || certificate) && typeof at === "string" && time.toISOString() === at);
  return {
    schema: "failuretools.report/1", evaluatedAt: at,
    scope: "Dados locais. O JSON original não contém os cabeçalhos brutos. Um alerta não confirma causa ou impacto. O PEM é independente do relatório HTTP. Cadeia, domínio e conexão TLS não foram verificados.",
    headers: headers ? importHeaders(headers) : null,
    certificate: certificate ? certificateInfo(certificate, time) : null
  };
}

module.exports = { buildReport };
