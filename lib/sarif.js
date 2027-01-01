"use strict";

const path = require("node:path");

function artifact(file) {
  const relative = path.relative(process.cwd(), file);
  const name = relative.startsWith(".." + path.sep) || path.isAbsolute(relative) ? path.basename(file) : relative;
  return name.split(path.sep).map(encodeURIComponent).join("/");
}

function sarif(items, diff, files) {
  const results = items.map(({ id, control, priority, evidence }) => {
    const input = id === "CERT01" ? files.cert : files.headers;
    const result = {
      ruleId: id, level: priority === "high" ? "warning" : "note",
      message: { text: control + " · " + evidence.pointer + " = false" },
      locations: [{ physicalLocation: { artifactLocation: { uri: artifact(input) } } }],
      properties: { reviewPriority: priority }
    };
    if (diff) result.baselineState = diff.new.some(item => item.id === id) ? "new" : "unchanged";
    return result;
  });
  return JSON.stringify({
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [{
      tool: { driver: {
        name: "FailureTools", informationUri: "https://security.brunnodev.store/",
        rules: items.map(({ id, control }) => ({ id, shortDescription: { text: control } }))
      } },
      results,
      properties: { fixedRuleIds: diff?.fixed.map(item => item.id) ?? [] }
    }]
  }, null, 2);
}

module.exports = { sarif };
