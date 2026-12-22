import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const frameworkRoot = path.resolve(".omega/framework");

const directories = readdirSync(frameworkRoot, {
  withFileTypes: true
}).filter((entry) => entry.isDirectory());

const manifests = directories
  .map((directory) =>
    path.join(frameworkRoot, directory.name, "omega.framework.json")
  );

const existingManifest = manifests.find((file) => {
  try {
    return readdirSync(path.dirname(file)).includes(path.basename(file));
  } catch {
    return false;
  }
});

if (!existingManifest) {
  console.error("No Omega framework manifest found.");
  process.exit(1);
}

const command = process.platform === "win32" ? "omega.cmd" : "omega";

const result = spawnSync(
  command,
  ["framework", "check", existingManifest, "--json"],
  { stdio: "inherit", shell: process.platform === "win32" }
);

process.exit(result.status ?? 1);