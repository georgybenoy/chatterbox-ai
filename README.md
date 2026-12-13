<p align="center">
  <img src="assets/logo.png" alt="ChatterBox AI Logo" width="88" />
</p>

# ChatterBox AI

**ChatterBox AI** is a clean, beginner-friendly AI chatbot web application built with **Python**, **Streamlit**, and the official **Google Gen AI SDK (`google-genai`)**. It provides an interactive, multi-turn conversational experience with streaming responses, session-based chat management, a dark indigo-violet theme, and graceful error handling for both local development and Streamlit Community Cloud deployment.

---

## Features

- **Multi-Turn AI Conversations**: Maintains full conversation context across turns using the Google Gemini API and `st.session_state`.
- **Streaming Responses & Loading State**: Displays a thinking indicator while waiting for the first token, then streams replies smoothly in real time.
- **Consistent AI Personality**: Configured with a dedicated `system_instruction` so ChatterBox AI stays friendly, clear, helpful, and conversational.
- **Session Chat Management**:
  - **New Conversation**: Start fresh conversations while keeping earlier session chats accessible in the sidebar.
  - **Clear Current Chat**: Reset the active conversation back to the welcome screen with one click.
  - **Session History Switcher**: Switch between conversations created during your active browser session.
- **Modern Dark UI**: Custom dark theme (`.streamlit/config.toml` + responsive CSS) with subtle blue/purple accents, distinct user and assistant message styling, an empty-state welcome screen with clickable starter prompts, and mobile-responsive spacing.
- **Configurable & Secure**:
  - Model selection configurable via `GEMINI_MODEL` (defaults to `gemini-2.5-flash`).
  - Credentials loaded from `.env` locally or `st.secrets` in Streamlit Community Cloud — never hardcoded or exposed in the UI.
  - Graceful handling of missing API keys, empty messages, rate limits, and network/API errors.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Language** | Python 3.10+ (tested on Python 3.11) |
