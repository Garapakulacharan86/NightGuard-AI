
import fs from "node:fs";
import path from "node:path";

export async function runDetective(nightWatchReport) {
  console.log("[Detective AI] Starting Gemini-powered analysis...");

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is missing. Configure it before running Detective AI."
    );
  }

  const analysis = [];

  for (const finding of nightWatchReport.findings) {
    const filePath = path.join("sample-repo", finding.file);

    if (!fs.existsSync(filePath)) {
      analysis.push({
        file: finding.file,
        issue: finding.issue,
        severity: finding.severity,
        recommendation: "Source file not found. Manual investigation required."
      });
      continue;
    }

    const sourceCode = fs.readFileSync(filePath, "utf8");

    const prompt = `
You are Detective AI, a software debugging expert.

Analyse this actual source code and the detected issue.

File: ${finding.file}
Detected issue: ${finding.issue}
Severity: ${finding.severity}

Source code:
${sourceCode}

Return ONLY valid JSON with these fields:
{
  "rootCause": "What is actually wrong",
  "explanation": "Explain the problem simply",
  "recommendation": "Give a specific correction",
  "risk": "What could happen if not fixed"
}

Do not invent problems. If the issue is only a marker and not a real bug, explain that.
`;

    let response;

    for (let attempt = 1; attempt <= 3; attempt++) {
      console.log(
        `[Detective AI] Sending analysis request (attempt ${attempt}/3)...`
      );

      response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" +
          apiKey,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json"
            }
          })
        }
      );

      if (response.ok) {
        break;
      }

      const retryableErrors = [429, 500, 502, 503, 504];

      if (!retryableErrors.includes(response.status)) {
        break;
      }

      if (attempt < 3) {
        console.log(
          `[Detective AI] Temporary API error ${response.status}. Retrying...`
        );

        await new Promise(resolve =>
          setTimeout(resolve, attempt * 2000)
        );
      }
    }

    if (!response.ok) {
      const errorDetails = await response.text();

      throw new Error(
        `Gemini API error after retries: ${response.status} ${errorDetails}`
      );
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      throw new Error("Gemini returned an empty analysis.");
    }

    const cleanText = text.replace(/```json|```/g, "").trim();
    const result = JSON.parse(cleanText);

    analysis.push({
      file: finding.file,
      issue: finding.issue,
      severity: finding.severity,
      ...result
    });
  }

  const report = {
    agent: "Detective AI",
    model: "Gemini 3.5 Flash Lite",
    analysedAt: new Date().toISOString(),
    issuesAnalysed: analysis.length,
    analysis
  };

  fs.mkdirSync("runs", { recursive: true });

  fs.writeFileSync(
    path.join("runs", "detective-report.json"),
    JSON.stringify(report, null, 2)
  );

  console.log(
    `[Detective AI] Gemini analysed ${analysis.length} issues.`
  );

  return report;
}
