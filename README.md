# PitWall Focus

🏎️ **AI-Powered Productivity Shield for Developers**

*Like an F1 Race Engineer protecting a driver's focus during critical laps.*

---

## 🏆 Codegeist 2025: Atlassian Williams Racing Edition

### The Problem

Developers lose **$52,400/year** to context switching. Each interruption costs **23 minutes** to recover focus. That's not just lost time—it's lost innovation, quality, and job satisfaction.

### The Solution

**PitWall Focus** automatically:
- 🏎️ Detects when you enter "flow state" (Qualifying Mode)
- 🤖 Uses AI to classify notification urgency
- 🛡️ Blocks non-urgent interruptions during flow
- 💰 Quantifies productivity value saved

---

## 🚀 Features

### 1. Flow Detection Engine
- Monitors activity across Jira, Confluence, and Bitbucket
- Automatically activates protection after 30 minutes of continuous work
- Visual indicator: "🏎️ Qualifying Mode Active - Lap Time: 47min"

### 2. AI Notification Classifier
- Powered by Google Gemini AI
- Classifies notifications as **URGENT** (🚩 Red Flag) or **DEFERRABLE** (🛡️ Deflected)
- Urgent: Production bugs, security issues, blockers
- Deferrable: Comments, mentions, routine updates

### 3. Pit Wall Dashboard
- **Developer View**: Personal flow stats, time saved, dollar value
- **Manager View**: Team analytics, leaderboard, AI recommendations
- Weekly trends and ROI calculations

### 4. Context Preservation
- Saves workspace state before urgent interruptions
- One-click restoration to resume flow instantly
- Reduces context-switch recovery from 23 minutes to 2 minutes

---

## 📊 F1 Racing Terminology

| Generic Term | Racing Equivalent |
|--------------|-------------------|
| Flow State | 🏎️ Qualifying Mode |
| Protection Active | 🟢 Track Clear / DRS Enabled |
| Interruption | 📻 Pit Crew Radio |
| Blocked Notification | 🛡️ Deflected |
| Urgent Notification | 🚩 Red Flag Alert |
| Dashboard | 📊 Pit Wall Analytics |
| Focus Time | ⏱️ Lap Time |

---

## 🛠️ Installation

### Prerequisites
- Node.js 18+
- Atlassian Forge CLI
- Atlassian Cloud developer license
- Google Gemini API key

### Setup

1. **Clone and install dependencies**
```bash
cd pitwall-focus
npm install
```

2. **Build the UI**
```bash
cd static/dashboard && npm install && npm run build
cd ../issue-panel && npm install && npm run build
```

3. **Set environment variables**
```bash
forge variables set GEMINI_API_KEY <your-key>
```

4. **Deploy to Atlassian Cloud**
```bash
forge deploy
forge install
```

---

## 🎯 Usage

1. **Open any Jira issue** - The PitWall Focus panel shows your current flow status
2. **Start working** - Flow detection begins automatically
3. **After 30 minutes** - Qualifying Mode activates, notifications are filtered
4. **Access dashboard** - Click "Pit Wall Dashboard" in Jira navigation

---

## 📈 Impact Metrics

- **Time Saved**: 23 minutes per blocked interruption
- **Dollar Value**: $60/hour × time saved
- **Flow Percentage**: Target 35% of workday in flow state
- **Annual ROI**: Up to $52,400 per developer

---

## 🏗️ Architecture

```
src/
├── core/           # Business logic
│   ├── flowEngine.js       # Flow state detection
│   ├── aiClassifier.js     # Gemini AI integration
│   ├── notificationManager.js
│   └── contextManager.js
├── resolvers/      # Forge function handlers
├── storage/        # Forge Storage abstraction
├── utils/          # Shared utilities
└── index.js        # Main entry point

static/
├── dashboard/      # React dashboard UI
└── issue-panel/    # Jira issue panel UI
```

---

## 🔧 Tech Stack

- **Platform**: Atlassian Forge (Node.js serverless)
- **AI**: Google Gemini Pro
- **Frontend**: React 18 + Atlassian UI Kit
- **Database**: Forge Storage API
- **APIs**: Jira, Confluence, Bitbucket REST APIs

---

## 👨‍💻 Team

Built for Codegeist 2025 by developers who believe:

> 🏆 **Every developer deserves a Race Engineer**

---

## 📄 License

MIT License - See LICENSE file for details.
