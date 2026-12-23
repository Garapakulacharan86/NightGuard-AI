```javascript
import { runGuardian } from "./src/agents/guardian.js";
import { runCodeFix } from "./src/agents/codeFix.js";
import { runDetective } from "./src/agents/detective.js";
import { runNightWatch } from "./src/agents/nightWatch.js";
import express from "express";
import dotenv from "dotenv";

dotenv.config();

const app = express();

// Disable Express version disclosure
app.disable("x-powered-by");

const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    name: "NightGuard AI",
    status: "online",
    message: "Autonomous software maintenance system is ready."
  });
});

app.get("/health", (req, res) => {
  res.json({ status: "healthy" });
});

app.get("/api/scan", (req, res) => {
  try {
    const report = runNightWatch();
    res.json(report);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/analyze", async (req, res) => {
  try {
    const scanReport = runNightWatch();
    const analysisReport = await runDetective(scanReport);

    res.json({
      status: "success",
      nightWatch: scanReport,
      detective: analysisReport
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/fix-proposals", async (req, res) => {
  try {
    const scanReport = runNightWatch();
    const analysisReport = await runDetective(scanReport);
    const fixReport = await runCodeFix(analysisReport);

    res.json({
      status: "success",
      nightWatch: scanReport,
      detective: analysisReport,
      codeFix: fixReport
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/guardian", async (req, res) => {
  try {
    const scanReport = runNightWatch();
    const analysisReport = await runDetective(scanReport);
    const fixReport = await runCodeFix(analysisReport);
    const guardianReport = runGuardian(fixReport);

    res.json({
      status: "success",
      nightWatch: scanReport,
      detective: analysisReport,
      codeFix: fixReport,
      guardian: guardianReport
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log("NightGuard AI running at http://localhost:" + PORT);
});
```
