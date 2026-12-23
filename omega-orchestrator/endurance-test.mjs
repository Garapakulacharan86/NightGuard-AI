import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { runNightGuardPipeline } from "./nightguard-bridge.js";

const ROOT = process.cwd();
const SAMPLE = path.join(ROOT, "sample-repo", "app.js");
const RUNS = path.join(ROOT, "runs");
const TEST_DIR = path.join(RUNS, "endurance-test");

const STOP_AT = new Date();
STOP_AT.setHours(23, 30, 0, 0);

const INTERVAL_MS = 60_000;
const MAX_FAILURES = 3;

fs.mkdirSync(TEST_DIR, { recursive: true });

const hashFile = file =>
  createHash("sha256")
    .update(fs.readFileSync(file))
    .digest("hex");

const baselineHash = hashFile(SAMPLE);
const startedAt = new Date().toISOString();

let cycle = 0;
let failures = 0;
let stopping = false;

function log(event) {
  fs.appendFileSync(
    path.join(TEST_DIR, "events.jsonl"),
    JSON.stringify({
      timestamp: new Date().toISOString(),
      ...event
    }) + "\n"
  );
}

async function wait(ms) {
  await new Promise(resolve => setTimeout(resolve, ms));
}

function stop() {
  stopping = true;
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);

console.log("[Endurance] Test started.");
console.log("[Endurance] Stop time:", STOP_AT.toString());
console.log("[Endurance] Original source protection enabled.");

log({
  event: "test_started",
  startedAt,
  plannedStopAt: STOP_AT.toISOString(),
  baselineHash
});

while (!stopping && Date.now() < STOP_AT.getTime()) {
  cycle++;
  const cycleStarted = new Date();

  console.log(`\n[Endurance] Starting cycle ${cycle}`);

  try {
    const report = await runNightGuardPipeline();

    const currentHash = hashFile(SAMPLE);

    if (currentHash !== baselineHash) {
      throw new Error("Original sample app.js changed. Stopping test.");
    }

    const cycleDir = path.join(
      TEST_DIR,
      `cycle-${String(cycle).padStart(4, "0")}`
    );

    fs.mkdirSync(cycleDir, { recursive: true });

    for (const name of [
      "night-watch-report.json",
      "detective-report.json",
      "code-fix-proposals.json",
      "guardian-report.json"
    ]) {
      const source = path.join(RUNS, name);

      if (fs.existsSync(source)) {
        fs.copyFileSync(source, path.join(cycleDir, name));
      }
    }

    const proposals = path.join(RUNS, "proposed-fixes");

    if (fs.existsSync(proposals)) {
      fs.cpSync(
        proposals,
        path.join(cycleDir, "proposed-fixes"),
        { recursive: true }
      );
    }

    const event = {
      event: "cycle_completed",
      cycle,
      durationMs: Date.now() - cycleStarted.getTime(),
      guardianPassed: report.guardian?.passed ?? null,
      guardianFailed: report.guardian?.failed ?? null,
      sourceHashUnchanged: true
    };

    log(event);
    console.log("[Endurance] Cycle completed:", event);
    failures = 0;
  } catch (error) {
    failures++;

    log({
      event: "cycle_failed",
      cycle,
      error: error.message,
      consecutiveFailures: failures
    });

    console.error("[Endurance] Cycle failed:", error.message);

    if (
      error.message.includes("Original sample app.js changed") ||
      failures >= MAX_FAILURES
    ) {
      console.error("[Endurance] Stopping after safety/failure limit.");
      break;
    }
  }

  if (!stopping && Date.now() < STOP_AT.getTime()) {
    await wait(Math.min(
      INTERVAL_MS,
      STOP_AT.getTime() - Date.now()
    ));
  }
}

const finishedAt = new Date().toISOString();

const summary = {
  startedAt,
  finishedAt,
  plannedStopAt: STOP_AT.toISOString(),
  cyclesAttempted: cycle,
  stoppedByUser: stopping,
  originalSourceHash: baselineHash,
  originalSourceUnchanged: hashFile(SAMPLE) === baselineHash
};

fs.writeFileSync(
  path.join(TEST_DIR, "summary.json"),
  JSON.stringify(summary, null, 2)
);

log({ event: "test_finished", ...summary });

console.log("\n[Endurance] Test finished.");
console.log(summary);
