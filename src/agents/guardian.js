
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

function validateJavaScriptSyntax(sourceCode, filename) {
  const result = spawnSync(
    process.execPath,
    ["--check", "-"],
    {
      input: sourceCode,
      encoding: "utf8",
      timeout: 10000,
      windowsHide: true
    }
  );

  if (result.error || result.status !== 0) {
    throw new Error(
      `Syntax validation failed for ${filename}: ${
        result.error?.message || result.stderr
      }`
    );
  }
}

export function runGuardian(codeFixReport) {
  console.log("[Guardian AI] Testing proposed code...");

  const results = [];

  for (const proposal of codeFixReport.proposals) {
    const issues = [];
    const tests = [];

    const proposalDirectory = path.resolve("runs", "proposed-fixes");
    const proposalPath = path.resolve(proposal.proposedCodeFile || "");

    if (
      !proposal.proposedCodeFile ||
      !proposalPath.startsWith(proposalDirectory + path.sep) ||
      !fs.existsSync(proposalPath)
    ) {
      issues.push(
        "Proposed code file is missing or outside the approved proposal folder."
      );
    } else {
      const sourceCode = fs.readFileSync(proposalPath, "utf8");

      // Check syntax without executing AI-generated code.
      try {
        validateJavaScriptSyntax(sourceCode, proposal.file);

        tests.push({
          test: "JavaScript syntax check",
          passed: true
        });
      } catch (error) {
        issues.push(`Syntax error: ${error.message}`);

        tests.push({
          test: "JavaScript syntax check",
          passed: false
        });
      }

      // Functional execution of untrusted proposals is intentionally disabled.
      tests.push({
        test: "Functional execution",
        passed: false,
        reason: "Disabled: AI-generated code must not execute inside the main application process."
      });
    }

    results.push({
      file: proposal.file,
      issue: proposal.issue,
      proposedCodeFile: proposal.proposedCodeFile,
      tests,
      checksPassed: issues.length === 0,
      issues,
      status: issues.length === 0
        ? "ready_for_review"
        : "needs_revision",
      approvalStatus: "pending_approval"
    });
  }

  const report = {
    agent: "Guardian AI",
    checkedAt: new Date().toISOString(),
    proposalsChecked: results.length,
    passed: results.filter(item => item.checksPassed).length,
    failed: results.filter(item => !item.checksPassed).length,
    results
  };

  fs.mkdirSync("runs", { recursive: true });

  fs.writeFileSync(
    path.join("runs", "guardian-report.json"),
    JSON.stringify(report, null, 2)
  );

  console.log(
    `[Guardian AI] Passed: ${report.passed}, Failed: ${report.failed}`
  );

  return report;
}
