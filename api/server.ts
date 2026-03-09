// ============================================================================
// API Server
//
// Hono HTTP + WebSocket server on API_PORT (default 3000).
//
// Routes:
//   GET  /health          — service status
//   GET  /signals         — recent active signals (public)
//   GET  /signals/:id     — single signal (public)
//   POST /ask             — Intelligence Advisor (starter+)
//   GET  /agents/status   — cron job statuses (auth required)
//   GET  /agents/logs     — recent logs (auth required)
//   WS   /ws              — real-time signal push (pro)
// ============================================================================

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { WebSocketServer, type WebSocket } from 'ws';
import type { Server } from 'http';

import { healthHandler }               from './routes/health';
import { listSignals, getSignal, createSignal, getTrending } from './routes/signals';
import { askHandler }                  from './routes/ask';
import { agentStatus, agentLogs, agentTrigger } from './routes/agents';
import { listPositions, listAllocations } from './routes/data';
import { requireAuth, requireStarter, optionalAuth } from './middleware/auth';
import { rateLimit }              from './middleware/ratelimit';
import { getTenantByKey }         from '../config/tenants';

const app = new Hono();

// ── CORS ──────────────────────────────────────────────────────────────────────
// CORS_ORIGIN env var controls allowed origins. Defaults to '*' for local dev.
// Production: set to your frontend domain (e.g. 'https://septons.xyz').
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? '*';
app.use('*', cors({
  origin: CORS_ORIGIN,
  allowHeaders: ['Content-Type', 'X-API-Key'],
}));

// ── Rate limiting ─────────────────────────────────────────────────────────────
app.use('*', rateLimit);

// ── Routes ────────────────────────────────────────────────────────────────────

app.get('/health', healthHandler);

// Signals: public read-only
app.get('/signals',     optionalAuth, listSignals);
app.get('/signals/:id', optionalAuth, getSignal);
app.post('/signals',    requireAuth,  createSignal);
app.get('/trending',    optionalAuth, getTrending);

// Intelligence Advisor: starter+
app.post('/ask', requireStarter, askHandler);

// Trader positions + Portfolio allocations: auth required
app.get('/positions',   requireAuth, listPositions);
app.get('/allocations', requireAuth, listAllocations);

// Agent management: auth required
app.get('/agents/status',          requireAuth, agentStatus);
app.get('/agents/logs',            requireAuth, agentLogs);
app.post('/agents/:name/trigger',  requireAuth, agentTrigger);

// ── WebSocket clients ─────────────────────────────────────────────────────────
const wsClients = new Set<WebSocket>();

export function broadcast(data: unknown): void {
  const msg = JSON.stringify(data);
  for (const ws of wsClients) {
    if (ws.readyState === 1 /* OPEN */) {
      ws.send(msg);
    }
  }
}

// ── Server startup ────────────────────────────────────────────────────────────

export function startApiServer(port = 3000): void {
  const server = serve({
    fetch: app.fetch,
    port,
  }) as unknown as Server;

  // Attach WebSocket server to the same HTTP server
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    // Auth via X-API-Key header (preferred) or first message (fallback).
    // Query-param auth removed — API keys in URLs leak into logs and browser history.
    const headerKey = req.headers['x-api-key'] as string | undefined;
    const tenant = headerKey ? getTenantByKey(headerKey) : undefined;

    if (tenant && tenant.tier === 'pro') {
      // Authenticated via header — ready immediately
      wsClients.add(ws);
      ws.send(JSON.stringify({ type: 'connected', tenant: tenant.name }));
    } else {
      // Wait for auth message: { type: 'auth', apiKey: '...' }
      const authTimeout = setTimeout(() => {
        ws.close(4003, 'Authentication timeout — send { type: "auth", apiKey: "..." }');
      }, 10_000);

      ws.once('message', (data) => {
        clearTimeout(authTimeout);
        try {
          const msg = JSON.parse(data.toString());
          if (msg.type !== 'auth' || !msg.apiKey) {
            ws.close(4003, 'First message must be { type: "auth", apiKey: "..." }');
            return;
          }
          const msgTenant = getTenantByKey(msg.apiKey);
          if (!msgTenant || msgTenant.tier !== 'pro') {
            ws.close(4003, 'Pro tier required for WebSocket');
            return;
          }
          wsClients.add(ws);
          ws.send(JSON.stringify({ type: 'connected', tenant: msgTenant.name }));
        } catch {
          ws.close(4003, 'Invalid auth message');
        }
      });
    }

    ws.on('close', () => wsClients.delete(ws));
    ws.on('error', () => wsClients.delete(ws));
  });

  console.log(`[API] HTTP + WebSocket → http://localhost:${port}`);
}
