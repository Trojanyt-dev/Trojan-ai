const chatListEl = document.getElementById('chatList');
const newChatBtn = document.getElementById('newChatBtn');
const sidebar = document.getElementById('sidebar');
const sidebarToggle = document.getElementById('sidebarToggle');
const chatHeaderEl = document.getElementById('chatHeader');
const messagesEl = document.getElementById('messages');
const messageForm = document.getElementById('messageForm');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const emptyStateEl = document.getElementById('emptyState');
const toastEl = document.getElementById('toast');

const STORAGE_KEY = 'ai-chat-ui-clone-chats';
let chats = [];
let activeChatId = null;
let typingTimeout = null;

function showToast(text, type = 'success', duration = 2300) {
  toastEl.textContent = text;
  toastEl.classList.remove('hidden', 'success', 'error');
  toastEl.classList.add('show', type);

  setTimeout(() => {
    toastEl.classList.remove('show');
    setTimeout(() => toastEl.classList.add('hidden'), 350);
  }, duration);
}

function saveChats() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
}

function loadChats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    chats = raw ? JSON.parse(raw) : [];
  } catch (e) {
    chats = [];
  }
  if (chats.length === 0) {
    createNewChat();
  } else {
    activeChatId = chats[0].id;
  }
  renderChatList();
  renderActiveChat();
}

function createNewChat() {
  const newChat = {
    id: Date.now().toString(),
    title: `Chat ${chats.length + 1}`,
    messages: [],
  };
  chats.unshift(newChat);
  activeChatId = newChat.id;
  saveChats();
  renderChatList();
  renderActiveChat();
  showToast('New chat started');
}

function setActiveChat(id) {
  activeChatId = id;
  renderChatList();
  renderActiveChat();
}

function getActiveChat() {
  return chats.find((c) => c.id === activeChatId);
}

function renderChatList() {
  chatListEl.innerHTML = '';
  chats.forEach((chat) => {
    const card = document.createElement('button');
    card.className = 'chat-card' + (chat.id === activeChatId ? ' active' : '');
    card.innerHTML = `<h4>${chat.title}</h4><small>${chat.messages.length} messages</small>`;
    card.addEventListener('click', () => setActiveChat(chat.id));
    chatListEl.appendChild(card);
  });
}

function formatTimestamp(ts) {
  const d = new Date(ts);
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}

function renderActiveChat() {
  const active = getActiveChat();
  if (!active) {
    messagesEl.innerHTML = '';
    chatHeaderEl.textContent = 'No chat';
    emptyStateEl.classList.remove('hidden');
    return;
  }

  chatHeaderEl.textContent = active.title;

  if (!active.messages.length) {
    messagesEl.innerHTML = '';
    emptyStateEl.classList.remove('hidden');
    return;
  }

  emptyStateEl.classList.add('hidden');
  messagesEl.innerHTML = '';

  active.messages.forEach((msg) => {
    const bubble = document.createElement('article');
    bubble.className = `message ${msg.role}`;

    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.innerHTML = `<div>${msg.role === 'user' ? 'You' : 'AI'}</div><div>${formatTimestamp(msg.time)}</div>`;
    bubble.appendChild(meta);

    const text = document.createElement('div');
    text.innerHTML = escapeHtml(msg.text)
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code>$1</code>');
    bubble.appendChild(text);

    const copyBtn = document.createElement('button');
    copyBtn.className = 'copy-btn';
    copyBtn.innerText = 'Copy';
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(msg.text);
        showToast('Message copied');
      } catch {
        showToast('Copy failed', 'error');
      }
    });
    bubble.appendChild(copyBtn);

    messagesEl.appendChild(bubble);
  });

  scrollToBottom();
}

function scrollToBottom() {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function escapeHtml(unsafe) {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function addMessage(role, text) {
  const active = getActiveChat();
  if (!active) return;
  const message = { role, text, time: Date.now(), id: Date.now() + Math.random() };
  active.messages.push(message);
  saveChats();
  renderActiveChat();
}

const API_URL = 'http://localhost:3000/api/reply';

async function getAIReply(userText) {
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: userText }),
    });

    if (!response.ok) {
      throw new Error(`server response ${response.status}`);
    }

    const payload = await response.json();
    if (payload.reply) return payload.reply;
    throw new Error('No reply from backend');
  } catch (err) {
    console.warn('AI backend failed, using fallback:', err.message || err);
    return transformText(userText);
  }
}

async function simulateAIResponse(userText) {
  const active = getActiveChat();
  if (!active) return;

  const typingIndicator = document.createElement('div');
  typingIndicator.className = 'message ai';
  typingIndicator.innerHTML = '<div class="typing-indicator"><span></span><span></span><span></span></div>';
  messagesEl.appendChild(typingIndicator);
  scrollToBottom();

  const reply = await getAIReply(userText);
  typingIndicator.remove();
  addMessage('ai', reply);
  showToast('AI replied');
}

function transformText(input) {
  if (!input.trim()) return 'Please say something so I can respond!';
  const lower = input.toLowerCase();
  if (lower.includes('hello') || lower.includes('hi')) {
    return 'Hello there! How can I help you with AI-enabled ideas today?';
  }
  if (lower.includes('help')) {
    return 'Sure! I can help with UX, MVP planning, or behavior simulation. Try asking for a project outline.';
  }
  return `You said: "${input}". (This is a simulated response.)`;
}

function handleSendMessage(e) {
  e.preventDefault();

  const text = messageInput.value.trim();
  if (!text) return;

  addMessage('user', text);
  messageInput.value = '';
  sendBtn.disabled = true;

  simulateAIResponse(text);
}

messageInput.addEventListener('input', (e) => {
  sendBtn.disabled = !e.target.value.trim();
});

messageForm.addEventListener('submit', handleSendMessage);

newChatBtn.addEventListener('click', () => {
  if (confirm('Start a new conversation? This will keep old chats.')) {
    createNewChat();
  }
});

sidebarToggle.addEventListener('click', () => {
  sidebar.classList.toggle('open');
});

window.addEventListener('resize', () => {
  if (window.innerWidth > 980) {
    sidebar.classList.remove('open');
  }
});

loadChats();