| **Web Framework** | [Streamlit](https://streamlit.io/) |
| **AI SDK & Model** | [Google Gen AI Python SDK (`google-genai`)](https://pypi.org/project/google-genai/) + Gemini (`gemini-2.5-flash` default) |
| **State Management** | Streamlit Session State (`st.session_state`) |
| **Configuration** | `python-dotenv` (`.env`) and Streamlit Secrets (`st.secrets`) |
| **Version Control** | Git & GitHub |

---

## Application Screenshots

### Welcome Screen & Empty State
![ChatterBox AI Welcome Screen](assets/screenshot-welcome.png)

> *Dark theme with indigo-purple accents, sidebar chat management controls, configuration status card, starter prompt cards, and bottom chat input.*

---

## Project Structure

```text
chatterbox-ai/
│
├── .github/
│   └── workflows/
│       └── pages.yml        # GitHub Actions workflow for GitHub Pages
├── .streamlit/
│   └── config.toml          # Native dark theme configuration
├── assets/
│   ├── logo.png             # ChatterBox AI application icon
│   └── screenshot-welcome.png
├── docs/
│   ├── assets/              # Static assets for the GitHub Pages showcase
│   └── index.html           # GitHub Pages showcase & live demo landing page
├── app.py                   # Main Streamlit application
├── requirements.txt         # Python dependencies
├── .env.example             # Environment variable template
├── .gitignore               # Excludes .env, secrets.toml, and venv files
├── LICENSE                  # MIT License
└── README.md                # Project documentation
```

---

## Prerequisites

- **Python 3.10 or higher** installed ([python.org](https://www.python.org/downloads/))
- **Git** installed ([git-scm.com](https://git-scm.com/))
- A **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey)

---

## Installation

1. **Clone the repository:**

   ```bash
   git clone https://github.com/georgybenoy/chatterbox-ai.git
   cd chatterbox-ai
   ```

2. **Set up a virtual environment** (recommended):

   **On Windows (PowerShell):**
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```

   **On Windows (Command Prompt):**
   ```cmd
   python -m venv .venv
   .\.venv\Scripts\activate.bat
   ```

   **On macOS / Linux:**
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. **Install dependencies:**

   ```bash
   pip install -r requirements.txt
   ```

---

## API Key Configuration

ChatterBox AI loads configuration from environment variables using `python-dotenv` (with automatic fallback to `st.secrets` when deployed).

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
   GEMINI_MODEL=gemini-2.5-flash
   ```

   - `GEMINI_API_KEY`: Required. Obtain a free or paid key from [Google AI Studio](https://aistudio.google.com/apikey).
   - `GEMINI_MODEL`: Optional. Defaults to `gemini-2.5-flash`. Other supported options include `gemini-2.5-pro` and `gemini-2.5-flash-lite`.

> **Security Note:** `.env` and `.streamlit/secrets.toml` are listed in `.gitignore` so your credentials are never committed to GitHub.

---

## Running Locally

With your virtual environment activated and `.env` configured, start the Streamlit server:

```bash
streamlit run app.py
```

Streamlit will print a local URL (typically `http://localhost:8501`) and open the app in your default browser.

---

## Deployment on Streamlit Community Cloud

ChatterBox AI is ready for one-click deployment to [Streamlit Community Cloud](https://share.streamlit.io/):

1. **Push your repository to GitHub** (verify that `.env` is **not** committed).
2. Sign in to [share.streamlit.io](https://share.streamlit.io/) with your GitHub account and click **Create app**.
3. Select your repository, branch (e.g., `main`), and set **Main file path** to `app.py`.
4. Open **Advanced settings → Secrets** (or **App settings → Secrets** after creation) and paste your configuration in TOML format:

   ```toml
   GEMINI_API_KEY = "your_actual_gemini_api_key_here"
   GEMINI_MODEL = "gemini-2.5-flash"
   ```

5. Click **Deploy**. `app.py` automatically reads `st.secrets` in the cloud while continuing to support `.env` locally.

---

## GitHub Pages Showcase Site

Because GitHub Pages serves static HTML/CSS/JS and cannot execute a Python server or protect a server-side `GEMINI_API_KEY`, this repository includes a static showcase site in [docs/index.html](docs/index.html) and an automated workflow in [.github/workflows/pages.yml](.github/workflows/pages.yml).

1. On GitHub, open your repository's **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions** (or **Deploy from a branch** → `main` / `/docs`).
3. Your showcase site will be published at:
   `https://georgybenoy.github.io/chatterbox-ai/`
4. After deploying the live Streamlit backend on Streamlit Community Cloud, replace the `href` on `#live-demo-link` in `docs/index.html` with your `https://<your-app>.streamlit.app` URL so visitors can launch your live demo directly.

---

## Challenges Faced and Solutions

1. **Maintaining Multi-Turn Context Across Streamlit Reruns**
   - *Challenge*: Streamlit re-executes `app.py` from top to bottom on every user interaction, which makes storing stateful SDK chat objects directly in session state brittle when switching or clearing conversations.
   - *Solution*: Store structured message lists per conversation in `st.session_state.conversations` and rebuild `types.Content` history dynamically before calling `client.chats.create(...)`. Error entries are flagged (`is_error: True`) so they remain visible in the UI without polluting subsequent Gemini API turns.

2. **Dual Local & Cloud Configuration Without Local Secret Errors**
   - *Challenge*: Accessing `st.secrets` raises an exception locally when no `.streamlit/secrets.toml` file exists.
   - *Solution*: Implemented a `get_config()` helper that checks `os.getenv()` (populated by `load_dotenv()`) first and safely wraps `st.secrets.get()` in a `try/except` block for seamless Streamlit Community Cloud compatibility.

3. **Streaming UX & Responsive Starter Prompt Cards**
   - *Challenge*: Streamlit's default `st.button` truncates long text onto a single line with an ellipsis (`...`), and showing a spinner during an entire stream creates visual clutter once text begins appearing.
   - *Solution*: Applied targeted CSS rules on `.block-container div[data-testid="stButton"] > button` to allow multi-line left-aligned card text, and scoped `st.spinner()` strictly to wait for the first non-empty response chunk before streaming the remaining output.

---

## Future Improvements

- Persistent chat storage using SQLite or browser local storage across page reloads.
- Model selector dropdown in the sidebar allowing users to switch Gemini models at runtime.
- File and image upload support leveraging Gemini's multimodal capabilities.
- Export conversations as Markdown or JSON files.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
