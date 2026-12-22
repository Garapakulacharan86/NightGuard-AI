\# Night Vision AI 🌙



\*\*Your AI Guardian for Overnight Software Maintenance.\*\*



Night Vision AI is an AI-powered autonomous software maintenance system designed to inspect software repositories, investigate potential issues, generate proposed fixes, and validate those proposals.



Our vision is to let developers start a maintenance workflow before leaving work and receive a clear morning report when they return.



\## 🎯 Project Vision



Software projects can contain bugs, missing validations, and unfinished tasks. Night Vision AI aims to automate the initial investigation and maintenance process while keeping developers in control of proposed changes.



\## 🤖 Core Agents



Night Vision AI currently includes four agents:



1\. \*\*Night Watch\*\* – Scans repository files and identifies TODO and BUG markers.

2\. \*\*Detective\*\* – Investigates findings and identifies possible root causes using AI.

3\. \*\*CodeFix\*\* – Generates proposed source-code fixes without directly overwriting original files.

4\. \*\*Guardian\*\* – Checks proposed fixes through syntax and functional validation.



\## 🧠 Omega Orchestration



The project includes an Omega-based orchestration layer built with the Future AGI Omega SDK.



It includes:

\- Agent and skill registration.

\- Repository inspection tools.

\- Restricted proposal-writing tools.

\- A Night Vision pipeline tool.

\- An approval safety handler that denies approval-required actions until human approval is configured.



\## 🔐 Safety



\- Original source files are not automatically overwritten by CodeFix.

\- Proposed fixes are stored separately.

\- Guardian validates proposed changes.

\- Approval-required tool calls are denied by default until a human approval mechanism is available.

\- API credentials must be stored in environment variables, never committed to Git.



\## 🛠️ Technology Stack



\- JavaScript and Node.js

\- TypeScript

\- Express.js

\- Google Gemini API

\- Future AGI Omega SDK

\- Git and GitHub



Tirion and SonarQube Cloud integration are planned parts of the project workflow. They will be documented as integrated after their functionality is implemented and verified.



\## 📁 Project Structure



```text

Night-Vision-AI/

├── index.js

├── sample-repo/

│   └── app.js

├── src/

│   └── agents/

│       ├── nightWatch.js

│       ├── detective.js

│       ├── codeFix.js

│       └── guardian.js

├── runs/

├── omega-orchestrator/

│   ├── quickstart.ts

│   ├── tools.ts

│   ├── skills.ts

│   ├── nightguard-bridge.js

│   └── omega.agent.json

├── .env.example

└── README.md

```



\## 🚀 Getting Started



\### Requirements



\- Node.js

\- npm

\- Google Gemini API key



\### Installation



```bash

git clone https://github.com/Garapakulacharan86/NightGuard-AI.git

cd NightGuard-AI

npm install

```



Create a `.env` file in the project root:



```env

GEMINI\_API\_KEY=your\_api\_key\_here

```



Never commit your real API key.



\### Start the API



```bash

npm start

```



The API runs at:



`http://localhost:3000`



\### Available API endpoints



| Endpoint | Purpose |

|---|---|

| `/` | API status |

| `/health` | Health check |

| `/api/scan` | Scan repository |

| `/api/analyze` | Investigate findings |

| `/api/fix-proposals` | Generate proposed fixes |

| `/api/guardian` | Validate proposals |



\## 🛡️ Development Status



This is an active hackathon project.



Implemented prototype capabilities include repository scanning, AI-based investigation, fix proposal generation, and Guardian validation.



Omega SDK scaffolding, tool registration, and an approval-denial safety handler are present. Full runtime execution and end-to-end orchestration still require verification.



Tirion integration, SonarQube Cloud quality-gate integration, unattended six-hour execution, recovery testing, and the final morning report workflow remain development goals until demonstrated.



\## 🏆 Hackathon



Built for the \*\*Night Shift Hackathon\*\* by WeMakeDevs, with Sonar and Future AGI.



\## 📄 License



MIT License.
