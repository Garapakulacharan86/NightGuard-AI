import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(currentDirectory, "..");

// Run NightGuard agents from the main project directory.
process.chdir(projectRoot);

// Load credentials without printing them.
dotenv.config({
  path: path.join(projectRoot, ".env")
});

// Import agents after setting the project directory.
const { runNightWatch } = await import("../src/agents/nightWatch.js");
const { runDetective } = await import("../src/agents/detective.js");
const { runCodeFix } = await import("../src/agents/codeFix.js");
const { runGuardian } = await import("../src/agents/guardian.js");

export async function runNightGuardPipeline() {
  console.log("[Omega] Starting NightGuard pipeline...");

  const nightWatchReport = runNightWatch();

  const detectiveReport = await runDetective(
    nightWatchReport
  );

  const codeFixReport = await runCodeFix(
    detectiveReport
  );

  const guardianReport = runGuardian(
    codeFixReport
  );

  console.log("[Omega] NightGuard pipeline completed.");

  return {
    status: "success",
    orchestrator: "Omega",
    startedAt: nightWatchReport.scannedAt,
    completedAt: new Date().toISOString(),
    nightWatch: nightWatchReport,
    detective: detectiveReport,
    codeFix: codeFixReport,
    guardian: guardianReport
  };
}
