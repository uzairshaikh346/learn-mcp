import { DurableObject } from "cloudflare:workers";

export interface DraftOrderItem {
  productName: string;
  quantity: number;
}

export interface DraftOrder {
  customerEmail?: string;
  items: DraftOrderItem[];
  updatedAt: string;
}

export class UserState extends DurableObject {
  async getDraft(): Promise<DraftOrder | null> {
    return (await this.ctx.storage.get<DraftOrder>("draft")) ?? null;
  }

  async updateDraft(draft: Omit<DraftOrder, "updatedAt">): Promise<DraftOrder> {
    const next: DraftOrder = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    await this.ctx.storage.put("draft", next);
    return next;
  }

  async clearDraft(): Promise<void> {
    await this.ctx.storage.delete("draft");
  }

  async checkRateLimit(limit = 30, windowMs = 60_000): Promise<{ allowed: boolean; remaining: number }> {
    const now = Date.now();
    const bucket = (await this.ctx.storage.get<{ count: number; resetAt: number }>("rate")) ?? {
      count: 0,
      resetAt: now + windowMs,
    };
    if (now > bucket.resetAt) {
      bucket.count = 0;
      bucket.resetAt = now + windowMs;
    }
    if (bucket.count >= limit) {
      return { allowed: false, remaining: 0 };
    }
    bucket.count += 1;
    await this.ctx.storage.put("rate", bucket);
    return { allowed: true, remaining: limit - bucket.count };
  }

  async recordEvent(event: { id: string; type: string; orgId: string; payload: unknown; createdAt: string }) {
    const events = (await this.ctx.storage.get<typeof event[]>("events")) ?? [];
    const next = [event, ...events].slice(0, 50);
    await this.ctx.storage.put("events", next);
    return event;
  }

  async listEvents(limit = 20) {
    const events = (await this.ctx.storage.get<Array<{ id: string; type: string; orgId: string; payload: unknown; createdAt: string }>>("events")) ?? [];
    return events.slice(0, limit);
  }

  async recordAudit(entry: { id: string; actorUserId: string; action: string; detail: string; createdAt: string }) {
    const logs = (await this.ctx.storage.get<typeof entry[]>("audit")) ?? [];
    const next = [entry, ...logs].slice(0, 100);
    await this.ctx.storage.put("audit", next);
    return entry;
  }

  async listAuditLogs(limit = 20) {
    const logs = (await this.ctx.storage.get<Array<{ id: string; actorUserId: string; action: string; detail: string; createdAt: string }>>("audit")) ?? [];
    return logs.slice(0, limit);
  }
}
