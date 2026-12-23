
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { generateWithTirion } from "./tirionWorker.js";

const API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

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

function cleanGeneratedCode(text) {
  let cleanText = text.trim();

  if (cleanText.startsWith("```")) {
    cleanText = cleanText.slice(3).trimStart();

    if (cleanText.startsWith("javascript")) {
      cleanText = cleanText.slice(10);
    } else if (cleanText.startsWith("js")) {
      cleanText = cleanText.slice(2);
    }

    cleanText = cleanText.trimStart();

    if (cleanText.endsWith("```")) {
      cleanText = cleanText.slice(0, -3);
    }
  }

  return cleanText.trim();
}

async function generateCode(apiKey, prompt) {
  let response;

  for (let attempt = 1; attempt <= 3; attempt++) {
    response = await fetch(`${API_URL}?key=${apiKey}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 8192
        }
      })
    });

    if (response.ok) break;

    if (![429, 500, 502, 503, 504].includes(response.status)) {
      throw new Error(
        `Gemini API error: ${response.status} ${await response.text()}`
      );
    }

    if (attempt < 3) {
      console.log(`[CodeFix AI] Gemini error ${response.status}. Retrying...`);
      await sleep(attempt * 2000);
    }
  }

  if (!response.ok) {
    throw new Error(
      `Gemini API failed after retries: ${response.status} ${await response.text()}`
    );
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts
    ?.map(part => part.text || "")
    .join("")
    .trim();

  if (!text) {
    throw new Error("Gemini returned empty corrected code.");
  }

  return cleanGeneratedCode(text);
}

export async function runCodeFix(detectiveReport) {
  console.log("[CodeFix AI] Tirion is the primary coding worker...");

  const grouped = new Map();

  for (const item of detectiveReport.analysis || []) {
    if (!grouped.has(item.file)) {
      grouped.set(item.file, []);
    }

    grouped.get(item.file).push(item);
  }

  const proposals = [];

  for (const [file, findings] of grouped) {
    const sampleDirectory = path.resolve("sample-repo");
    const sourcePath = path.resolve(sampleDirectory, file);
    const sampleRoot = sampleDirectory + path.sep;

    if (
      !sourcePath.startsWith(sampleRoot) ||
      !fs.existsSync(sourcePath)
    ) {
      throw new Error(`Unsafe or missing source file: ${file}`);
    }

    const originalCode = fs.readFileSync(sourcePath, "utf8");

    const originalHash = createHash("sha256")
      .update(originalCode)
      .digest("hex");

    const combined = {
      issue: findings.map(item => item.issue).join("; "),
      severity: findings.some(item => item.severity === "high")
        ? "high"
        : findings[0].severity,
      rootCause: findings.map(item => item.rootCause).join("; "),
      explanation: findings.map(item => item.explanation).join("; "),
      recommendation: findings.map(item => item.recommendation).join("; ")
    };

    let cleanCode;
    let worker = "Tirion";

    try {
      console.log(`[CodeFix AI] Sending ${file} to Tirion...`);

      cleanCode = await generateWithTirion({
        file,
        ...combined,
        originalCode
      });

      validateJavaScriptSyntax(cleanCode, file);

      console.log(`[CodeFix AI] Tirion proposal validated for ${file}.`);
    } catch (tirionError) {
      console.warn(
        `[CodeFix AI] Tirion failed for ${file}: ${tirionError.message}`
      );

      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        throw new Error(
          `Tirion failed and Gemini fallback is unavailable: ${tirionError.message}`
        );
      }

      console.log(`[CodeFix AI] Using Gemini fallback for ${file}.`);

      const prompt = `
You are CodeFix AI.

Generate the complete corrected JavaScript source file.

Issue: ${combined.issue}
Severity: ${combined.severity}
Root cause: ${combined.rootCause}
Explanation: ${combined.explanation}
Recommendation: ${combined.recommendation}

Original source:
${originalCode}

Requirements:
- Preserve existing functionality.
- Fix all identified issues.
- Validate numeric inputs using typeof and Number.isFinite().
- Reject negative price and quantity values.
- Allow zero.
- Invalid inputs must throw an Error.
- Return only complete JavaScript source code.
`;

      cleanCode = await generateCode(apiKey, prompt);
      validateJavaScriptSyntax(cleanCode, file);
      worker = "Gemini fallback";
    }

    const proposalDirectory = path.resolve("runs", "proposed-fixes");
    fs.mkdirSync(proposalDirectory, { recursive: true });

    const safeName = path.basename(file);
    const proposalPath = path.join(
      proposalDirectory,
      `${safeName}.${proposals.length + 1}.proposed`
    );

    fs.writeFileSync(proposalPath, cleanCode, "utf8");

    const proposedHash = createHash("sha256")
      .update(cleanCode)
      .digest("hex");

    proposals.push({
      file,
      issue: combined.issue,
      severity: combined.severity,
      recommendation: combined.recommendation,
      worker,
      originalHash,
      proposedHash,
      proposedFix: `${worker} generated a syntax-validated source proposal.`,
      proposedCodeFile: proposalPath,
      syntaxValidation: "passed",
      status: "pending_approval"
    });

    console.log(
      `[CodeFix AI] Prepared ${worker} proposal for ${file}.`
    );
  }

  const report = {
    agent: "CodeFix AI",
    primaryWorker: "Tirion",
    fallbackWorker: "Gemini 3.5 Flash Lite",
    preparedAt: new Date().toISOString(),
    proposalsCount: proposals.length,
    proposals
  };

  fs.mkdirSync("runs", { recursive: true });

  fs.writeFileSync(
    path.join("runs", "code-fix-proposals.json"),
    JSON.stringify(report, null, 2)
  );

  console.log(
    `[CodeFix AI] Prepared ${proposals.length} proposals.`
  );

  return report;
}
