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

const { reviewSite } = require("./site.js");
const { createServer } = require("./server.js");

test("recusa destinos fora da página autorizada antes de consultar", async () => {
  let count = 0;
  for (const url of ["http://loja.brunnojob.tech/", "https://example.invalid/", "https://loja.brunnojob.tech/?token=1", null])
    await assert.rejects(reviewSite(url, () => count++), /URL autorizada/);
  assert.equal(count, 0);
});

const store = "https://loja.brunnojob.tech/";
test("a resposta da loja é analisada sem cookies, corpo ou redirecionamento", async () => {
  let options;
  const report = await reviewSite(store, async (url, init) => {
    options = init;
    return new Response("amostra_privada", { headers: {
      "Content-Type": "text/html; charset=utf-8", "Set-Cookie": "amostra_privada",
      "Strict-Transport-Security": "max-age=300"
    } });
  });
  assert.equal(options.redirect, "manual");
  assert.equal(options.credentials, "omit");
  assert.equal(report.high, 1);
  assert.ok(!JSON.stringify(report).includes("amostra_privada"));
});
test("distingue erros HTTP e conteúdo não HTML", async () => {
  await assert.rejects(reviewSite(store, () => new Response(null, {status:302})), /302/);
  await assert.rejects(reviewSite(store, () => new Response("texto")), /HTML/);
});
test("servidor restringe origem e arquivos publicados", async t => {
  const server = createServer(async () => ({total:5}));
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const origin = "http://127.0.0.1:" + server.address().port;
  const post = from => fetch(origin + "/review", { method:"POST", body:"{}",
    headers: { Origin:from, "Content-Type":"application/json" } });
  assert.equal((await post("https://example.invalid")).status, 403);
  assert.equal((await post(origin)).status, 200);
  assert.equal((await fetch(origin + "/server.js")).status, 404);
});

test("Pages versions every interface asset by its published content", async t => {
  const { mkdtemp, readFile, rm } = require("node:fs/promises");
  const { tmpdir } = require("node:os");
  const { join } = require("node:path");
  const { createHash } = require("node:crypto");
  const { publishInterface } = require("./pages.js");
  const dir = await mkdtemp(join(tmpdir(), "failuretools-pages-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await publishInterface(dir);
  const html = await readFile(join(dir, "index.html"), "utf8");
  const links = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => match[1]);
  for (const name of ["style.css", "ui.js", "audit.js", "favicon.svg"]) {
    const content = await readFile(join(dir, name));
    const version = createHash("sha256").update(content).digest("hex").slice(0, 16);
    assert.ok(links.includes(name + "?v=" + version));
    assert.ok(!links.includes(name));
  }
});
