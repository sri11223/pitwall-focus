# 🏗️ PitWall Focus - Architecture & Technical Deep Dive

## 📐 System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           ATLASSIAN CLOUD                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌─────────────┐     ┌─────────────┐     ┌─────────────┐                   │
│  │   JIRA      │     │ CONFLUENCE  │     │    ROVO     │                   │
│  │   Cloud     │     │   Cloud     │     │   Agent     │                   │
│  └──────┬──────┘     └──────┬──────┘     └──────┬──────┘                   │
│         │                   │                   │                           │
│         ▼                   ▼                   ▼                           │
│  ┌─────────────────────────────────────────────────────────────┐           │
│  │                    ATLASSIAN FORGE                           │           │
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────┐   │           │
│  │  │Issue Panel  │ │ Dashboard   │ │ Rovo Agent Actions  │   │           │
│  │  │(React)      │ │ Macro       │ │ (11 Actions)        │   │           │
│  │  └──────┬──────┘ └──────┬──────┘ └──────────┬──────────┘   │           │
│  │         │               │                   │               │           │
│  │         ▼               ▼                   ▼               │           │
│  │  ┌─────────────────────────────────────────────────────┐   │           │
│  │  │              FORGE RESOLVERS (Backend)               │   │           │
│  │  │  • panelResolver.js    - Issue panel logic          │   │           │
│  │  │  • dashboardResolver.js - Dashboard data            │   │           │
│  │  │  • notificationResolver.js - Event handling         │   │           │
│  │  │  • rovoAgentResolver.js - AI agent actions          │   │           │
│  │  └──────────────────────────┬──────────────────────────┘   │           │
│  │                             │                               │           │
│  │         ┌───────────────────┼───────────────────┐          │           │
│  │         ▼                   ▼                   ▼          │           │
│  │  ┌───────────┐      ┌───────────┐      ┌───────────┐      │           │
│  │  │  Forge    │      │   Jira    │      │  Google   │      │           │
│  │  │  Storage  │      │ REST API  │      │ Gemini AI │      │           │
│  │  └───────────┘      └───────────┘      └───────────┘      │           │
│  └─────────────────────────────────────────────────────────────┘           │
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────┐           │
│  │                    EVENT TRIGGERS                            │           │
│  │  • avi:jira:commented:issue  - Comment on issue             │           │
│  │  • avi:jira:mentioned:comment - Mentioned in comment        │           │
│  │  • avi:jira:updated:issue    - Issue updated                │           │
│  └─────────────────────────────────────────────────────────────┘           │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 🗂️ Project Structure

```
pitwall-focus/
├── manifest.yml              # Forge app configuration
├── package.json              # Dependencies
│
├── src/                      # Backend (Node.js)
│   ├── index.js              # Entry point, exports all handlers
│   │
│   ├── resolvers/            # API handlers
│   │   ├── panelResolver.js      # Issue panel: start/stop flow
│   │   ├── dashboardResolver.js  # Dashboard data & analytics
│   │   ├── notificationResolver.js # Event triggers & AI triage
│   │   ├── rovoAgentResolver.js  # Rovo AI actions
│   │   └── flowResolver.js       # Flow state management
│   │
│   ├── core/                 # Business logic
│   │   ├── flowEngine.js         # Flow state detection
│   │   ├── notificationManager.js # Notification handling
│   │   └── aiClassifier.js       # Google Gemini integration
│   │
│   ├── storage/              # Data layer
│   │   └── storageService.js     # Forge Storage wrapper
│   │
│   └── utils/                # Helpers
│       ├── apiHelpers.js         # Jira API calls
│       ├── timeUtils.js          # Time formatting
│       └── constants.js          # Config & terminology
│
├── static/                   # Frontend (React)
│   ├── issue-panel/          # Jira Issue Panel UI
│   │   └── src/
│   │       └── IssuePanel.jsx    # Main panel component
│   │
│   └── dashboard/            # Confluence Dashboard UI
│       └── src/
│           ├── App.jsx           # Main app
│           ├── pages/
│           │   ├── DeveloperDashboard.jsx
│           │   └── ManagerDashboard.jsx
│           └── components/
│               ├── FlowStatusBanner.jsx
│               ├── MetricCard.jsx
│               ├── Leaderboard.jsx
│               ├── NotificationFeed.jsx
│               └── WeeklyChart.jsx
│
└── resources/                # Static assets
```

