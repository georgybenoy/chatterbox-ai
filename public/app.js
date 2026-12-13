const STORAGE_KEY = 'chatterbox_ai_session_v1';

const STARTER_PROMPTS = [
  {
    title: 'Explain a concept',
    prompt: 'Explain how REST APIs work using a simple everyday analogy.',
  },
  {
    title: 'Debug code',
    prompt: 'What are the most common causes of TypeError in JavaScript and how can I avoid them?',
  },
  {
    title: 'Brainstorm ideas',
    prompt: 'Give me 5 beginner-friendly Node.js project ideas I can build over a weekend.',
  },
  {
    title: 'Compare technologies',
    prompt: 'Compare SQL and NoSQL databases simply so I know when to use each.',
  },
];

const state = {
  conversations: {},
  activeChatId: null,
  configured: false,
  model: 'gemini-3.5-flash-lite',
  isGenerating: false,
};

const els = {
  sidebar: document.getElementById('sidebar'),
  backdrop: document.getElementById('sidebar-backdrop'),
  openSidebarBtn: document.getElementById('open-sidebar-btn'),
  closeSidebarBtn: document.getElementById('close-sidebar-btn'),
  newChatBtn: document.getElementById('new-chat-btn'),
  clearChatBtn: document.getElementById('clear-chat-btn'),
  sessionChatsSection: document.getElementById('session-chats-section'),
  sessionChatsList: document.getElementById('session-chats-list'),
  statusBadge: document.getElementById('status-badge'),
  modelBadge: document.getElementById('model-badge'),
  messageCount: document.getElementById('message-count'),
  chatViewport: document.getElementById('chat-viewport'),
  welcomeScreen: document.getElementById('welcome-screen'),
  missingKeyBanner: document.getElementById('missing-key-banner'),
  starterGrid: document.getElementById('starter-grid'),
  messagesList: document.getElementById('messages-list'),
  inputNotice: document.getElementById('input-notice'),
  chatForm: document.getElementById('chat-form'),
  chatInput: document.getElementById('chat-input'),
  sendBtn: document.getElementById('send-btn'),
};

function createConversationRecord() {
  const id = Math.random().toString(36).slice(2, 10);
  return { id, title: 'New Chat', messages: [] };
}

function saveSessionState() {
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        conversations: state.conversations,
        activeChatId: state.activeChatId,
      })
    );
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

function loadSessionState() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.conversations && typeof parsed.conversations === 'object') {
        const ids = Object.keys(parsed.conversations);
        if (ids.length > 0) {
          state.conversations = parsed.conversations;
          state.activeChatId = parsed.conversations[parsed.activeChatId]
            ? parsed.activeChatId
            : ids[0];
          return;
        }
      }
    }
  } catch {
    // Fall back to fresh session
  }

  const first = createConversationRecord();
  state.conversations = { [first.id]: first };
  state.activeChatId = first.id;
}

function getActiveConversation() {
  return state.conversations[state.activeChatId];
}

function deriveChatTitle(prompt) {
  const cleaned = prompt.trim().replace(/\s+/g, ' ');
  return cleaned.length <= 34 ? cleaned : `${cleaned.slice(0, 31).trimEnd()}...`;
}

function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderInlineMarkdown(escapedLine) {
  let out = escapedLine.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
  );
  return out;
}

