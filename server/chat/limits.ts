// Limits for the chat assistant: questions per visitor, and an estimate of the free Cloudflare quota used today.

/** Counts answered questions per visitor in two sliding windows (a minute and a day). Refused tries are not counted. */
export class VisitorLimits {
  private hits = new Map<string, number[]>();
  constructor(
    private perMinute: number,
    private perDay: number
  ) {}

  /** Returns null when the visitor may ask now, otherwise which limit was reached and how many seconds to wait. */
  check(key: string, now: number): { limit: 'minute' | 'day'; wait: number } | null {
    const day = (this.hits.get(key) ?? []).filter((t) => now - t < 86_400_000);
    this.hits.set(key, day);
    if (day.length >= this.perDay) return { limit: 'day', wait: Math.ceil((86_400_000 - (now - day[0])) / 1000) };
    const minute = day.filter((t) => now - t < 60_000);
    if (minute.length >= this.perMinute) return { limit: 'minute', wait: Math.max(1, Math.ceil((60_000 - (now - minute[0])) / 1000)) };
    return null;
  }

  /** Records one question for the visitor. */
  count(key: string, now: number): void {
    const list = this.hits.get(key) ?? [];
    list.push(now);
    this.hits.set(key, list);
    if (this.hits.size > 5000) {
      for (const [k, v] of this.hits) if (v.every((t) => now - t >= 86_400_000)) this.hits.delete(k);
    }
  }
}

// Catalog prices in US dollars per million tokens (read from the Cloudflare API on 2026-12-19), and the neuron price.
// These are estimates: the real count is only shown in the Cloudflare dashboard.
const PRICES: Record<string, { in: number; out: number }> = {
  '@cf/google/gemma-4-26b-a4b-it': { in: 0.1, out: 0.3 },
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast': { in: 0.293, out: 2.253 },
  '@cf/baai/bge-m3': { in: 0.0118, out: 0 }
};
const USD_PER_1000_NEURONS = 0.011;

/** Estimated neurons for one call, from the token counts the API reports. */
export function neuronsFor(model: string, promptTokens: number, completionTokens: number): number {
  const p = PRICES[model];
  if (!p) return 0;
  const usd = (promptTokens * p.in + completionTokens * p.out) / 1_000_000;
  return (usd / USD_PER_1000_NEURONS) * 1000;
}

/**
 * Keeps an estimate of today's Cloudflare use (the free quota restarts at 00:00 UTC). Answers stop a little before the
 * judge does, so that a question is never answered after its safety check could no longer run.
 * When Cloudflare refuses because it says the quota is gone, it is left alone for a while and then tried again: on
 * 2026-12-20 it refused at about 3,500 of 10,000 neurons (its own dashboard showed 3.56k used).
 */
export class DailyBudget {
  private day = '';
  private used = 0;
  private pausedUntil = 0;
  constructor(
    private answerStop: number,
    private judgeStop: number,
    private retryMs = 30 * 60_000
  ) {}

  private roll(now: number) {
    const d = new Date(now).toISOString().slice(0, 10);
    if (d !== this.day) {
      this.day = d;
      this.used = 0;
      this.pausedUntil = 0;
    }
  }

  add(neurons: number, now: number) {
    this.roll(now);
    this.used += neurons;
  }

  canAnswer(now: number) {
    this.roll(now);
    return now >= this.pausedUntil && this.used < this.answerStop;
  }

  canJudge(now: number) {
    this.roll(now);
    return now >= this.pausedUntil && this.used < this.judgeStop;
  }

  /** Called when Cloudflare itself refuses because the quota is gone: nothing is sent to it until the pause ends. */
  exhaust(now: number) {
    this.roll(now);
    this.pausedUntil = now + this.retryMs;
  }

  paused(now: number) {
    this.roll(now);
    return now < this.pausedUntil;
  }

  usedToday(now: number) {
    this.roll(now);
    return Math.round(this.used);
  }
}

/** A simple per-day counter (UTC), used for the Groq backup, which allows a fixed number of requests a day. */
export class DailyCounter {
  private day = '';
  private n = 0;
  constructor(private max: number) {}
  take(now: number): boolean {
    const d = new Date(now).toISOString().slice(0, 10);
    if (d !== this.day) {
      this.day = d;
      this.n = 0;
    }
    if (this.n >= this.max) return false;
    this.n++;
    return true;
  }
}
