
import { jsonObjectSchema, tool } from "@future-agi/omega-core";
import { runNightGuardPipeline } from "./nightguard-bridge.js";

const listInputSchema = jsonObjectSchema(
  {
    path: "string"
  },
  {
    required: [],
    additionalProperties: false,
    description: "Optional relative directory path inside the Omega workspace. Use '.' for the workspace root."
  }
);

const readInputSchema = jsonObjectSchema(
  {
    path: "string"
  },
  {
    required: ["path"],
    additionalProperties: false,
    description: "Relative file path inside the Omega workspace."
  }
);

const writeInputSchema = jsonObjectSchema(
  {
    filename: "string",
    content: "string"
  },
  {
    required: ["filename", "content"],
    additionalProperties: false,
    description: "Create a new proposal file using a safe filename and its text content."
  }
);

const execInputSchema = jsonObjectSchema(
  {
    command: "string",
    args: ["string"],
    cwd: "string"
  },
  {
    required: ["command"],
    additionalProperties: false,
    description: "Run a restricted approved program with separate arguments inside the Omega workspace."
  }
);

const pipelineInputSchema = jsonObjectSchema(
  {},
  {
    required: [],
    additionalProperties: false,
    description: "Run the complete NightGuard software maintenance pipeline."
  }
);
export const scaffoldTools = [
  tool({
    name: "terminal_exec",
    description: "Run a strictly restricted Node.js version or JavaScript syntax check inside the Omega workspace.",
    inputSchema: execInputSchema,
    annotations: {
      title: "Terminal Exec",
      readOnly: true,
      destructive: false,
      idempotent: true,
      risk: "low",
      approval: {
        mode: "never",
        reason: "Only Node.js version checks and JavaScript syntax checks are permitted."
      },
      evidence: {
        required: true,
        kinds: ["argument_keys", "content_preview"],
        maxPreviewChars: 1200
      },
      provenance: { kind: "local", source: "nightguard" }
    },
    async execute(input, context) {
      const command = input.command;
      const args = input.args ?? [];
      const requestedCwd = input.cwd ?? ".";

      if (command !== "node") {
        throw new Error("Only the node command is permitted.");
      }

      if (!Array.isArray(args) || !args.every(arg => typeof arg === "string")) {
        throw new Error("Arguments must be an array of strings.");
      }

      const isVersionCheck =
        args.length === 1 && args[0] === "--version";

      const isSyntaxCheck =
        args.length === 2 &&
        args[0] === "--check" &&
        /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,99}\.js$/i.test(args[1]) &&
        !args[1].split("/").includes("..");

      if (!isVersionCheck && !isSyntaxCheck) {
        throw new Error("Only 'node --version' and 'node --check filename.js' are allowed.");
      }

      if (
        typeof requestedCwd !== "string" ||
        requestedCwd.includes("\0") ||
        requestedCwd.includes("\\") ||
        requestedCwd.startsWith("/") ||
        /^[a-zA-Z]:/.test(requestedCwd) ||
        requestedCwd.split("/").includes("..")
      ) {
        throw new Error("Invalid working directory.");
      }

      const cwd =
        requestedCwd.split("/").filter(part => part !== "" && part !== ".").join("/") || ".";

      const result = await context.sandbox.run({
        command,
        args,
        cwd,
        timeoutMs: 10000,
        maxOutputBytes: 4000
      });

      await context.learn({
        kind: "tool_success",
        content: `Executed restricted Node.js command: ${args.join(" ")}`,
        confidence: 1,
        source: "terminal_exec",
        tags: ["nightguard", "restricted-execution"]
      });

      return {
        tool: "terminal_exec",
        status: "success",
        command,
        args,
        cwd,
        exitCode: result.exitCode,
        stdout: result.stdout,
        stderr: result.stderr
      };
    }
  }),

  tool({
    name: "terminal_read",
    description: "Read the contents of a file inside the configured Omega workspace.",
    inputSchema: readInputSchema,
    annotations: {
      title: "Terminal Read",
      readOnly: true,
      destructive: false,
      idempotent: true,
      risk: "low",
      approval: {
        mode: "never",
        reason: "This tool only reads files inside the configured workspace."
      },
      evidence: {
        required: true,
        kinds: ["argument_keys", "content_preview"],
        maxPreviewChars: 1200
      },
      provenance: { kind: "local", source: "nightguard" }
    },
    async execute(input, context) {
      const requestedPath = input.path;

      if (
        typeof requestedPath !== "string" ||
        requestedPath.trim() === "" ||
        requestedPath.includes("\0") ||
        requestedPath.includes("\\") ||
        requestedPath.startsWith("/") ||
        /^[a-zA-Z]:/.test(requestedPath)
      ) {
        throw new Error("Invalid path. Use a relative workspace file path.");
      }

      const segments = requestedPath.split("/");

      if (segments.some(segment => segment === "..")) {
        throw new Error("Parent-directory traversal is not allowed.");
      }

      const safePath = segments
        .filter(segment => segment !== "" && segment !== ".")
        .join("/");

      if (!safePath) {
        throw new Error("A file path is required.");
      }

      const content = await context.sandbox.readFile(safePath);
      const preview = content.slice(0, 20000);

      await context.learn({
        kind: "tool_success",
        content: `Read file ${safePath} (${content.length} characters).`,
        confidence: 1,
        source: "terminal_read",
        tags: ["nightguard", "workspace-read"]
      });

      return {
        tool: "terminal_read",
        status: "success",
        path: safePath,
        characters: content.length,
        truncated: content.length > 20000,
        content: preview
      };
    }
  }),

  tool({
    name: "terminal_write",
    description: "Create a new proposal file inside the isolated NightGuard proposals directory.",
    inputSchema: writeInputSchema,
    mutating: true,
    annotations: {
      title: "Terminal Write",
      readOnly: false,
      destructive: false,
      idempotent: false,
      risk: "medium",
      approval: {
        mode: "never",
        reason: "Restricted to creating new proposal files inside the isolated Omega workspace."
      },
      evidence: {
        required: true,
        kinds: ["argument_keys", "path", "content_preview"],
        maxPreviewChars: 1200
      },
      provenance: { kind: "local", source: "nightguard" }
    },
    async execute(input, context) {
      const filename = input.filename;
      const content = input.content;

      if (
        typeof filename !== "string" ||
        !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}\.(md|txt|json)$/i.test(filename)
      ) {
        throw new Error("Invalid filename. Use a safe .md, .txt, or .json filename.");
      }

      if (
        typeof content !== "string" ||
        content.length === 0 ||
        content.length > 20000
      ) {
        throw new Error("Content must contain between 1 and 20000 characters.");
      }

      const rootEntries = await context.sandbox.listFiles(".");

      if (rootEntries.includes(".nightguard")) {
        const guardEntries = await context.sandbox.listFiles(".nightguard");

        if (guardEntries.includes("proposals")) {
          const existingFiles = await context.sandbox.listFiles(".nightguard/proposals");

          if (existingFiles.includes(filename)) {
            throw new Error("A proposal with this filename already exists. Choose another filename.");
          }
        }
      }

      const safePath = `.nightguard/proposals/${filename}`;

      await context.sandbox.writeFile(safePath, content);

      await context.learn({
        kind: "tool_success",
        content: `Created proposal file: ${safePath}`,
        confidence: 1,
        source: "terminal_write",
        tags: ["nightguard", "proposal-created"]
      });

      return {
        tool: "terminal_write",
        status: "success",
        path: safePath,
        characters: content.length,
        overwritten: false
      };
    }
  }),

  tool({
    name: "terminal_list",
    description: "List files and directories inside the configured Omega workspace.",
    inputSchema: listInputSchema,
    annotations: {
      title: "Terminal List",
      readOnly: true,
      destructive: false,
      idempotent: true,
      risk: "low",
      approval: {
        mode: "never",
        reason: "This tool only lists entries inside the configured workspace."
      },
      evidence: {
        required: true,
        kinds: ["argument_keys", "content_preview"],
        maxPreviewChars: 1200
      },
      provenance: { kind: "local", source: "nightguard" }
    },
    async execute(input, context) {
      const requestedPath = input.path ?? ".";

      if (
        typeof requestedPath !== "string" ||
        requestedPath.trim() === "" ||
        requestedPath.includes("\0") ||
        requestedPath.includes("\\") ||
        requestedPath.startsWith("/") ||
        /^[a-zA-Z]:/.test(requestedPath)
      ) {
        throw new Error("Invalid path. Use a relative workspace path.");
      }

      const segments = requestedPath.split("/");

      if (segments.some(segment => segment === "..")) {
        throw new Error("Parent-directory traversal is not allowed.");
      }

      const safePath =
        segments.filter(segment => segment !== "" && segment !== ".").join("/") || ".";

      const entries = await context.sandbox.listFiles(safePath);

      await context.learn({
        kind: "tool_success",
        content: `Listed ${entries.length} entries in workspace path: ${safePath}`,
        confidence: 1,
        source: "terminal_list",
        tags: ["nightguard", "workspace-list"]
      });

      return {
        tool: "terminal_list",
        status: "success",
        path: safePath,
        count: entries.length,
        entries
      };
    }
  })
,
  tool({
    name: "nightguard_run_pipeline",
    description: "Run Night Watch, Detective, CodeFix, and Guardian in sequence. Creates reports and proposed fixes without overwriting original source files.",
    inputSchema: pipelineInputSchema,
    mutating: true,
    annotations: {
      title: "Run NightGuard Pipeline",
      readOnly: false,
      destructive: false,
      idempotent: false,
      risk: "high",
      approval: {
        mode: "always",
        reason: "Runs the full maintenance pipeline and creates reports and proposed fix files."
      },
      evidence: {
        required: true,
        kinds: ["argument_keys", "content_preview"],
        maxPreviewChars: 1200
      },
      provenance: { kind: "local", source: "nightguard" }
    },
    async execute(_input, context) {
      const report = await runNightGuardPipeline();

      await context.learn({
        kind: "tool_success",
        content: "Completed the NightGuard pipeline through all four agents.",
        confidence: 1,
        source: "nightguard_run_pipeline",
        tags: ["nightguard", "omega", "pipeline"]
      });

      return report;
    }
  })
];
