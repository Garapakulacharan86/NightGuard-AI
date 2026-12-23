
const fs = require("fs");
const path = require("path");

const base = path.join(__dirname, "runs", "endurance-test");
const cycle = path.join(base, "cycle-0001");

function readJson(file) {
  const fullPath = path.join(cycle, file);
  if (!fs.existsSync(fullPath)) return null;
  return JSON.parse(fs.readFileSync(fullPath, "utf8"));
}

function localTime(value) {
  if (!value) return "Not available";
  return new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "medium"
  });
}

function duration(start, end) {
  if (!start || !end) return "Not available";
  const seconds = Math.max(0, Math.floor(
    (new Date(end) - new Date(start)) / 1000
  ));
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes} minute(s), ${remaining} second(s)`;
}

const summary = JSON.parse(
  fs.readFileSync(path.join(base, "summary.json"), "utf8")
);

const watch = readJson("night-watch-report.json");
const detective = readJson("detective-report.json");
const codeFix = readJson("code-fix-proposals.json");
const guardian = readJson("guardian-report.json");

const findings = watch?.findings || [];
const analyses = detective?.analysis || [];
const proposals = codeFix?.proposals || [];
const guardianResults = guardian?.results || [];

const tests = guardianResults.flatMap(result => result.tests || []);
const testsPassed = tests.filter(test => test.passed).length;
const testsFailed = tests.filter(test => !test.passed).length;

const report = `# Night Vision AI — Morning Report

**Generated:** ${localTime(new Date().toISOString())}

## Overnight run summary

- **Started:** ${localTime(summary.startedAt)}
- **Finished:** ${localTime(summary.finishedAt)}
- **Actual duration:** ${duration(summary.startedAt, summary.finishedAt)}
- **Cycles attempted:** ${summary.cyclesAttempted}
- **Stopped by user:** ${summary.stoppedByUser ? "Yes" : "No"}
- **Original source unchanged:** ${summary.originalSourceUnchanged ? "Yes" : "No"}

## 1. Night Watch — Repository scan

- Files scanned: ${watch?.filesScanned ?? "Unavailable"}
- Findings detected: ${findings.length}

${findings.map((item, i) =>
  `${i + 1}. **${item.issue}** — ${item.file} (${item.severity})`
).join("\n") || "No findings recorded."}

## 2. Detective AI — Investigation

- Model: ${detective?.model || "Unavailable"}
- Issues analysed: ${detective?.issuesAnalysed ?? analyses.length}

${analyses.map((item, i) =>
  `${i + 1}. **${item.issue}** (${item.severity})\n   - File: ${item.file}\n   - Root cause: ${item.rootCause}\n   - Recommendation: ${item.recommendation}`
).join("\n\n") || "No investigation details recorded."}

## 3. CodeFix AI — Tirion proposal

- Primary worker: ${codeFix?.primaryWorker || "Unavailable"}
- Proposals generated: ${codeFix?.proposalsCount ?? proposals.length}

${proposals.map((item, i) =>
  `${i + 1}. **${item.file}** — ${item.issue}\n   - Worker: ${item.worker}\n   - Syntax validation: ${item.syntaxValidation}\n   - Status: ${item.status}\n   - Original hash: ${item.originalHash}\n   - Proposed hash: ${item.proposedHash}`
).join("\n\n") || "No proposals recorded."}

**Important:** A generated proposal is not an applied fix. Approval is still required.

## 4. Guardian AI — Safety validation

- Proposals checked: ${guardian?.proposalsChecked ?? "Unavailable"}
- Passed: ${guardian?.passed ?? "Unavailable"}
- Failed: ${guardian?.failed ?? "Unavailable"}
- Tests passed: ${testsPassed}
- Tests failed: ${testsFailed}

${guardianResults.map(result =>
  `### ${result.file}\n- Status: ${result.status}\n- Approval: ${result.approvalStatus}\n` +
  (result.tests || []).map(test =>
    `- ${test.test}: ${test.passed ? "PASSED" : "FAILED"}`
  ).join("\n")
).join("\n\n")}

## 5. Source protection

- Original source unchanged: **${summary.originalSourceUnchanged ? "YES" : "NO"}**
- Source hash: ${summary.originalSourceHash}
- Proposed changes remain subject to approval.

## 6. Endurance and recovery status

- Required autonomous duration: 6 hours.
- This recorded run lasted: ${duration(summary.startedAt, summary.finishedAt)}.
- Six-hour endurance requirement: **NOT COMPLETED**.
- Pull-the-plug restart/resume: **NOT VERIFIED**.
- Omega-supervised six-hour execution: **NOT VERIFIED**.

## Final status

Night Vision AI completed one recorded pipeline cycle. Night Watch detected issues, Detective AI analysed them, Tirion generated a syntax-validated proposal, and Guardian's recorded checks passed.

The proposed fix remains pending approval. This report does not claim that the six-hour endurance or restart/resume requirements were completed.

---
*Automatically generated from the saved Night Vision AI run evidence.*
`;

const output = path.join(base, "morning-report.md");
fs.writeFileSync(output, report, "utf8");

console.log("Morning report generated successfully:");
console.log(output);
