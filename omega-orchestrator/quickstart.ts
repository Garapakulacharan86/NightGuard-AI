import { createInterface } from "node:readline/promises";

import {
  createProviderFromModel,
  OmegaRuntime,
  ProviderRegistry,
  SkillRegistry,
  ToolRegistry,
  type AgentSpec,
  type ToolApprovalRequest,
  type ToolApprovalDecision
} from "@future-agi/omega-core";

import agentJson from "./omega.agent.json" with { type: "json" };
import { scaffoldTools } from "./tools.js";
import { scaffoldSkills } from "./skills.js";

const agent = agentJson as AgentSpec;
const providers = new ProviderRegistry().register(
  createProviderFromModel(agent.model)
);

const tools = new ToolRegistry({ validateInput: true });

for (const tool of scaffoldTools) {
  tools.register(tool);
}

const expectedTools = [
  "terminal_exec",
  "terminal_read",
  "terminal_write",
  "terminal_list",
  "nightguard_run_pipeline"
];

for (const name of expectedTools) {
  if (!tools.get(name)) {
    throw new Error(`Omega tool registration failed: ${name}`);
  }
}

console.log("[Omega] Verified all five NightGuard tools.");

const skills = new SkillRegistry();

for (const skill of scaffoldSkills) {
  skills.register(skill);
}

const approveTool = async (
  request: ToolApprovalRequest
): Promise<ToolApprovalDecision> => {
  console.warn("\n[Omega] HUMAN APPROVAL REQUIRED");
  console.warn("Tool:", request.toolName);
  console.warn("Risk:", request.risk ?? "unspecified");
  console.warn("Reason:", request.reason);

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.warn("[Omega] No interactive terminal. Denying execution.");

    return {
      approved: false,
      reason: "Interactive human approval is unavailable.",
      reviewerId: "approval-gate"
    };
  }

  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout
  });

  try {
    const answer = await terminal.question(
      '\nType APPROVE to allow this operation. Anything else rejects it: '
    );

    if (answer.trim() === "APPROVE") {
      console.log("[Omega] Human approval granted.");

      return {
        approved: true,
        reason: "Explicit approval received in the local terminal.",
        reviewerId: "local-human-reviewer"
      };
    }

    console.warn("[Omega] Human approval rejected.");

    return {
      approved: false,
      reason: "Human reviewer rejected the operation.",
      reviewerId: "local-human-reviewer"
    };
  } finally {
    terminal.close();
  }
};

const runtime = new OmegaRuntime({
  providers,
  tools,
  skills,
  approveTool
});

const output = await runtime.run(agent, {
  input:
    "Use terminal_exec to run node --version inside the workspace. Report the exact output and exit code returned by the tool. Do not invent results.",
  sessionId: "init-session",
  userId: "local-user",
  workspaceId: "local-workspace"
});

console.log(output.content);
console.error(
  "Next: omega dev opens Studio, where you can run this agent and see each step."
);