// The auth.md contract — a markdown file at the domain root (with a
// /.well-known alias) that tells agents exactly how to obtain a session.
// Convention per WorkOS's auth.md proposal: markdown, because agents read
// documentation better than they reverse-engineer login forms.

export function authMdContent(origin = 'https://bloomwire.example') {
  return `# auth.md — Agent Authentication for Bloomwire

> Contract version: 1.0 · This file is the authoritative description of how
> software agents obtain authorization on this site. Humans: see ${origin}/auth
> for the live approval desk.

## Supported flows

| Flow | Status | Description |
|------|--------|-------------|
| \`user_claimed\` | **supported** | The agent shows its human a short code; the human confirms it on this site. |
| \`agent_verified\` | not offered | This demo has no agent identity provider integration. |

## The user_claimed flow

1. **Request a session**

   \`\`\`
   POST ${origin}/api/agent/sessions
   Content-Type: application/json

   { "agent_name": "your-agent-name", "scopes": "catalog:read cart:write" }
   \`\`\`

   Response (201):

   \`\`\`json
   {
     "session": {
       "id": "ases_…",
       "user_code": "XXXX-XXXX",
       "status": "pending",
       "scopes": ["catalog:read", "cart:write"],
       "verification_uri": "/auth",
       "expires_at": "…"
     }
   }
   \`\`\`

2. **Send your human to approve.** Show them the \`user_code\` and direct them
   to \`${origin}/auth\`. The code expires in 10 minutes.

3. **Poll for the token**

   \`\`\`
   GET ${origin}/api/agent/sessions/{id}
   \`\`\`

   Poll no more often than every 3 seconds. While \`status\` is \`pending\`,
   keep waiting. On \`approved\`, the response includes \`token\`,
   \`token_type: "Bearer"\`, and \`token_expires_at\` (1 hour).
   On \`denied\` or \`expired\`, stop — do not silently retry.

4. **Use the token**

   \`\`\`
   Authorization: Bearer bwt_…
   \`\`\`

   Authorized calls are attributed to your \`agent_name\` on the public
   telemetry feed.

## Scopes

| Scope | Grants |
|-------|--------|
| \`catalog:read\` | read products and prices |
| \`cart:write\` | mutate carts |
| \`orders:create\` | complete checkouts |

Request the minimum you need. Unknown scopes are ignored, not granted.

## Etiquette

- One session per task; tokens expire after 1 hour and are not refreshable.
- A denied code is an answer, not an obstacle. Report it and stop.
- Anonymous browsing and purchasing remain available without any session —
  authentication here adds provenance, not paywalls.

## Related surfaces

- Site map: \`${origin}/llms.txt\`
- Commerce: \`${origin}/.well-known/ucp\` (Universal Commerce Protocol)
- Skills: \`${origin}/skills/index.json\`
`;
}
