# 🏎️ PitWall Focus

> **AI-Powered Productivity Shield for Developers**
> 
> *Like an F1 Race Engineer protecting driver focus*

[![Atlassian Forge](https://img.shields.io/badge/Atlassian-Forge-0052CC?style=flat&logo=atlassian)](https://developer.atlassian.com/platform/forge/)
[![Jira Cloud](https://img.shields.io/badge/Jira-Cloud-0052CC?style=flat&logo=jira)](https://www.atlassian.com/software/jira)
[![Google Gemini](https://img.shields.io/badge/Google-Gemini%20AI-4285F4?style=flat&logo=google)](https://ai.google.dev/)

---

## 🎯 The Problem

Every developer knows this pain:
- You're deep in complex code, finally in the zone
- *Ping* - A Jira notification
- Your focus shatters
- **23 minutes** to recover (proven by research)

**PitWall Focus** solves this by protecting your flow state with AI-powered notification triage.

---

## ✨ Features

### 🏎️ Focus Sessions on Jira Issues
- Start/stop focus mode from any Jira issue panel
- Live timer tracks your session in real-time
- **Auto-logs work time** to Jira when you end

### 🛡️ AI-Powered Notification Triage
- Google Gemini AI classifies incoming notifications
- 🚩 **RED FLAG** = Urgent → You get notified
- 🛡️ **DEFLECTED** = Non-urgent → Blocked until session ends

### 📊 Analytics Dashboard
- Personal stats: flow time, deflections, time saved, ROI
- Team Pit Wall: leaderboard, team metrics, manager alerts
- Weekly performance charts

### 🤖 Rovo AI Agent
- Natural language: *"Start focus session"*, *"Show my stats"*
- 11 custom actions for voice/chat control
- Flow-aware responses

---

## 🖼️ Screenshots

| Jira Issue Panel | Confluence Dashboard |
|------------------|----------------------|
| Focus controls embedded in every issue | Full analytics with F1 theme |

| Rovo Agent | Team Pit Wall |
|------------|---------------|
| Natural language commands | Manager analytics & leaderboard |

---

## 🚀 Quick Start

### Prerequisites
- [Atlassian Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/)
- Node.js 18+
- Jira Cloud site
- Confluence Cloud site

### Installation

```bash
# Clone the repository
git clone https://github.com/sri11223/pitwall-focus.git
cd pitwall-focus

# Install dependencies
npm install
cd static/dashboard && npm install && cd ../..
cd static/issue-panel && npm install && cd ../..

# Build frontend
npm run build

# Deploy to Atlassian
forge deploy

# Install on your site
forge install
```

### Configuration

1. Get a [Google Gemini API Key](https://makersuite.google.com/app/apikey)
2. Set it as a Forge environment variable:
   ```bash
   forge variables set GEMINI_API_KEY your-api-key
   ```

---

## 📖 Documentation

| Document | Description |
|----------|-------------|
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Technical deep dive & system design |
| [DEMO_SCRIPT.md](./DEMO_SCRIPT.md) | Video demo guide & talking points |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────┐
│              ATLASSIAN CLOUD                │
├─────────────────────────────────────────────┤
│  JIRA          CONFLUENCE        ROVO       │
│    │               │               │        │
│    ▼               ▼               ▼        │
│  ┌─────────────────────────────────────┐   │
│  │         ATLASSIAN FORGE             │   │
│  │  ┌─────────┐ ┌─────────┐ ┌───────┐ │   │
│  │  │Issue    │ │Dashboard│ │Rovo   │ │   │
│  │  │Panel    │ │Macro    │ │Actions│ │   │
│  │  └────┬────┘ └────┬────┘ └───┬───┘ │   │
│  │       └───────────┼──────────┘     │   │
│  │                   ▼                │   │
│  │  ┌─────────────────────────────┐   │   │
│  │  │    RESOLVERS (Backend)      │   │   │
│  │  │  • Flow Control             │   │   │
│  │  │  • AI Classification        │   │   │
│  │  │  • Dashboard Analytics      │   │   │
│  │  └──────────┬──────────────────┘   │   │
│  │             │                      │   │
│  │    ┌────────┼────────┐            │   │
│  │    ▼        ▼        ▼            │   │
│  │ Storage  Jira API  Gemini AI      │   │
│  └─────────────────────────────────────┘   │
└─────────────────────────────────────────────┘
```

---

## 🔧 Tech Stack

| Layer | Technology |
|-------|------------|
| Platform | Atlassian Forge |
| Frontend | React 18, Atlaskit UI |
| Backend | Node.js, Forge Resolver |
| Database | Forge Storage |
| AI | Google Gemini |
| APIs | Jira REST API |
| Agent | Rovo AI Agent |

---

## 📊 How ROI is Calculated

```
Time Saved = Deflections × 23 minutes
Dollar Value = (Time Saved / 60) × $60/hour

Example: 10 deflections blocked
→ 230 minutes saved
→ $230 productivity value
```

---

## 🎬 Demo Video

See [DEMO_SCRIPT.md](./DEMO_SCRIPT.md) for the complete video guide.

**Key scenes to show:**
1. Starting focus on a Jira issue
2. Notification being deflected
3. Dashboard analytics
4. Rovo natural language commands
5. Auto worklog when ending session

---

## 🗂️ Project Structure

```
pitwall-focus/
├── manifest.yml              # Forge app configuration
├── package.json              # Dependencies
├── src/                      # Backend (Node.js)
│   ├── resolvers/            # API handlers
│   ├── core/                 # Business logic (AI, flow engine)
│   ├── storage/              # Forge Storage wrapper
│   └── utils/                # Helpers
├── static/
│   ├── issue-panel/          # Jira Issue Panel (React)
│   └── dashboard/            # Confluence Dashboard (React)
└── resources/                # Static assets
```

---

## 📝 F1 Terminology Glossary

| Term | Meaning |
|------|---------|
| **Qualifying Mode** | Active focus session |
| **Pit Lane** | Idle state, not in focus |
| **Deflection** | Non-urgent notification blocked |
| **Red Flag** | Urgent notification that breaks through |
| **Race Engineer** | The Rovo AI assistant |
| **DRS Enabled** | Notifications being filtered |

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

---

## 📄 License

MIT License

---

## 🏆 Hackathon Submission

**Built for:** Codegeist 2025 - Atlassian Hackathon

**Key Innovation:** AI-powered notification triage that actually blocks interruptions during developer flow state, with automatic Jira time logging.

---

<div align="center">

### 🏎️ Every developer deserves a Race Engineer

*PitWall Focus - Protecting your flow, one lap at a time*

</div>
