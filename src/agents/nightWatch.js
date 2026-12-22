import fs from "node:fs";
import path from "node:path";

const SAMPLE_DIR = path.resolve("sample-repo");

export function runNightWatch() {
  console.log("[Night Watch] Scanning sample project...");

  if (!fs.existsSync(SAMPLE_DIR)) {
    throw new Error("Sample repository not found.");
  }

  const files = fs.readdirSync(SAMPLE_DIR);
  const findings = [];

  for (const file of files) {
    const filePath = path.join(SAMPLE_DIR, file);

    if (!fs.statSync(filePath).isFile()) continue;

    const content = fs.readFileSync(filePath, "utf8");

    if (content.includes("TODO")) {
      findings.push({
        file,
        issue: "Unfinished TODO task detected",
        severity: "low"
      });
    }

    if (content.includes("BUG")) {
      findings.push({
        file,
        issue: "Potential bug marker detected",
        severity: "high"
      });
    }
  }

  fs.mkdirSync("runs", { recursive: true });

  const result = {
    agent: "Night Watch",
    scannedAt: new Date().toISOString(),
    filesScanned: files.length,
    findings
  };

  fs.writeFileSync(
    "runs/night-watch-report.json",
    JSON.stringify(result, null, 2)
  );

  console.log("[Night Watch] Scan completed.");
  console.log(`[Night Watch] Findings: ${findings.length}`);

  return result;
}