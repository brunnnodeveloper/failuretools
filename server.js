"use strict";
const http = require("node:http");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { reviewSite } = require("./site.js");

const files = new Map([
  ["/", ["index.html", "text/html"]],
  ["/favicon.svg", ["favicon.svg", "image/svg+xml"]],
  ["/style.css", ["style.css", "text/css"]],
  ["/lib/model.js", ["lib/model.js", "text/javascript"]],
  ["/lib/render.js", ["lib/render.js", "text/javascript"]],
  ["/lib/disclosure.js", ["lib/disclosure.js", "text/javascript"]],
  ["/ui.js", ["ui.js", "text/javascript"]],
  ["/audit.js", ["audit.js", "text/javascript"]]
]);

function createServer(review = reviewSite) {
  let pending = false;
  return http.createServer(async (req, res) => {
    const host = "127.0.0.1:" + req.socket.localPort;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    if (req.headers.host !== host) return res.writeHead(403).end();
    if (req.method === "GET" && files.has(req.url)) {
      const [name, type] = files.get(req.url);
      try {
        const content = readFileSync(join(__dirname, name));
        return res.writeHead(200, { "Content-Type": type + "; charset=utf-8" }).end(content);
      } catch {
        return res.writeHead(500).end();
      }
    }
    if (req.method !== "POST" || req.url !== "/review") return res.writeHead(404).end();
    if (req.headers.origin !== "http://" + host || req.headers["content-type"] !== "application/json")
      return res.writeHead(403).end();
    if (!(Number(req.headers["content-length"]) <= 512)) return res.writeHead(413).end();
    if (pending) return res.writeHead(429).end();
    res.setHeader("Content-Type", "application/json");
    pending = true;
    try {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      const input = JSON.parse(raw);
      const report = await review(input?.url);
      res.end(JSON.stringify(report));
    } catch (error) {
      const message = error instanceof SyntaxError ? "Entrada inválida." : error.message;
      res.writeHead(400).end(JSON.stringify({ error: message }));
    } finally {
      pending = false;
    }
  });
}

if (require.main === module) {
  createServer().listen(8787, "127.0.0.1", () => console.log("Abra http://127.0.0.1:8787/"));
}
module.exports = { createServer };
