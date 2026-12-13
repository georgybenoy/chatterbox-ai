"""ChatterBox AI - A modern, beginner-friendly AI chatbot built with Streamlit and Google Gemini."""

from __future__ import annotations

import base64
import os
import uuid
from collections.abc import Iterator
from pathlib import Path

import streamlit as st
from dotenv import load_dotenv
from google import genai
from google.genai import errors as genai_errors
from google.genai import types

# Load environment variables from a local .env file if present
load_dotenv()

APP_TITLE = "ChatterBox AI"
APP_TAGLINE = "Friendly, intelligent conversations powered by Gemini"
DEFAULT_MODEL = "gemini-2.5-flash"
LOGO_PATH = Path(__file__).parent / "assets" / "logo.png"

SYSTEM_INSTRUCTION = (
    "You are ChatterBox AI, a friendly, intelligent, and helpful AI assistant. "
    "You communicate naturally, explain complicated topics simply, help users "
    "solve problems, and maintain context throughout conversations. "
    "Keep answers clear, useful, and conversational."
)

STARTER_PROMPTS = [
    {
        "title": "Explain a concept",
        "prompt": "Explain how REST APIs work using a simple everyday analogy.",
    },
    {
        "title": "Debug code",
        "prompt": "What are the most common causes of KeyError in Python and how can I avoid them?",
    },
    {
        "title": "Brainstorm ideas",
        "prompt": "Give me 5 beginner-friendly Python project ideas I can build over a weekend.",
    },
    {
        "title": "Compare technologies",
        "prompt": "Compare SQL and NoSQL databases simply so I know when to use each.",
    },
]


def get_config(key: str, default: str | None = None) -> str | None:
    """Read a configuration value from environment variables or Streamlit secrets."""
    env_value = os.getenv(key)
    if env_value and env_value.strip():
        return env_value.strip()

    try:
        secret_value = st.secrets.get(key)
        if isinstance(secret_value, str) and secret_value.strip():
            return secret_value.strip()
    except Exception:
        # st.secrets raises if no secrets.toml exists locally; fall back safely
        pass

    return default


@st.cache_data(show_spinner=False)
def load_logo_base64(path: Path) -> str | None:
    """Load the app logo as a base64 string for clean inline rendering."""
    if not path.exists():
        return None
    return base64.b64encode(path.read_bytes()).decode("ascii")


