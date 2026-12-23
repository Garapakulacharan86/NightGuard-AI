
import { spawn } from "node:child_process";
import path from "node:path";

const TIRION_EXE =
  process.env.TIRION_EXE ||
  "C:\\Users\\KAVYA\\AppData\\Local\\Programs\\tirion\\tirion.exe";

function cleanGeneratedCode(generatedCode) {
  let cleanCode = generatedCode.trim();

  if (cleanCode.startsWith("```")) {
    cleanCode = cleanCode.slice(3).trimStart();

    if (cleanCode.startsWith("javascript")) {
      cleanCode = cleanCode.slice(10);
    } else if (cleanCode.startsWith("js")) {
      cleanCode = cleanCode.slice(2);
    }

    cleanCode = cleanCode.trimStart();

    if (cleanCode.endsWith("```")) {
      cleanCode = cleanCode.slice(0, -3);
    }
  }

  return cleanCode.trim();
}

export function generateWithTirion({
  file,
  issue,
  severity,
  rootCause,
  explanation,
  recommendation,
  originalCode
}) {
  const prompt = `
You are Tirion, the coding worker for Night Vision AI.

Prepare a complete corrected JavaScript source file.

Target file: ${file}
Issue: ${issue}
Severity: ${severity}
Root cause: ${rootCause}
Explanation: ${explanation}
Recommendation: ${recommendation}

Original source:
${originalCode}

Requirements:
1. Preserve existing functionality.
2. Fix the identified issue.
3. Do not add unrelated features.
4. Return the complete source file.
5. Return only JavaScript source code, without Markdown.
6. Validate numeric inputs using typeof and Number.isFinite().
7. Reject negative price and quantity values.
8. Allow zero as a valid value.
9. calculateTotal(100, 2) must return 200.
10. calculateTotal(100, 0) must return 0.
11. Invalid inputs must throw an Error.
12. Do not access, modify, create or delete project files.
13. Do not use tools. Return the code directly.
`;

  return new Promise((resolve, reject) => {
    const child = spawn(
      TIRION_EXE,
      [
        "--prompt", prompt,
        "--format", "result-json",
        "--access", "manual",
        "--deny-tool", "*",
        "--prompt-permission-mode", "fail-on-ask",
        "--timeout", "90"
      ],
      {
        cwd: path.resolve("."),
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"]
      }
    );

    let stdout = "";
    let stderr = "";
    let settled = false;

    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      callback(value);
    };

    const timer = setTimeout(() => {
      child.kill();
      finish(reject, new Error("Tirion worker timed out."));
    }, 120000);

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");

    child.stdout.on("data", chunk => {
      stdout += chunk;
    });

    child.stderr.on("data", chunk => {
      stderr += chunk;
    });

    child.on("error", error => {
      finish(reject, error);
    });

    child.on("close", code => {
      if (code !== 0) {
        finish(
          reject,
          new Error(
            `Tirion exited with code ${code}: ${stderr || stdout}`
          )
        );
        return;
      }

      try {
        const start = stdout.indexOf("{");
        const end = stdout.lastIndexOf("}");

        if (start === -1 || end < start) {
          throw new Error("Tirion did not return valid JSON.");
        }

        const result = JSON.parse(stdout.slice(start, end + 1));

        if (
          result.outcome?.status &&
          result.outcome.status !== "completed"
        ) {
          throw new Error(
            `Tirion outcome: ${result.outcome.status}`
          );
        }

        const generatedCode =
          result.final_text ??
          result.outcome?.final_text ??
          result.result?.final_text;

        if (
          typeof generatedCode !== "string" ||
          !generatedCode.trim()
        ) {
          throw new Error("Tirion returned empty source code.");
        }

        const cleanCode = cleanGeneratedCode(generatedCode);

        finish(resolve, cleanCode);
      } catch (error) {
        finish(reject, error);
      }
    });
  });
}
