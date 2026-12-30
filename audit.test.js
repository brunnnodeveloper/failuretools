const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const audit = require("./audit.js");

const valid = [
  "HTTP/2 200", "Strict-Transport-Security: max-age=31536000; includeSubDomains",
  "Content-Security-Policy: default-src 'self'; frame-ancestors 'none'",
  "X-Content-Type-Options: nosniff", "Referrer-Policy: no-referrer"
].join("\r\n");

test("aceita cabeçalhos com CRLF", () => assert.equal(audit.headers(valid).alerts, 0));
test("detecta HSTS desativado", () => assert.equal(audit.headers(valid.replace("31536000","0")).high, 1));
test("política apenas de relatório não conta como ativa", () => {
  assert.equal(audit.headers(valid.replace("Security-Policy:", "Security-Policy-Report-Only:")).high, 1);
});
test("recusa entrada inválida ou excessiva", () => {
  for (const text of ["", "HTTP/2 200", "inválido", "a".repeat(65537), valid + "\nReferrer-Policy: same-origin"])
    assert.throws(() => audit.headers(text));
});
test("omite dados recebidos", () => {
  const result = audit.headers(valid + "\nSet-Cookie: FT_TEST_8a19\nX-Id: FT_TEST_8a19");
  assert.ok(!JSON.stringify(result).includes("FT_TEST_8a19"));
  assert.ok(!JSON.stringify(audit.project(["FT_TEST_8a19.js"])).includes("FT_TEST_8a19"));
});
test("aplica controles conforme o projeto", () => {
  assert.equal(audit.project(["LICENSE"]).total, 4);
  assert.equal(audit.project(["Dockerfile","package.json"]).total, 6);
  assert.throws(() => audit.project([]));
});
test("reconhece arquivos na raiz", () => {
  const files = ["docs/SECURITY.md",".gitignore",".github/dependabot.yml","package.json","pnpm-lock.yaml","Dockerfile",".dockerignore"];
  assert.equal(audit.project(files).alerts, 0);
  assert.equal(audit.project([...files, ".env"]).alerts, 1);
});
test("CLI retorna códigos distintos e JSON válido", () => {
  for (const [input, status] of [[valid,0],["erro",1],["Content-Type: text/html",2]]) {
    const run = spawnSync(process.execPath, [require.resolve("./cli.js"), "site","--json"], {input});
    assert.equal(run.status, status);
    if (status !== 1) assert.equal(JSON.parse(run.stdout).total, 5);
  }
});