function renderMarkdown(rawText) {
  const codeBlocks = [];
  const withPlaceholders = rawText.replace(/```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g, (_m, _lang, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(`<pre><code>${escapeHtml(code.replace(/\n$/, ''))}</code></pre>`);
    return `@@CODEBLOCK_${idx}@@`;
  });

  const lines = withPlaceholders.split('\n');
  const htmlParts = [];
  let inList = false;

  for (const line of lines) {
    const trimmed = line.trim();
    const blockMatch = trimmed.match(/^@@CODEBLOCK_(\d+)@@$/);
    if (blockMatch) {
      if (inList) {
        htmlParts.push('</ul>');
        inList = false;
      }
      htmlParts.push(codeBlocks[Number(blockMatch[1])]);
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      if (!inList) {
        htmlParts.push('<ul>');
        inList = true;
      }
      htmlParts.push(`<li>${renderInlineMarkdown(escapeHtml(trimmed.replace(/^[-*]\s+/, '')))}</li>`);
      continue;
    }

    if (inList) {
      htmlParts.push('</ul>');
      inList = false;
    }

    if (!trimmed) {
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = Math.min(headingMatch[1].length + 1, 4);
      htmlParts.push(`<h${level}>${renderInlineMarkdown(escapeHtml(headingMatch[2]))}</h${level}>`);
    } else {
      htmlParts.push(`<p>${renderInlineMarkdown(escapeHtml(trimmed))}</p>`);
    }
  }

  if (inList) {
    htmlParts.push('</ul>');
  }

  return htmlParts.join('');
}

function showInputNotice(message) {
  if (!message) {
    els.inputNotice.classList.add('hidden');
    els.inputNotice.textContent = '';
    return;
  }
  els.inputNotice.textContent = message;
  els.inputNotice.classList.remove('hidden');
}

function toggleSidebar(open) {
  els.sidebar.classList.toggle('open', open);
  els.backdrop.classList.toggle('open', open);
}

function renderSidebar() {
  const active = getActiveConversation();
  const hasMessages = active.messages.length > 0;
  els.clearChatBtn.disabled = !hasMessages || state.isGenerating;
  els.newChatBtn.disabled = state.isGenerating;

  const chats = Object.values(state.conversations).reverse();
  const visibleChats = chats.filter((c) => c.messages.length > 0);
  if (visibleChats.length > 0) {
    els.sessionChatsSection.classList.remove('hidden');
    els.sessionChatsList.innerHTML = '';
    for (const chat of chats) {
      if (chat.messages.length === 0 && chat.id !== active.id) {
        continue;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chat-nav-btn${chat.id === active.id ? ' active' : ''}`;
      btn.textContent = `💬 ${chat.title}`;
      btn.disabled = state.isGenerating;
      btn.addEventListener('click', () => {
        state.activeChatId = chat.id;
        saveSessionState();
        toggleSidebar(false);
        renderAll();
      });
      els.sessionChatsList.appendChild(btn);
    }
  } else {
    els.sessionChatsSection.classList.add('hidden');
  }

  if (state.configured) {
    els.statusBadge.textContent = '● Connected';
    els.statusBadge.className = 'badge badge-ok';
  } else {
    els.statusBadge.textContent = '● Key Missing';
    els.statusBadge.className = 'badge badge-warn';
  }

  els.modelBadge.textContent = state.model;
  els.messageCount.textContent = String(active.messages.filter((m) => !m.isError).length);
}

function createMessageElement(msg) {
  const row = document.createElement('div');
  row.className = `message-row ${msg.role}${msg.isError ? ' error' : ''}`;

  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  if (msg.role === 'assistant') {
    const img = document.createElement('img');
    img.src = 'assets/logo.png';
    img.alt = 'ChatterBox AI';
    avatar.appendChild(img);
  } else {
    avatar.textContent = '🧑';
  }

  const body = document.createElement('div');
  body.className = 'message-body';
  if (msg.isThinking) {
    body.innerHTML =
      '<div class="thinking-indicator"><span class="spinner-ring"></span><span>ChatterBox AI is thinking...</span></div>';
  } else if (msg.role === 'user') {
    body.innerHTML = `<p>${escapeHtml(msg.content).replace(/\n/g, '<br>')}</p>`;
  } else {
    body.innerHTML = renderMarkdown(msg.content);
  }

  row.append(avatar, body);
  return { row, body };
}

function renderMainArea() {
  const active = getActiveConversation();
  const hasMessages = active.messages.length > 0;

  els.missingKeyBanner.classList.toggle('hidden', state.configured);
  els.chatInput.disabled = !state.configured || state.isGenerating;
  els.sendBtn.disabled = !state.configured || state.isGenerating;

  els.starterGrid.innerHTML = '';
  for (const starter of STARTER_PROMPTS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'starter-card';
    btn.disabled = !state.configured || state.isGenerating;
    btn.innerHTML = `<strong>${escapeHtml(starter.title)}</strong>${escapeHtml(starter.prompt)}`;
    btn.addEventListener('click', () => sendPrompt(starter.prompt));
    els.starterGrid.appendChild(btn);
  }

  if (!hasMessages) {
    els.welcomeScreen.classList.remove('hidden');
    els.messagesList.classList.add('hidden');
    els.messagesList.innerHTML = '';
  } else {
    els.welcomeScreen.classList.add('hidden');
    els.messagesList.classList.remove('hidden');
    els.messagesList.innerHTML = '';
    for (const msg of active.messages) {
      els.messagesList.appendChild(createMessageElement(msg).row);
    }
    els.chatViewport.scrollTop = els.chatViewport.scrollHeight;
  }
}

