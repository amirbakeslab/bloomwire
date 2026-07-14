// Agent auth sessions — a device-authorization-style handshake: the agent
// requests a session, a human approves the short code on /auth, the agent
// polls and receives a bearer token. The contract is published at
// /.well-known/auth.md.

import { randomUUID, randomBytes } from 'node:crypto';

const PENDING_TTL_MS = 10 * 60 * 1000; // human has 10 minutes to approve
const TOKEN_TTL_MS = 60 * 60 * 1000; // tokens live 1 hour

export const KNOWN_SCOPES = ['catalog:read', 'cart:write', 'orders:create'];
const DEFAULT_SCOPES = ['catalog:read', 'cart:write', 'orders:create'];

const sessions = new Map(); // id -> session

export function createSession({ agent_name, scopes } = {}) {
  prune();
  const id = `ases_${randomUUID().slice(0, 12)}`;
  // Explicit scope requests grant only what is known; unknown scopes are
  // ignored, not upgraded (auth.md promises this). Omitted scopes → defaults.
  const explicit = typeof scopes === 'string' && scopes.trim();
  const requested = explicit
    ? [...new Set(scopes.trim().split(/\s+/).filter((s) => KNOWN_SCOPES.includes(s)))]
    : null;
  const session = {
    id,
    agent_name: String(agent_name || 'unnamed-agent').slice(0, 60),
    user_code: makeCode(),
    status: 'pending', // pending | approved | denied | expired
    scopes: requested == null ? DEFAULT_SCOPES : requested.length ? requested : ['catalog:read'],
    verification_uri: '/auth',
    created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + PENDING_TTL_MS).toISOString(),
    token: null,
    token_expires_at: null,
  };
  sessions.set(id, session);
  return session;
}

export function getSession(id) {
  prune();
  return sessions.get(id) || null;
}

export function pendingSessions() {
  prune();
  return [...sessions.values()].filter((s) => s.status === 'pending');
}

export function activeSessions() {
  prune();
  return [...sessions.values()].filter((s) => s.status === 'approved');
}

export function resolveSession(id, approve) {
  prune();
  const s = sessions.get(id);
  if (!s) return null;
  if (s.status !== 'pending') return s;
  if (approve) {
    s.status = 'approved';
    s.token = `bwt_${randomBytes(24).toString('base64url')}`;
    s.token_expires_at = new Date(Date.now() + TOKEN_TTL_MS).toISOString();
  } else {
    s.status = 'denied';
  }
  return s;
}

export function sessionByToken(token) {
  prune();
  if (!token) return null;
  return [...sessions.values()].find((s) => s.status === 'approved' && s.token === token) || null;
}

/** Public view — never leak the token except to the polling agent. */
export function publicView(s, { includeToken = false } = {}) {
  const out = {
    id: s.id,
    agent_name: s.agent_name,
    user_code: s.user_code,
    status: s.status,
    scopes: s.scopes,
    verification_uri: s.verification_uri,
    created_at: s.created_at,
    expires_at: s.expires_at,
  };
  if (s.status === 'approved') {
    out.token_expires_at = s.token_expires_at; // expiry is safe metadata
    if (includeToken) {
      out.token = s.token;
      out.token_type = 'Bearer';
    }
  }
  return out;
}

function makeCode() {
  const alphabet = 'BCDFGHJKMNPQRSTVWXYZ23456789';
  const pick = () => alphabet[Math.floor(Math.random() * alphabet.length)];
  return `${pick()}${pick()}${pick()}${pick()}-${pick()}${pick()}${pick()}${pick()}`;
}

function prune() {
  const now = Date.now();
  for (const s of sessions.values()) {
    if (s.status === 'pending' && Date.parse(s.expires_at) < now) s.status = 'expired';
    if (s.status === 'approved' && Date.parse(s.token_expires_at) < now) s.status = 'expired';
  }
  // keep the map small — drop long-dead sessions
  for (const [id, s] of sessions) {
    if ((s.status === 'expired' || s.status === 'denied') && now - Date.parse(s.created_at) > 30 * 60 * 1000) {
      sessions.delete(id);
    }
  }
}
