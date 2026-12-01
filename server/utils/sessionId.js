// Client-supplied chat session IDs are validated and namespaced by the verified
// Firebase uid so one user can never read another user's analysis history in the
// ML service's SQLite store, even if they guess a session ID.
const SESSION_RE = /^[A-Za-z0-9_-]{8,64}$/;

export function isValidSessionId(id) {
  return typeof id === "string" && SESSION_RE.test(id);
}

export function scopedSessionId(uid, sessionId) {
  if (!sessionId) return undefined;
  return `${uid}:${sessionId}`;
}