def inject_custom_styles() -> None:
    """Apply a clean dark theme with subtle blue/purple accents and responsive spacing."""
    st.markdown(
        """
        <style>
        /* Subtle ambient top glow - static and minimal */
        .stApp {
            background:
                radial-gradient(ellipse 80% 40% at 50% -10%, rgba(99, 102, 241, 0.14), transparent 70%),
                #0B0F19;
            color: #F1F5F9;
        }

        /* Constrain main chat column for comfortable reading */
        .block-container {
            max-width: 860px;
            padding-top: 4rem;
            padding-bottom: 5rem;
        }

        /* Sidebar refinement */
        section[data-testid="stSidebar"] {
            background-color: #111625;
            border-right: 1px solid rgba(148, 163, 184, 0.12);
        }

        .cb-brand {
            display: flex;
            align-items: center;
            gap: 0.75rem;
            padding: 0.25rem 0 0.85rem 0;
            border-bottom: 1px solid rgba(148, 163, 184, 0.12);
            margin-bottom: 1rem;
        }

        .cb-brand img {
            width: 40px;
            height: 40px;
            border-radius: 10px;
            flex-shrink: 0;
        }

        .cb-brand-title {
            font-size: 1.15rem;
            font-weight: 700;
            color: #F8FAFC;
            line-height: 1.2;
            margin: 0;
        }

        .cb-brand-sub {
            font-size: 0.76rem;
            color: #94A3B8;
            margin: 0.1rem 0 0 0;
        }

        .cb-section-label {
            font-size: 0.72rem;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.08em;
            color: #64748B;
            margin: 1.1rem 0 0.45rem 0;
        }

        .cb-status-card {
            background: rgba(15, 23, 42, 0.75);
            border: 1px solid rgba(148, 163, 184, 0.14);
            border-radius: 10px;
            padding: 0.75rem 0.9rem;
            font-size: 0.82rem;
            color: #CBD5E1;
            margin-top: 0.75rem;
        }

        .cb-status-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 0.35rem;
        }

        .cb-status-row:last-child {
            margin-bottom: 0;
        }

        .cb-badge-ok {
            color: #34D399;
            font-weight: 600;
        }

        .cb-badge-warn {
            color: #FBBF24;
            font-weight: 600;
        }

        /* Welcome / empty state */
        .cb-welcome {
            text-align: center;
            padding: 1rem 1rem 1.25rem 1rem;
        }

        .cb-welcome img {
            width: 72px;
            height: 72px;
            border-radius: 18px;
            margin-bottom: 1rem;
            box-shadow: 0 10px 30px rgba(99, 102, 241, 0.25);
        }

        .cb-welcome-title {
            font-size: clamp(1.75rem, 3.5vw, 2.35rem);
            font-weight: 700;
            letter-spacing: -0.02em;
            background: linear-gradient(135deg, #F8FAFC 25%, #A5B4FC 70%, #C4B5FD 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            margin: 0 0 0.5rem 0;
        }

        .cb-welcome-desc {
            font-size: 1rem;
            color: #94A3B8;
            max-width: 540px;
            margin: 0 auto 0.25rem auto;
            line-height: 1.55;
        }

        /* Chat message bubbles */
        div[data-testid="stChatMessage"] {
            border-radius: 14px;
            padding: 0.95rem 1.1rem;
            margin-bottom: 0.75rem;
            border: 1px solid rgba(148, 163, 184, 0.12);
            background-color: #131826;
        }

        div[data-testid="stChatMessage"]:has(div[data-testid="stChatMessageAvatarUser"]) {
            background: rgba(99, 102, 241, 0.12);
            border-color: rgba(99, 102, 241, 0.26);
        }

        /* Starter prompt buttons in main area */
        .block-container div[data-testid="stButton"] > button {
            height: auto !important;
            min-height: 4.5rem;
            padding: 0.75rem 1rem !important;
            border-radius: 12px;
            border: 1px solid rgba(148, 163, 184, 0.18);
            background-color: rgba(19, 24, 38, 0.85);
            justify-content: flex-start !important;
            align-items: flex-start !important;
            text-align: left !important;
            white-space: normal !important;
            transition: border-color 0.15s ease, background-color 0.15s ease;
        }

        .block-container div[data-testid="stButton"] > button:hover:not(:disabled) {
            border-color: rgba(129, 140, 248, 0.6);
            background-color: rgba(30, 38, 60, 0.92);
        }

        .block-container div[data-testid="stButton"] > button div[data-testid="stMarkdownContainer"],
        .block-container div[data-testid="stButton"] > button p {
            white-space: normal !important;
            overflow: visible !important;
            text-overflow: unset !important;
            text-align: left !important;
            line-height: 1.45 !important;
            font-size: 0.87rem !important;
            color: #94A3B8;
            margin: 0 !important;
            width: 100%;
        }

        .block-container div[data-testid="stButton"] > button strong {
            display: block;
            font-size: 0.95rem;
            font-weight: 600;
            color: #E2E8F0;
            margin-bottom: 0.25rem;
        }

        /* Mobile responsiveness */
        @media (max-width: 640px) {
            .block-container {
                padding-top: 1.25rem;
                padding-left: 0.9rem;
                padding-right: 0.9rem;
            }
            .cb-welcome {
                padding: 1.25rem 0.25rem 1rem 0.25rem;
            }
        }
        </style>
        """,
        unsafe_allow_html=True,
    )


def _new_conversation_record() -> dict:
    """Create a fresh conversation dictionary."""
    return {
        "id": uuid.uuid4().hex[:8],
        "title": "New Chat",
        "messages": [],
    }