---

## 🔑 Key Technical Concepts

### 1. Per-Issue Session Storage

**Problem:** Users need separate focus sessions for different issues.

**Solution:** Dynamic storage keys with issue context.

```javascript
// Storage key pattern
const STORAGE_KEYS = {
  flowState: (userId, issueKey = null) => issueKey 
    ? `flow:${shortId(userId)}:${issueKey}` // flow:abc123:KAN-3
    : `flow:${shortId(userId)}`,            // flow:abc123 (global)
};
```

**Why it matters:** Each issue has its own timer, metrics, and state.

---

### 2. Event-Driven Notification Interception

**Problem:** Block notifications in real-time during focus.

**Solution:** Forge Event Triggers + AI Classification.

```yaml
# manifest.yml
trigger:
  - key: on-issue-commented
    function: handleJiraEvent
    events:
      - avi:jira:commented:issue    # Someone comments
      - avi:jira:mentioned:comment  # You're @mentioned
```

```javascript
// notificationResolver.js
export async function handleJiraEvent(event) {
  const { isActive, flowState } = await hasActiveFlowSession(targetUserId);
  
  if (isActive) {
    const classification = await classifyWithAI(content);
    
    if (classification.isUrgent) {
      await saveUrgentNotification(...);  // Red Flag 🚩
    } else {
      await saveBlockedNotification(...); // Deflected 🛡️
    }
  }
}
```

---

### 3. AI Classification with Google Gemini

**Problem:** Determine if a notification needs immediate attention.

**Solution:** Prompt engineering with Gemini AI.

```javascript
// aiClassifier.js
const prompt = `
You are a notification classifier. Analyze this message:
"${message}"

Classify as:
- URGENT: Production issues, security alerts, blocking problems
- IMPORTANT: Needs attention but can wait 30 min
- LOW: FYI, thanks, acknowledgments

Return JSON: { "urgency": "...", "reason": "..." }
`;

const result = await model.generateContent(prompt);
```

**Why it matters:** AI distinguishes "Server is down!" from "Thanks!"

---

### 4. Live Timer with Persistence

**Problem:** Timer must continue across page refreshes.

**Solution:** Store `startTime`, calculate duration dynamically.

```javascript
// Backend: Return startTime, not duration
return {
  sessionStartTime: flowState.session.startTime, // e.g., 1703123456789
  isInFlow: true,
};

// Frontend: Calculate live duration
useEffect(() => {
  if (sessionStartTime) {
    const elapsed = Math.floor((Date.now() - sessionStartTime) / 1000);
    setElapsedSeconds(elapsed);
    
    const interval = setInterval(() => {
      setElapsedSeconds(s => s + 1);
    }, 1000);
    
    return () => clearInterval(interval);
  }
}, [sessionStartTime]);
```

---

### 5. Automatic Jira Worklog

**Problem:** Developers forget to log time.

**Solution:** Auto-create worklog when session ends.

```javascript
// apiHelpers.js
export async function logWorkTime(issueKey, minutes, comment) {
  const response = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}/worklog`,
    {
      method: 'POST',
      body: JSON.stringify({
        timeSpentSeconds: minutes * 60,
        comment: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: comment }] }]
        }
      })
    }
  );
}
```

---

### 6. Rovo Agent with Custom Actions

**Problem:** Enable natural language control.

**Solution:** 11 custom Rovo actions mapped to resolvers.

```yaml
# manifest.yml
action:
  - key: start-focus-session
    name: Start Focus Session
    function: startFocusSession
    actionVerb: TRIGGER
    inputs:
      issueKey:
        type: string
        required: false
```

```javascript
// rovoAgentResolver.js
resolver.define('startFocusSession', async ({ payload }) => {
  const { issueKey } = payload;
  // ... start session logic
  return { 
    success: true, 
    message: "🏎️ Focus session started! I'm protecting your flow."
  };
});
```

---

## 📊 Data Flow Diagrams

### Starting a Focus Session

```
User clicks "Enter Pit Lane"
         │
         ▼
