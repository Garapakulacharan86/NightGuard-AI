# Night Vision AI 🌙

**Your AI Guardian for Overnight Software Maintenance**

Night Vision AI is an AI-powered software maintenance prototype that scans repositories, investigates potential issues, generates proposed code fixes, and validates those proposals.

Our goal is to help developers run maintenance workflows overnight and review clear reports in the morning.

## Core Agents

1. **Night Watch** – Scans repository files for TODO and BUG markers.
2. **Detective** – Uses Google Gemini AI to investigate detected issues.
3. **CodeFix** – Generates proposed source-code fixes.
4. **Guardian** – Validates proposed fixes through checks and tests.

## Tirion Integration

Tirion is integrated as the primary coding worker for generating proposed fixes. The prototype has successfully demonstrated Tirion generating a proposal for a detected issue.

## Omega Integration

The project includes a Future AGI Omega SDK orchestration layer.

It provides:
- Agent and skill registration.
- Repository inspection tools.
- Restricted file and terminal tools.
- A Night Vision pipeline tool.
- Approval handling that denies approval-required actions by default.

The endurance-test runner currently invokes the Night Vision pipeline through a bridge. It is not a verified six-hour Omega-supervised run.

## Safety

- CodeFix creates proposals instead of automatically overwriting original source files.
- Guardian checks proposed changes.
- Approval-required actions are denied by default.
- API credentials are stored in environment variables.
- The endurance test checks that the original sample source remains unchanged.

## Technology Stack

- JavaScript and Node.js
- TypeScript
- Express.js
- Google Gemini API
- Future AGI Omega SDK
- Tirion CLI
- SonarQube Cloud
- Git and GitHub

## Getting Started

### Requirements
- Node.js
- npm
- Google Gemini API key
- Tirion CLI for the coding worker

### Installation

```bash
git clone https://github.com/Garapakulacharan86/NightGuard-AI.git
cd NightGuard-AI
npm install
```

Create a `.env` file in the project root:

```env
GEMINI_API_KEY=your_api_key_here
```

Never commit your real API key.

### Start the API

```bash
npm start
```

The API runs at `http://localhost:3000`.

## API Endpoints

| Endpoint | Purpose |
|---|---|
| `/` | API status |
| `/health` | Health check |
| `/api/scan` | Scan repository |
| `/api/analyze` | Investigate findings |
| `/api/fix-proposals` | Generate proposed fixes |
| `/api/guardian` | Validate proposals |

## Testing Evidence

A functional pipeline cycle has been completed. Reports are saved under `runs/endurance-test/`.

The recorded cycle demonstrated:
- Two findings detected.
- Two issues analysed.
- A Tirion-generated fix proposal.
- Guardian validation passing for the recorded proposal.
- Original sample source remaining unchanged.

The current evidence is for one short test cycle. The required six-hour autonomous run and pull-the-plug restart/resume test have not yet been completed.

## Quality and Development Status

SonarQube Cloud analysis has been configured and used. The required passing quality gate has not yet been verified.

Further work is required for:
- Six-hour autonomous execution.
- Persistent recovery after process interruption.
- Verified Omega-supervised endurance execution.
- Final morning report workflow.
- Passing SonarQube Cloud quality gate.

## Hackathon

Built for the **Night Shift Hackathon** by WeMakeDevs, with Sonar and Future AGI.

## License

MIT License.