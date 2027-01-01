"use strict";

const scope = "Dados locais. O JSON original não contém os cabeçalhos brutos. Um alerta não confirma causa ou impacto. O PEM é independente do relatório HTTP. Cadeia, domínio e conexão TLS não foram verificados.";

const controls = new Map([
  ["WEB01", ["Strict-Transport-Security", "Ajuda o navegador a manter conexões HTTPS em visitas futuras.", "Confirme suporte a HTTPS e faça uma implantação gradual do HSTS.", "Strict-Transport-Security", "max-age=300"]],
  ["WEB02", ["Content-Security-Policy", "Limita as origens de scripts permitidas no navegador.", "Teste em modo de relatório antes de aplicar a política. Ajuste as origens à aplicação.", "Content-Security-Policy-Report-Only", "script-src 'self'"]],
  ["WEB03", ["X-Content-Type-Options", "Evita que o navegador interprete scripts e estilos com tipos incompatíveis.", "Confira os tipos MIME enviados antes de ativar nosniff.", "X-Content-Type-Options", "nosniff"]],
  ["WEB04", ["Referrer-Policy", "Controla quanto da URL de origem acompanha uma navegação.", "Escolha uma política compatível com os fluxos de navegação.", "Referrer-Policy", "strict-origin-when-cross-origin"]],
  ["WEB05", ["CSP frame-ancestors / X-Frame-Options", "Restringe quais páginas podem incorporar o conteúdo em quadros.", "Confira as integrações autorizadas e ajuste frame-ancestors na política existente.", "Content-Security-Policy", "frame-ancestors 'self'"]]
]);

function requireValid(condition) {
  if (!condition) throw new Error("Relatório de entrada inválido.");
}

function normalizeHeaders(data, sha256) {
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
    const [control, purpose, action, name, value] = controls.get(id);
    return {
      id, control, evidence: { pointer: "/checks/" + index + "/ok", value: ok },
      priority: ok ? "ok" : high ? "high" : "review",
      severity: null, purpose,
      guidance: ok ? null : recommendations(action, name, value),
      reference: "https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html"
    };
  });
  requireValid(data.alerts === checks.filter(c => !c.evidence.value).length &&
    data.high === checks.filter(c => c.priority === "high").length);
  const checkedAt = data.checkedAt ?? null;
  if (checkedAt !== null) requireValid(typeof checkedAt === "string" && new Date(checkedAt).toISOString() === checkedAt);
  return {
    source: "FailureTools v1", sha256,
    checkedAt, checks, alerts: data.alerts, high: data.high
  };
}

function recommendations(action, name, value) {
  return {
    action,
    nginx: 'add_header ' + name + ' "' + value + '" always;',
    apache: 'Header always set ' + name + ' "' + value + '"',
    express: 'res.setHeader("' + name + '", "' + value + '");',
    headers: name + ": " + value
  };
}

function timestamp(value) {
  requireValid(typeof value === "string" && new Date(value).toISOString() === value);
  return Date.parse(value);
}

function parseReport(text) {
  requireValid(typeof text === "string" && new TextEncoder().encode(text).length <= 1048576);
  const data = JSON.parse(text);
  requireValid(data?.schema === "failuretools.report/1" && (data.headers || data.certificate));
  const time = timestamp(data.evaluatedAt);
  const result = { schema: data.schema, evaluatedAt: data.evaluatedAt, scope, headers: null, certificate: null };
  const h = data.headers;
  if (h !== null) {
    requireValid(h.source === "FailureTools v1" && typeof h.sha256 === "string" && /^[a-f0-9]{64}$/.test(h.sha256));
    requireValid(Array.isArray(h.checks) && h.checks.length === controls.size);
    const checks = h.checks.map(({ id, priority, severity, evidence }, index) => {
      requireValid(evidence.pointer === "/checks/" + index + "/ok" && severity === null);
      return { id, priority, ok: evidence.value };
    });
    result.headers = normalizeHeaders({
      version: 1, total: checks.length, checks, alerts: h.alerts, high: h.high, checkedAt: h.checkedAt
    }, h.sha256);
  }
  if (data.certificate !== null) {
    const { fingerprint256, notBefore, notAfter, withinValidityPeriod } = data.certificate;
    requireValid(typeof fingerprint256 === "string" && /^(?:[A-F0-9]{2}:){31}[A-F0-9]{2}$/.test(fingerprint256));
    const start = timestamp(notBefore);
    const end = timestamp(notAfter);
    requireValid(start <= end && withinValidityPeriod === (start <= time && time <= end));
    result.certificate = { fingerprint256, notBefore, notAfter, withinValidityPeriod,
      reference: "https://www.rfc-editor.org/rfc/rfc5280#section-4.1.2.5" };
  }
  return result;
}

function remainingDays(report) {
  return Math.floor((timestamp(report.certificate.notAfter) - timestamp(report.evaluatedAt)) / 86400000);
}

function filtered(report, priority, status) {
  return (report.headers?.checks ?? []).filter(check =>
    (!priority || check.priority === priority) &&
    (!status || check.evidence.value === (status === "ok")));
}

const ReportModel = { normalizeHeaders, requireValid, scope, parseReport, remainingDays, filtered };
if (typeof module !== "undefined") module.exports = ReportModel;
