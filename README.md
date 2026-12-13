<p align="center">
  <img src="assets/logo.png" alt="ChatterBox AI Logo" width="88" />
</p>

# ChatterBox AI

**ChatterBox AI** is a clean, beginner-friendly AI chatbot web application built with **Node.js**, **Express**, and the official **Google Gen AI SDK (`@google/genai`)**. It provides an interactive, multi-turn conversational experience with Server-Sent Events (SSE) streaming, session-based chat management, a dark charcoal and lime-gold interface, and graceful error handling.

---

## Features

- **Multi-Turn AI Conversations**: Maintains full conversation context across turns using `@google/genai` (`ai.chats.create()`).
- **Real-Time Streaming & Loading State**: Displays a thinking indicator while waiting for the first token, then streams responses over Server-Sent Events (`POST /api/chat`).
- **Consistent AI Personality**: Configured with a dedicated `systemInstruction` so ChatterBox AI stays friendly, clear, helpful, and conversational.
- **Session Chat Management**:
  - **New chat**: Start fresh conversations while keeping earlier session chats accessible in the sidebar.
  - **Clear chat**: Reset the active conversation back to the welcome screen with one click.
  - **History Switcher**: Switch between conversations created during your active browser session (`sessionStorage`).
- **Minimal Dark UI**: Dark charcoal theme (`#141513` / `#20221E`) with lime-gold accents (`#D9F53B`), right-aligned user bubbles, unboxed assistant replies, quick-start prompt pills, and a responsive mobile drawer.
- **Configurable & Secure**:
  - Model selection configurable via `GEMINI_MODEL` (defaults to `gemini-3.5-flash-lite`).
  - API credentials loaded strictly on the Node.js server via `dotenv` — never exposed in frontend JavaScript.
  - Graceful handling of missing API keys, empty messages, rate limits, and network/API errors.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Runtime** | Node.js 18+ (tested on Node.js v22) |