┌─────────────────────┐
│  IssuePanel.jsx     │
│  invoke('toggleFlow')│
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  panelResolver.js   │
│  toggleFlow()       │
└──────────┬──────────┘
           │
     ┌─────┴─────┐
     ▼           ▼
┌─────────┐ ┌─────────────┐
│ Forge   │ │ Jira API    │
│ Storage │ │ (transition)│
└─────────┘ └─────────────┘
```

### Notification Deflection

```
Someone comments on issue
         │
         ▼
┌─────────────────────────┐
│  Forge Event Trigger    │
│  avi:jira:commented     │
└──────────┬──────────────┘
           │
           ▼
┌─────────────────────────┐
│  notificationResolver   │
│  handleJiraEvent()      │
└──────────┬──────────────┘
           │
           ▼
┌─────────────────────────┐
│  hasActiveFlowSession() │
│  Check if user in focus │
└──────────┬──────────────┘
           │
     ┌─────┴─────┐
     │           │
     ▼           ▼
  In Focus    Not in Focus
     │           │
     ▼           ▼
┌─────────┐    (no action)
│ Gemini  │
│ AI Call │
└────┬────┘
     │
     ▼
┌─────────────────┐
│ URGENT?         │
├────────┬────────┤
│ Yes    │ No     │
▼        ▼        
🚩       🛡️
Red Flag Deflected
```

---

## 🔧 Key Technologies Explained

| Technology | What it Does | Why We Use It |
|------------|--------------|---------------|
| **Atlassian Forge** | Serverless platform | Native Jira/Confluence integration |
| **Forge Storage** | Key-value database | Persist user data securely |
| **Forge Resolver** | API handlers | Backend function routing |
| **Event Triggers** | Webhook listeners | Real-time notification interception |
| **React 18** | UI framework | Modern, fast frontend |
| **Atlaskit** | Component library | Native Atlassian look & feel |
| **Google Gemini** | AI model | Intelligent text classification |
| **Jira REST API** | Issue operations | Worklogs, transitions |
| **Rovo Agent** | AI assistant | Natural language interface |

---

## 📈 Metrics & ROI Calculation

```javascript
// How we calculate value
const METRICS = {
  contextSwitchCost: 23,      // Minutes lost per interruption
  developerHourlyRate: 60,    // $/hour
};

// Time saved = deflections × 23 minutes
const timeSaved = blockedCount * 23;

// Dollar value = (timeSaved / 60) × hourly rate
const dollarValue = (timeSaved / 60) * 60;

// Example: 10 deflections
// = 230 minutes saved
// = $230 productivity value
```

---

## 🛡️ Security & Permissions

```yaml
# manifest.yml permissions
permissions:
  scopes:
    - read:jira-work
    - write:jira-work
    - read:jira-user
    - storage:app
  external:
    fetch:
      backend:
        - https://generativelanguage.googleapis.com  # Gemini AI
```

- ✅ Uses `api.asUser()` for user-context API calls
- ✅ Forge Storage is encrypted and isolated per app
- ✅ No data leaves Atlassian except AI classification
- ✅ User controls when to start/stop sessions

---

## 🚀 Deployment

```bash
# Install dependencies
npm install
cd static/dashboard && npm install
cd ../issue-panel && npm install

# Build frontend
npm run build

# Deploy to Atlassian
forge deploy

# Install on your site
forge install
```

---

## 📚 Glossary of Terms

| Term | Meaning |
|------|---------|
| **Flow State** | Deep focus where productivity is highest |
| **Qualifying Mode** | Active focus session (F1: fastest lap) |
| **Pit Lane** | Idle state, not in focus |
| **Deflection** | Non-urgent notification blocked |
| **Red Flag** | Urgent notification that breaks through |
| **Race Engineer** | The Rovo AI assistant |
| **DRS Enabled** | Notifications being filtered |
| **Context Switch** | Mental cost of changing tasks |
