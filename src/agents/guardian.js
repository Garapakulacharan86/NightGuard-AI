
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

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

      // Check JavaScript syntax without executing the proposal.
      try {
        new vm.Script(sourceCode, { filename: proposal.file });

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

      // Run functional checks in a limited VM context.
      // Node VM is not a security boundary for untrusted code.
      if (issues.length === 0) {
        try {
          const script = new vm.Script(
            sourceCode +
              "\n; typeof calculateTotal === 'function' ? calculateTotal : null",
            { filename: proposal.file }
          );

          const sandbox = {
            console: { log: () => {} }
          };

          const calculateTotal = script.runInNewContext(sandbox, {
            timeout: 1000
          });

          if (typeof calculateTotal !== "function") {
            throw new Error("calculateTotal function was not found.");
          }

          // Test normal calculation.
          const normalResult = calculateTotal(100, 2);

          if (normalResult !== 200) {
            throw new Error("Normal calculation test failed.");
          }

          tests.push({
            test: "Normal calculation",
            passed: true
          });

          // Test zero quantity.
          const zeroResult = calculateTotal(100, 0);

          if (zeroResult !== 0) {
            throw new Error("Zero quantity test failed.");
          }

          tests.push({
            test: "Zero quantity validation",
            passed: true
          });

          // Test invalid inputs.
          for (const [price, quantity] of [
            [100, -2],
            [-100, 2],
            ["100", 2],
            [100, "2"],
            [NaN, 2],
            [Infinity, 2],
            [100, Infinity]
          ]) {
            let rejected = false;

            try {
              calculateTotal(price, quantity);
            } catch {
              rejected = true;
            }

            if (!rejected) {
              throw new Error(
                `Invalid input was not rejected: ${price}, ${quantity}`
              );
            }
          }

          tests.push({
            test: "Invalid input validation",
            passed: true
          });

          console.log(
            `[Guardian AI] Tests passed for ${proposal.file}.`
          );
        } catch (error) {
          issues.push(`Functional test failed: ${error.message}`);

          tests.push({
            test: "Functional tests",
            passed: false
          });
        }
      }
    }

    // Record the result for this proposal.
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
    passed: results.filter((item) => item.checksPassed).length,
    failed: results.filter((item) => !item.checksPassed).length,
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
