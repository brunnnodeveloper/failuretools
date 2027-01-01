"use strict";

const { createHash, X509Certificate } = require("node:crypto");

const { normalizeHeaders, requireValid, scope } = require("./model.js");

function importHeaders(bytes) {
  const digest = createHash("sha256").update(bytes).digest("hex");
  return normalizeHeaders(JSON.parse(bytes.toString("utf8")), digest);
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
    scope,
    headers: headers ? importHeaders(headers) : null,
    certificate: certificate ? certificateInfo(certificate, time) : null
  };
}

module.exports = { buildReport };
