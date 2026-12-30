"use strict";
const { headers } = require("./audit.js");

const store = "https://loja.brunnojob.tech/";
const fields = [
  "strict-transport-security", "content-security-policy", "x-content-type-options",
  "referrer-policy", "x-frame-options"
];

async function reviewSite(input, request = fetch) {
  if (typeof input !== "string" || !/^https:\/\/loja\.brunnojob\.tech\/?$/i.test(input.trim())) {
    throw new Error("Use a URL autorizada https://loja.brunnojob.tech/");
  }
  let response;
  try {
    response = await request(store, {
      method: "GET", redirect: "manual", credentials: "omit",
      signal: AbortSignal.timeout(10000), headers: { Accept: "text/html" }
    });
  } catch {
    throw new Error("Falha na conexão HTTPS. Verifique a rede e o certificado da loja.");
  }
  await response.body?.cancel().catch(() => {});
  if (response.status !== 200) throw new Error("A loja retornou HTTP " + response.status + ". Análise cancelada.");
  if (!/^text\/html(?:\s*;|$)/i.test(response.headers.get("content-type") || "")) {
    throw new Error("A resposta da loja não é uma página HTML.");
  }
  const lines = ["Content-Type: text/html"];
  for (const field of fields) {
    if (response.headers.has(field)) lines.push(field + ": " + response.headers.get(field));
  }
  return { url: store, status: response.status, checkedAt: new Date().toISOString(), ...headers(lines.join("\n")) };
}

module.exports = { reviewSite };
