"use strict";

const FailureTools = (() => {
  function audit(entries) {
    const checks = entries.map(([id, title, ok, priority, fix]) => ({
      id, title, ok, priority: ok ? "ok" : priority, fix: ok ? "" : fix
    }));
    const alerts = checks.filter(check => !check.ok);
    return { version: 1, total: checks.length, alerts: alerts.length,
      high: alerts.filter(check => check.priority === "alta").length, checks };
  }

  function project(names) {
    const files = new Set(names);
    if (!files.size) throw new Error("A pasta está vazia ou não há arquivos acessíveis.");
    const any = (...options) => options.some(name => files.has(name));
    const checks = [
      ["PR01", "Política de segurança", any("SECURITY.md", ".github/SECURITY.md", "docs/SECURITY.md"), "revisão",
        "Documente as versões mantidas e um canal privado para comunicar problemas em SECURITY.md."],
      ["PR02", "Exclusões do Git", any(".gitignore"), "revisão",
        "Revise as exclusões locais e documente no .gitignore os arquivos privados e gerados."],
      ["PR03", "Configuração local de ambiente separada", !any(".env", ".env.local", ".env.production"), "revisão",
        "Confira se os arquivos locais de ambiente ficam fora do versionamento. A presença na pasta não comprova publicação."],
      ["PR04", "Atualizações automatizadas", any(".github/dependabot.yml", ".github/dependabot.yaml", "renovate.json",
        ".github/renovate.json", "renovate.json5", ".renovaterc", ".renovaterc.json"), "revisão",
        "Confirme a rotina de atualização de dependências. Configurações centrais podem estar fora da pasta."]
    ];
    if (any("package.json")) checks.push(["JS01", "Versões de dependências registradas",
      any("package-lock.json", "yarn.lock", "pnpm-lock.yaml", "bun.lock", "bun.lockb", "npm-shrinkwrap.json"),
      "revisão", "Para aplicações, gere e versione o arquivo de bloqueio do gerenciador usado pela equipe."]);
    if (any("Dockerfile")) checks.push(["DK01", "Exclusões do contexto Docker",
      any(".dockerignore", "Dockerfile.dockerignore"), "revisão",
      "Limite o contexto de construção com .dockerignore e exclua dados locais desnecessários."]);
    return audit(checks);
  }

  function headers(text) {
    if (typeof text !== "string" || text.length > 65536) throw new Error("Use até 65.536 caracteres.");
    const fields = new Map();
    const lines = text.trim().split(/\r?\n/);
    if (/^HTTP\/\d(?:\.\d)?\s+\d{3}\b/i.test(lines[0])) lines.shift();
    for (const line of lines) {
      const match = /^([\w-]+):[ \t]*(.*)$/.exec(line);
      if (!match) throw new Error("Cole só os cabeçalhos de uma resposta, um por linha.");
      const key = match[1].toLowerCase();
      if (/^(cookie|set-cookie|authorization|proxy-authorization)$/.test(key)) continue;
      if (fields.has(key) && /^(strict-transport-security|x-content-type-options|referrer-policy)$/.test(key))
        throw new Error("Há controles repetidos. Revise a resposta antes de continuar.");
      fields.set(key, match[2].trim().toLowerCase());
    }
    if (!fields.size) throw new Error("Faltam cabeçalhos para avaliar.");
    const hsts = fields.get("strict-transport-security") || "";
    const csp = fields.get("content-security-policy") || "";
    const ref = fields.get("referrer-policy") || "";
    return audit([
      ["WEB01", "HTTPS obrigatório no navegador", /(?:^|;)\s*max-age\s*=\s*0*[1-9]\d*\s*(?:;|$)/.test(hsts), "alta",
        "Após confirmar HTTPS em todo o domínio, configure Strict-Transport-Security com max-age positivo e implantação gradual."],
      ["WEB02", "Política de conteúdo com diretiva de scripts", /(?:^|;)\s*(default-src|script-src)\s+\S/.test(csp), "alta",
        "Defina Content-Security-Policy com script-src ou default-src. Valide as origens em homologação antes de aplicar."],
      ["WEB03", "Proteção contra interpretação incorreta de arquivos", fields.get("x-content-type-options") === "nosniff", "revisão",
        "Envie X-Content-Type-Options: nosniff e verifique o tipo de conteúdo de cada recurso."],
      ["WEB04", "Política explícita de referência", ["strict-origin-when-cross-origin","no-referrer","same-origin","strict-origin"].includes(ref), "revisão",
        "Escolha uma Referrer-Policy adequada, como strict-origin-when-cross-origin."],
      ["WEB05", "Política de incorporação em quadros", /(?:^|;)\s*frame-ancestors\s+\S/.test(csp) ||
        ["deny", "sameorigin"].includes(fields.get("x-frame-options")), "revisão",
        "Defina frame-ancestors na política de conteúdo conforme as origens autorizadas a incorporar a página."]
    ]);
  }
  return { project, headers };
})();
if (typeof module !== "undefined") module.exports = FailureTools;