| **Backend Server** | [Express](https://expressjs.com/) |
| **AI SDK & Model** | [Google Gen AI Node.js SDK (`@google/genai`)](https://www.npmjs.com/package/@google/genai) + Gemini (`gemini-3.5-flash-lite` default) |
| **Frontend** | Vanilla HTML5, CSS3, ES Modules / Browser Fetch + SSE |
| **Configuration** | `dotenv` (`.env`) |
| **Version Control** | Git & GitHub |

---

## Application Screenshots

### Welcome Screen & Empty State
![ChatterBox AI Welcome Screen](assets/screenshot-welcome.png)

> *Dark charcoal and lime-gold interface with sidebar chat controls, compact status footer, starter prompt pills, and bottom composer.*

---

## Project Structure

```text
chatterbox-ai/
│
├── .github/
│   └── workflows/
│       └── pages.yml        # GitHub Actions workflow for GitHub Pages
├── assets/
│   ├── logo.png             # ChatterBox AI application icon
│   └── screenshot-welcome.png
├── docs/
│   ├── index.html           # GitHub Pages live BYOK chatbot UI
│   ├── styles.css           # Dark theme & responsive styles
│   └── app.js               # Browser Gemini SSE client & session state
├── public/
│   ├── assets/
│   │   └── logo.png
│   ├── index.html           # Frontend web UI
│   ├── styles.css           # Dark theme & responsive styles
│   └── app.js               # Chat state, SSE streaming, Markdown rendering
├── test/
│   └── server.test.js       # Automated Node.js test suite (node --test)
├── server.js                # Express server & Gemini API integration
├── package.json             # Node.js scripts and dependencies
├── .env.example             # Environment variable template
├── .gitignore               # Excludes .env and node_modules
├── LICENSE                  # MIT License
└── README.md                # Project documentation
```

---

## Prerequisites

- **Node.js 18 or higher** and **npm** installed ([nodejs.org](https://nodejs.org/))
- **Git** installed ([git-scm.com](https://git-scm.com/))
- A **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey)

---

## Installation

1. **Clone the repository:**

   ```bash
   git clone https://github.com/georgybenoy/chatterbox-ai.git
   cd chatterbox-ai
   ```

2. **Install Node.js dependencies:**

   ```bash
   npm install
   ```

---

## API Key Configuration

ChatterBox AI loads configuration from environment variables on the server using `dotenv`.

1. **Copy `.env.example` to `.env`:**

   **On Windows (PowerShell):**
   ```powershell
   Copy-Item .env.example .env
   ```

   **On macOS / Linux:**
   ```bash
   cp .env.example .env
   ```

2. **Edit `.env` and add your Gemini API key:**

   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   PORT=3000
   ```

   - `GEMINI_API_KEY`: Required. Obtain a key from [Google AI Studio](https://aistudio.google.com/apikey).
   - `GEMINI_MODEL`: Optional. Defaults to `gemini-3.5-flash-lite`. Other supported options include `gemini-3.5-flash`, `gemini-flash-latest`, and `gemini-pro-latest`.
   - `PORT`: Optional. Defaults to `3000`.

> **Security Note:** `.env` and `node_modules/` are listed in `.gitignore` so your credentials and dependencies are never committed to GitHub.

---

## Running Locally

Start the Node.js server:

```bash
npm start
```

Or run in watch mode during development:

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

To run the automated test suite:

```bash
npm test
```

---

## Deployment

### Deploying to Vercel

[server.js](server.js) exports the Express app via `export default app` (and skips `app.listen()` when `process.env.VERCEL` is set) while Vercel serves `public/` statically:

1. Import `https://github.com/georgybenoy/chatterbox-ai` into [Vercel](https://vercel.com/).
2. Under **Settings → Environment Variables**, add:
   - `GEMINI_API_KEY`: Your Google AI Studio key
   - `GEMINI_MODEL`: `gemini-3.5-flash-lite` (optional)
3. Deploy — live at **https://chatterbox-ai-nine.vercel.app** (or your assigned `.vercel.app` domain).

### Deploying to Other Node.js Hosts (Render, Railway, Fly.io)

ChatterBox AI also runs as a standard Node.js web service (`npm start`, listening on `process.env.PORT`):

1. Connect your GitHub repository to your Node.js hosting provider.
2. Set the build command to `npm install` and start command to `npm start`.
3. Add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) in your provider's **Environment Variables** settings.

### GitHub Pages Live Chatbot (BYOK)

The `docs/` folder hosts the full **ChatterBox AI** interface directly on GitHub Pages at **https://georgybenoy.github.io/chatterbox-ai/** via [.github/workflows/pages.yml](.github/workflows/pages.yml):

- Because GitHub Pages serves static files, it automatically switches to **browser (BYOK) mode**: visitors paste their own Gemini API key into the masked input (saved only in `sessionStorage` for that tab), pick a Gemini model in the sidebar, and chat directly via the Gemini REST streaming endpoint.
- When running locally with `npm start` or on Vercel/Node.js hosts, the app detects `./api/health` and routes requests through `server.js` using your server-side `GEMINI_API_KEY`.

---

## Challenges Faced and Solutions

1. **Keeping the Gemini API Key Private in a Web Architecture**
   - *Challenge*: Calling Gemini directly from frontend JavaScript would expose `GEMINI_API_KEY` to every visitor.
   - *Solution*: Isolated all `@google/genai` SDK calls inside `server.js` (`POST /api/chat`), while `GET /api/health` exposes only a boolean `configured` status and active model name.

2. **Node.js `req.on('close')` Timing During SSE Streaming**
   - *Challenge*: In Node.js/Express, after `express.json()` finishes reading the request body, `req` can emit `'close'` before the SSE response finishes streaming, prematurely skipping `res.end()`.
   - *Solution*: Switched disconnect detection to `res.on('close', ...)` guarded by `!res.writableEnded`, verified by automated SSE streaming tests.

3. **Maintaining Multi-Turn Context Across Failed Turns**
   - *Challenge*: If an API error occurs mid-conversation, leaving a dangling user turn without a model reply breaks alternating `user`/`model` history.
   - *Solution*: Failed user turns are tagged with `skipHistory: true` on the client and filtered by `buildGeminiHistory()` on the server, preserving error visibility in the UI without corrupting future turns.

4. **Supporting Both Express Servers and Vercel Serverless Functions**
   - *Challenge*: Vercel invokes `server.js` as a serverless handler expecting `export default app`, whereas running locally with `node server.js` expects `app.listen()`.
   - *Solution*: Exported `export default app` from `server.js` and guarded `app.listen()` with `!process.env.VERCEL` alongside `isMainModule`.

---

## Future Improvements

- Persistent chat storage using SQLite or PostgreSQL across browser sessions.
- Runtime model switcher in server mode (already available in browser BYOK mode).
- File and image attachment support leveraging Gemini's multimodal capabilities.
- Export conversations as Markdown or JSON files.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