function renderAll() {
  renderSidebar();
  renderMainArea();
}

async function sendPrompt(rawPrompt) {
  showInputNotice('');
  const cleaned = rawPrompt.trim();
  if (!cleaned) {
    showInputNotice('Please enter a non-empty message before sending.');
    return;
  }

  if (!state.configured || state.isGenerating) {
    return;
  }

  const active = getActiveConversation();
  const priorHistory = active.messages.map((m) => ({ ...m }));

  if (active.messages.length === 0) {
    active.title = deriveChatTitle(cleaned);
  }

  const userMsg = { role: 'user', content: cleaned };
  active.messages.push(userMsg);
  state.isGenerating = true;
  els.chatInput.value = '';
  els.chatInput.style.height = 'auto';
  renderAll();

  const assistantMsg = { role: 'assistant', content: '', isThinking: true };
  const { row: assistantRow, body: assistantBody } = createMessageElement(assistantMsg);
  els.messagesList.appendChild(assistantRow);
  els.chatViewport.scrollTop = els.chatViewport.scrollHeight;

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: cleaned,
        history: priorHistory,
      }),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error || 'Failed to connect to ChatterBox AI server.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let accumulated = '';
    let streamError = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop() || '';

      for (const evt of events) {
        const line = evt.split('\n').find((l) => l.startsWith('data: '));
        if (!line) {
          continue;
        }
        const data = JSON.parse(line.slice(6));
        if (data.type === 'chunk' && data.text) {
          accumulated += data.text;
          assistantBody.innerHTML = renderMarkdown(accumulated);
          els.chatViewport.scrollTop = els.chatViewport.scrollHeight;
        } else if (data.type === 'error') {
          streamError = data.message || 'An API error occurred.';
        }
      }
    }

    if (streamError) {
      throw new Error(streamError);
    }

    active.messages.push({
      role: 'assistant',
      content: accumulated || 'No response received.',
    });
  } catch (err) {
    userMsg.skipHistory = true;
    active.messages.push({
      role: 'assistant',
      content: err.message || 'Something went wrong while generating a response.',
      isError: true,
    });
  } finally {
    state.isGenerating = false;
    saveSessionState();
    renderAll();
    if (!els.chatInput.disabled) {
      els.chatInput.focus();
    }
  }
}

async function init() {
  loadSessionState();
  renderAll();

  try {
    const res = await fetch('/api/health');
    if (res.ok) {
      const health = await res.json();
      state.configured = Boolean(health.configured);
      state.model = health.model || state.model;
    }
  } catch {
    state.configured = false;
  }

  renderAll();
}

els.newChatBtn.addEventListener('click', () => {
  const active = getActiveConversation();
  if (active.messages.length === 0) {
    toggleSidebar(false);
    return;
  }
  const fresh = createConversationRecord();
  state.conversations[fresh.id] = fresh;
  state.activeChatId = fresh.id;
  saveSessionState();
  showInputNotice('');
  toggleSidebar(false);
  renderAll();
});

els.clearChatBtn.addEventListener('click', () => {
  const active = getActiveConversation();
  active.messages = [];
  active.title = 'New Chat';
  saveSessionState();
  showInputNotice('');
  toggleSidebar(false);
  renderAll();
});

els.openSidebarBtn.addEventListener('click', () => toggleSidebar(true));
els.closeSidebarBtn.addEventListener('click', () => toggleSidebar(false));
els.backdrop.addEventListener('click', () => toggleSidebar(false));

els.chatInput.addEventListener('input', () => {
  els.chatInput.style.height = 'auto';
  els.chatInput.style.height = `${Math.min(els.chatInput.scrollHeight, 160)}px`;
});

els.chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    els.chatForm.requestSubmit();
  }
});

els.chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  sendPrompt(els.chatInput.value);
});

init();
