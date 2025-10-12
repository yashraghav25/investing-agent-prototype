export type ChatMessage = {
  role: 'user' | 'agent';
  text: string;
  timestamp?: string; // ISO string
  analysis?: any;
};

export type SessionMeta = {
  sessionId: string;
  title?: string;
  preview?: string;
  updatedAt?: string; // ISO
};

const SESSIONS_KEY = 'macrowise:sessions';

export function loadSessions(): SessionMeta[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SessionMeta[];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('loadSessions error', e);
    return [];
  }
}

export function saveSessions(sessions: SessionMeta[]) {
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
  } catch (e) {
    console.error('saveSessions error', e);
  }
}

export function loadMessages(sessionId: string): ChatMessage[] {
  if (!sessionId) return [];
  try {
    const raw = localStorage.getItem(`macrowise:session:${sessionId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatMessage[];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('loadMessages error', e);
    return [];
  }
}

export function saveMessages(sessionId: string, messages: ChatMessage[]) {
  if (!sessionId) return;
  try {
    localStorage.setItem(`macrowise:session:${sessionId}`, JSON.stringify(messages));
  } catch (e) {
    console.error('saveMessages error', e);
  }
}

export function upsertSessionMeta(meta: SessionMeta) {
  const sessions = loadSessions();
  const idx = sessions.findIndex((s) => s.sessionId === meta.sessionId);
  if (idx === -1) sessions.unshift(meta);
  else {
    sessions[idx] = { ...sessions[idx], ...meta };
    // move to front
    const item = sessions.splice(idx, 1)[0];
    sessions.unshift(item);
  }
  saveSessions(sessions);
}

export function removeSession(sessionId: string) {
  const sessions = loadSessions().filter((s) => s.sessionId !== sessionId);
  saveSessions(sessions);
  try {
    localStorage.removeItem(`macrowise:session:${sessionId}`);
  } catch (e) {}
}