def init_session_state() -> None:
    """Initialize Streamlit session state variables for multi-conversation history."""
    if "conversations" not in st.session_state:
        first_chat = _new_conversation_record()
        st.session_state.conversations = {first_chat["id"]: first_chat}
        st.session_state.active_chat_id = first_chat["id"]

    if (
        "active_chat_id" not in st.session_state
        or st.session_state.active_chat_id not in st.session_state.conversations
    ):
        first_id = next(iter(st.session_state.conversations))
        st.session_state.active_chat_id = first_id

    if "pending_prompt" not in st.session_state:
        st.session_state.pending_prompt = None


def get_active_conversation() -> dict:
    """Return the currently active conversation dictionary."""
    return st.session_state.conversations[st.session_state.active_chat_id]


def create_new_conversation() -> None:
    """Start a new conversation or reuse an already-empty active conversation."""
    active = get_active_conversation()
    if not active["messages"]:
        return

    new_chat = _new_conversation_record()
    st.session_state.conversations[new_chat["id"]] = new_chat
    st.session_state.active_chat_id = new_chat["id"]


def clear_current_conversation() -> None:
    """Clear all messages from the active conversation."""
    active = get_active_conversation()
    active["messages"] = []
    active["title"] = "New Chat"


def derive_chat_title(prompt: str) -> str:
    """Build a short, readable conversation title from the user's first prompt."""
    cleaned = " ".join(prompt.split())
    if len(cleaned) <= 34:
        return cleaned
    return f"{cleaned[:31].rstrip()}..."


def build_gemini_history(messages: list[dict]) -> list[types.Content]:
    """Convert stored session messages into Gemini Content history objects."""
    history: list[types.Content] = []
    for msg in messages:
        if msg.get("is_error") or msg.get("skip_history"):
            continue
        role = "model" if msg["role"] == "assistant" else "user"
        history.append(
            types.Content(
                role=role,
                parts=[types.Part.from_text(text=msg["content"])],
            )
        )
    return history


def stream_gemini_reply(
    api_key: str,
    model_name: str,
    history_messages: list[dict],
    user_prompt: str,
) -> Iterator[str]:
    """Stream a multi-turn response from Gemini using the official google-genai SDK."""
    client = genai.Client(api_key=api_key)
    chat = client.chats.create(
        model=model_name,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_INSTRUCTION,
        ),
        history=build_gemini_history(history_messages),
    )

    for chunk in chat.send_message_stream(user_prompt):
        if chunk.text:
            yield chunk.text


def format_api_error(exc: Exception, model_name: str) -> str:
    """Convert SDK or network exceptions into clear, user-friendly guidance."""
    if isinstance(exc, genai_errors.APIError):
        code = getattr(exc, "code", None)
        if code in (401, 403):
            return (
                "Authentication failed. Please check that your `GEMINI_API_KEY` "
                "is valid and has Gemini API access enabled."
            )
        if code == 404:
            return (
                f"The configured model `{model_name}` was not found or is unavailable. "
                "Try setting `GEMINI_MODEL=gemini-2.5-flash` in your environment."
            )
        if code == 429:
            return (
                "Rate limit or quota reached for the Gemini API. "
                "Please wait a moment and try again."
            )
        if code and code >= 500:
            return "The Gemini API is temporarily unavailable. Please try again in a moment."
        return f"The Gemini API returned an error (status {code or 'unknown'}). Please try again."

    message = str(exc).lower()
    if any(term in message for term in ("connect", "timeout", "network", "dns", "ssl")):
        return "Could not reach the Gemini API. Please check your internet connection and try again."

    return "Something went wrong while generating a response. Please try again."


