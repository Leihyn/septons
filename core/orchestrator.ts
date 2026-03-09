import { EventEmitter } from 'events';
import cron from 'node-cron';
import http from 'http';
import type { OrchestratorEvents, AgentErrorEvent } from './types';

type JobFn = () => Promise<void>;
type JobStatus = 'idle' | 'running' | 'error';

// ---------------------------------------------------------------------------
// Orchestrator
//
// Owns two responsibilities:
//   1. Scheduling — wraps node-cron so agents can register themselves with
//      a cron expression. Prevents overlapping runs for the same job.
//   2. Event bus — extends EventEmitter so agents can signal each other.
//      e.g. Market Scout emits 'signal:new' → Autonomous Trader reacts.
//
// Also exposes a tiny HTTP health endpoint so the deployment platform
// (Railway, Fly.io, etc.) can verify the service is alive.
// ---------------------------------------------------------------------------
class Orchestrator extends EventEmitter {
  private readonly jobs     = new Map<string, cron.ScheduledTask>();
  private readonly statuses = new Map<string, JobStatus>();

  // ── Scheduling ─────────────────────────────────────────────────────────

  /**
   * Register a cron-scheduled job. The job will not overlap — if a previous
   * run is still active when the next tick fires, that tick is skipped.
   */
  schedule(name: string, cronExpr: string, fn: JobFn): void {
    if (!cron.validate(cronExpr)) {
      throw new Error(`Invalid cron expression for job "${name}": "${cronExpr}"`);
    }
    if (this.jobs.has(name)) {
      throw new Error(`Job "${name}" is already registered`);
    }

    const task = cron.schedule(cronExpr, () => void this.executeJob(name, fn));
    this.jobs.set(name, task);
    this.statuses.set(name, 'idle');
    console.log(`[Orchestrator] Scheduled "${name}" → ${cronExpr}`);
  }

  /**
   * Trigger a job immediately, outside its cron schedule.
   * Useful for testing or for event-driven invocations.
   */
  async trigger(name: string, fn: JobFn): Promise<void> {
    await this.executeJob(name, fn);
  }

  private async executeJob(name: string, fn: JobFn): Promise<void> {
    if (this.statuses.get(name) === 'running') {
      console.log(`[Orchestrator] Skipping "${name}" — previous run still active`);
      return;
    }

    this.statuses.set(name, 'running');
    const start = Date.now();

    try {
      await fn();
      this.statuses.set(name, 'idle');
      console.log(`[Orchestrator] "${name}" finished in ${Date.now() - start}ms`);
    } catch (err) {
      this.statuses.set(name, 'error');
      const event: AgentErrorEvent = { name, error: err };
      this.emit('agent:error', event);
      console.error(`[Orchestrator] "${name}" failed:`, err);
      // Reset so the next scheduled tick can run
      this.statuses.set(name, 'idle');
    }
  }

  stopAll(): void {
    for (const [name, task] of this.jobs) {
      task.stop();
      console.log(`[Orchestrator] Stopped "${name}"`);
    }
    this.jobs.clear();
    this.statuses.clear();
  }

  /** Returns all job statuses as a plain object (for health/status endpoints). */
  getStatuses(): Record<string, JobStatus> {
    return Object.fromEntries(this.statuses);
  }

  // ── Typed event helpers ──────────────────────────────────────────────────

  on<K extends keyof OrchestratorEvents>(event: K, listener: OrchestratorEvents[K]): this {
    return super.on(event, listener as (...args: unknown[]) => void);
  }

  emit<K extends keyof OrchestratorEvents>(
    event: K,
    ...args: Parameters<OrchestratorEvents[K]>
  ): boolean {
    // Visible event bus logging for autonomous agent demo
    if (event === 'signal:new') {
      const sig = args[0] as { platform?: string; marketId?: string; direction?: string; confidence?: number };
      console.log(
        `[Event Bus] ${event} → ${sig.platform ?? '?'}/${(sig.marketId ?? '?').slice(0, 30)} ` +
        `${sig.direction ?? '?'} ${sig.confidence != null ? (sig.confidence * 100).toFixed(0) + '%' : ''}`,
      );
      const listeners = this.listenerCount(event);
      if (listeners > 0) {
        console.log(`[Event Bus] Notifying ${listeners} agent(s): autonomous-trader, portfolio-manager`);
      }
    }
    return super.emit(event, ...args);
  }

  // ── Health server ─────────────────────────────────────────────────────────

  startHealthServer(port = 3001): void {
    const server = http.createServer((req, res) => {
      if (req.method === 'GET' && req.url === '/health') {
        const payload = {
          ok: true,
          uptime: Math.round(process.uptime()),
          jobs: Object.fromEntries(this.statuses),
        };
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(payload));
        return;
      }
      res.writeHead(404);
      res.end();
    });

    server.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE') {
        console.warn(`[Orchestrator] Health port ${port} already in use — skipping`);
      } else {
        throw err;
      }
    });

    server.listen(port, () => {
      console.log(`[Orchestrator] Health → http://localhost:${port}/health`);
    });
  }
}

export const orchestrator = new Orchestrator();
