// Live telemetry bus — every agent-visible action on the server publishes here,
// and every open browser tab renders it in the Agent Telemetry HUD via SSE.

let nextId = 1;
const RING_MAX = 200;
const ring = [];
const clients = new Set();

/**
 * @param {object} evt
 * @param {string} evt.source  webmcp | ucp | auth | skills | discovery | commerce | system
 * @param {string} evt.kind    tool_call | api | lifecycle | check
 * @param {string} evt.title   short mono-friendly headline
 * @param {string} [evt.detail] one-line human detail
 * @param {string} [evt.tone]  ok | info | warn | agent
 * @param {object} [evt.meta]  small JSON payload shown in the HUD expander
 */
export function publish(evt) {
  const full = {
    id: nextId++,
    ts: new Date().toISOString(),
    tone: 'info',
    ...evt,
  };
  ring.push(full);
  if (ring.length > RING_MAX) ring.shift();
  const frame = `id: ${full.id}\nevent: telemetry\ndata: ${JSON.stringify(full)}\n\n`;
  for (const res of clients) {
    try {
      res.write(frame);
    } catch {
      clients.delete(res);
    }
  }
  return full;
}

export function recentEvents(limit = 40) {
  return ring.slice(-limit);
}

export function clientCount() {
  return clients.size;
}

/** Express handler for GET /api/telemetry/stream */
export function sseHandler(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(`retry: 2000\n\n`);
  // replay recent history so a fresh tab shows context immediately
  for (const evt of recentEvents(25)) {
    res.write(`id: ${evt.id}\nevent: telemetry\ndata: ${JSON.stringify(evt)}\n\n`);
  }
  clients.add(res);
  const ping = setInterval(() => {
    try {
      res.write(`: ping ${Date.now()}\n\n`);
    } catch {
      /* cleaned up below */
    }
  }, 25000);
  req.on('close', () => {
    clearInterval(ping);
    clients.delete(res);
  });
}