def render_sidebar(logo_b64: str | None, model_name: str, api_key: str | None) -> None:
    """Render application branding, chat management controls, and session history."""
    with st.sidebar:
        logo_html = (
            f'<img src="data:image/png;base64,{logo_b64}" alt="ChatterBox AI logo" />'
            if logo_b64
            else ""
        )
        st.markdown(
            f"""
            <div class="cb-brand">
                {logo_html}
                <div>
                    <div class="cb-brand-title">{APP_TITLE}</div>
                    <div class="cb-brand-sub">AI Assistant</div>
                </div>
            </div>
            """,
            unsafe_allow_html=True,
        )

        active_chat = get_active_conversation()
        has_messages = bool(active_chat["messages"])

        if st.button("＋ New Conversation", type="primary", use_container_width=True):
            create_new_conversation()
            st.rerun()

        if st.button(
            "🗑️ Clear Current Chat",
            use_container_width=True,
            disabled=not has_messages,
        ):
            clear_current_conversation()
            st.rerun()

        # Show conversations from the active session (most recent first)
        chat_items = list(reversed(list(st.session_state.conversations.values())))
        if any(chat["messages"] for chat in chat_items):
            st.markdown('<div class="cb-section-label">Session Chats</div>', unsafe_allow_html=True)
            for chat in chat_items:
                if not chat["messages"] and chat["id"] != active_chat["id"]:
                    continue
                is_current = chat["id"] == active_chat["id"]
                label = f"💬 {chat['title']}"
                if st.button(
                    label,
                    key=f"nav_{chat['id']}",
                    use_container_width=True,
                    type="secondary" if not is_current else "primary",
                ):
                    st.session_state.active_chat_id = chat["id"]
                    st.rerun()

        status_html = (
            '<span class="cb-badge-ok">● Connected</span>'
            if api_key
            else '<span class="cb-badge-warn">● Key Missing</span>'
        )
        msg_count = sum(1 for m in active_chat["messages"] if not m.get("is_error"))
        st.markdown(
            f"""
            <div class="cb-section-label">Configuration</div>
            <div class="cb-status-card">
                <div class="cb-status-row">
                    <span>Status</span>
                    {status_html}
                </div>
                <div class="cb-status-row">
                    <span>Model</span>
                    <code>{model_name}</code>
                </div>
                <div class="cb-status-row">
                    <span>Messages</span>
                    <span>{msg_count}</span>
                </div>
            </div>
            """,
            unsafe_allow_html=True,
        )


def render_missing_key_notice() -> None:
    """Display clear setup instructions when GEMINI_API_KEY is not configured."""
    st.warning(
        "**Gemini API key not found.** ChatterBox AI needs a `GEMINI_API_KEY` to reply.\n\n"
        "- **Local setup:** Copy `.env.example` to `.env` and add your key from "
        "[Google AI Studio](https://aistudio.google.com/apikey).\n"
        "- **Streamlit Community Cloud:** Add `GEMINI_API_KEY = \"your_key\"` in "
        "**App Settings → Secrets**.",
        icon="🔑",
    )


def render_welcome_screen(logo_b64: str | None, api_key: str | None) -> None:
    """Render an attractive empty-state welcome view with starter prompts."""
    logo_html = (
        f'<img src="data:image/png;base64,{logo_b64}" alt="ChatterBox AI" />'
        if logo_b64
        else ""
    )
    st.markdown(
        f"""
        <div class="cb-welcome">
            {logo_html}
            <h1 class="cb-welcome-title">Welcome to {APP_TITLE}</h1>
            <p class="cb-welcome-desc">{APP_TAGLINE}. Ask a question, explore a topic, or pick a prompt below to start chatting.</p>
        </div>
        """,
        unsafe_allow_html=True,
    )

    if not api_key:
        render_missing_key_notice()

    cols = st.columns(2, gap="small")
    for idx, starter in enumerate(STARTER_PROMPTS):
        with cols[idx % 2]:
            if st.button(
                f"**{starter['title']}**  \n{starter['prompt']}",
                key=f"starter_{idx}",
                use_container_width=True,
                disabled=not bool(api_key),
            ):
                st.session_state.pending_prompt = starter["prompt"]
                st.rerun()


def render_chat_history(messages: list[dict], assistant_avatar: str | None) -> None:
    """Display all messages in the active conversation."""
    for msg in messages:
        avatar = assistant_avatar if msg["role"] == "assistant" else "🧑"
        with st.chat_message(msg["role"], avatar=avatar):
            if msg.get("is_error"):
                st.error(msg["content"])
            else:
                st.markdown(msg["content"])


def handle_user_message(
    prompt: str,
    api_key: str | None,
    model_name: str,
    assistant_avatar: str | None,
) -> bool:
    """Validate input, call Gemini with multi-turn context, and update session history."""
    cleaned_prompt = prompt.strip()
    if not cleaned_prompt:
        st.warning("Please enter a non-empty message before sending.")
        return False

    if not api_key:
        render_missing_key_notice()
        return False

    active_chat = get_active_conversation()
    history_before_prompt = list(active_chat["messages"])

    if not active_chat["messages"]:
        active_chat["title"] = derive_chat_title(cleaned_prompt)

    active_chat["messages"].append({"role": "user", "content": cleaned_prompt})
    with st.chat_message("user", avatar="🧑"):
        st.markdown(cleaned_prompt)

    with st.chat_message("assistant", avatar=assistant_avatar):
        response_placeholder = st.empty()
        accumulated_text = ""

        try:
            stream = stream_gemini_reply(
                api_key=api_key,
                model_name=model_name,
                history_messages=history_before_prompt,
                user_prompt=cleaned_prompt,
            )

            # Show loading indicator until the first non-empty text chunk arrives
            with st.spinner("ChatterBox AI is thinking..."):
                for chunk_text in stream:
                    if chunk_text:
                        accumulated_text += chunk_text
                        break

            if accumulated_text:
                response_placeholder.markdown(f"{accumulated_text}▌")

            for chunk_text in stream:
                if chunk_text:
                    accumulated_text += chunk_text
                    response_placeholder.markdown(f"{accumulated_text}▌")

            if not accumulated_text.strip():
                accumulated_text = (
                    "I didn't receive a text response for that request. "
                    "Could you try rephrasing your question?"
                )

            response_placeholder.markdown(accumulated_text)
            active_chat["messages"].append({"role": "assistant", "content": accumulated_text})

        except Exception as exc:
            error_message = format_api_error(exc, model_name)
            response_placeholder.error(error_message)
            active_chat["messages"][-1]["skip_history"] = True
            active_chat["messages"].append(
                {"role": "assistant", "content": error_message, "is_error": True}
            )

    return True


def main() -> None:
    """Entry point for the ChatterBox AI Streamlit application."""
    page_icon = str(LOGO_PATH) if LOGO_PATH.exists() else "💬"
    st.set_page_config(
        page_title=APP_TITLE,
        page_icon=page_icon,
        layout="wide",
        initial_sidebar_state="expanded",
    )

    inject_custom_styles()
    init_session_state()

    api_key = get_config("GEMINI_API_KEY")
    model_name = get_config("GEMINI_MODEL", DEFAULT_MODEL) or DEFAULT_MODEL
    logo_b64 = load_logo_base64(LOGO_PATH)
    assistant_avatar = str(LOGO_PATH) if LOGO_PATH.exists() else "✨"

    render_sidebar(logo_b64=logo_b64, model_name=model_name, api_key=api_key)

    chat_container = st.container()
    user_input = st.chat_input(
        "Message ChatterBox AI...",
        disabled=not bool(api_key),
    )

    incoming_prompt = st.session_state.pending_prompt
    if incoming_prompt is not None:
        st.session_state.pending_prompt = None
    elif user_input is not None:
        incoming_prompt = user_input

    active_chat = get_active_conversation()
    will_start_chat = bool(incoming_prompt and incoming_prompt.strip() and api_key)

    with chat_container:
        if not active_chat["messages"] and not will_start_chat:
            render_welcome_screen(logo_b64=logo_b64, api_key=api_key)
        else:
            if not api_key:
                render_missing_key_notice()
            render_chat_history(active_chat["messages"], assistant_avatar=assistant_avatar)

        if incoming_prompt is not None:
            should_rerun = handle_user_message(
                prompt=incoming_prompt,
                api_key=api_key,
                model_name=model_name,
                assistant_avatar=assistant_avatar,
            )
            if should_rerun:
                st.rerun()


if __name__ == "__main__":
    main()
