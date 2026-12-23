// Daily e-mail to the owner with the chat questions worth a look: questions the site could not answer, and the
// questions the assistant refused (private questions, rule-breaking tricks, off-topic questions). Kept in memory only
// (no file, no disk) and sent once a day and before the server stops. No IP address, visitor id, answer or full
// conversation is kept. Text is sent as the visitor wrote it (the owner decided not to remove e-mail addresses or
// phone numbers).
import type { Lang } from './service';

export type DigestKind = 'unanswered' | 'private' | 'injection' | 'offtopic';
export const DIGEST_KINDS: DigestKind[] = ['unanswered', 'private', 'injection', 'offtopic'];

export interface DigestRow {
  at: number;
  kind: DigestKind;
  lang: Lang;
  question: string;
  /** The visitor's question just before this one, if any. */
  before?: string;
}

/** Anything with a sendMail method (nodemailer transporter or a test double). */
export interface DigestMailer {
  sendMail(message: Record<string, unknown>): Promise<unknown>;
}

const LIMITS: Record<DigestKind, number> = { unanswered: 50, private: 30, injection: 30, offtopic: 30 };
const none = (): Record<DigestKind, number> => ({ unanswered: 0, private: 0, injection: 0, offtopic: 0 });

export class QuestionDigest {
  private rows: DigestRow[] = [];
  private extra = none();

  constructor(private limits: Record<DigestKind, number> = LIMITS) {}

  add(kind: DigestKind, question: string, lang: Lang, before: string | undefined, at: number) {
    const text = question.replace(/\s+/g, ' ').trim().slice(0, 400);
    if (!text) return;
    if (this.rows.filter((r) => r.kind === kind).length >= this.limits[kind]) {
      this.extra[kind]++;
      return;
    }
    const prev = before?.replace(/\s+/g, ' ').trim().slice(0, 400);
    this.rows.push({ at, kind, lang, question: text, before: prev || undefined });
  }

  get size() {
    return this.rows.length + DIGEST_KINDS.reduce((n, k) => n + this.extra[k], 0);
  }

  /** Puts a batch back after a failed send (older questions first), so the next try sends them too. */
  putBack(batch: { rows: DigestRow[]; extra: Record<DigestKind, number> }) {
    const newer = { rows: this.rows, extra: this.extra };
    this.rows = [];
    this.extra = none();
    for (const b of [batch, newer]) {
      for (const r of b.rows) this.add(r.kind, r.question, r.lang, r.before, r.at);
      for (const k of DIGEST_KINDS) this.extra[k] += b.extra[k];
    }
  }

  /** Hands over everything collected so far and starts empty again. */
  take(): { rows: DigestRow[]; extra: Record<DigestKind, number> } {
    const out = { rows: this.rows, extra: this.extra };
    this.rows = [];
    this.extra = none();
    return out;
  }
}

const escapeHtml = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const time = (at: number) => new Date(at).toISOString().slice(11, 16);

const TITLES: Record<DigestKind, string> = {
  unanswered: 'Questions the site could not answer',
  private: 'Private questions the assistant refused (not answered)',
  injection: 'Rule-breaking tricks the assistant refused',
  offtopic: 'Off-topic questions the assistant refused'
};
const SHORT: Record<DigestKind, string> = { unanswered: 'unanswered', private: 'private', injection: 'tricks', offtopic: 'off-topic' };

/** Builds the e-mail (subject, plain text and HTML) for one batch. */
export function digestMail(batch: { rows: DigestRow[]; extra: Record<DigestKind, number> }, at: number) {
  const date = new Date(at).toISOString().slice(0, 10);
  const count = (k: DigestKind) => batch.rows.filter((r) => r.kind === k).length + batch.extra[k];
  const subject = `[Portfolio Assistant] ${DIGEST_KINDS.map((k) => `${count(k)} ${SHORT[k]}`).join(', ')} (${date})`;

  const text: string[] = [subject, ''];
  const html: string[] = [`<div style="font-family: Arial, sans-serif; color: #0f172a; font-size: 14px;">`];
  DIGEST_KINDS.forEach((kind, i) => {
    const rows = batch.rows.filter((r) => r.kind === kind);
    const more = batch.extra[kind];
    text.push(`${i + 1}. ${TITLES[kind]}`);
    html.push(`<h3 style="margin: 18px 0 6px; font-size: 15px;${kind === 'unanswered' ? '' : ' color: #8a2b20;'}">${i + 1}. ${TITLES[kind]}</h3>`);
    if (!rows.length && !more) {
      text.push('   None.', '');
      html.push(`<p style="margin: 0; color: #64748b;">None.</p>`);
      return;
    }
    html.push(`<table style="border-collapse: collapse; width: 100%;"><tr>${['Time (UTC)', 'Lang', 'Question', 'Asked just before'].map((h) => `<th style="text-align: left; padding: 5px; border-bottom: 1px solid #e2e8f0; color: #475569;">${h}</th>`).join('')}</tr>`);
    for (const r of rows) {
      text.push(`   ${time(r.at)} UTC  ${r.lang.toUpperCase()}  ${r.question}${r.before ? `   (before: ${r.before})` : ''}`);
      html.push(`<tr>${[time(r.at), r.lang.toUpperCase(), r.question, r.before ?? '-'].map((c) => `<td style="padding: 5px; border-bottom: 1px solid #f1f5f9; vertical-align: top;">${escapeHtml(c)}</td>`).join('')}</tr>`);
    }
    html.push('</table>');
    if (more) {
      text.push(`   ...and ${more} more (not listed).`);
      html.push(`<p style="margin: 6px 0 0; color: #64748b;">...and ${more} more (not listed).</p>`);
    }
    text.push('');
  });
  const note = 'No IP addresses or full conversations are kept.';
  text.push(note);
  html.push(`<p style="margin-top: 14px; font-size: 12px; color: #64748b;">${note}</p></div>`);
  return { subject, text: text.join('\n'), html: html.join('') };
}

/** Milliseconds until the next hh:00 UTC. */
export function msUntilHour(hourUtc: number, now: number): number {
  const next = new Date(now);
  next.setUTCHours(hourUtc, 0, 0, 0);
  if (next.getTime() <= now) next.setUTCDate(next.getUTCDate() + 1);
  return next.getTime() - now;
}

/**
 * Sends the digest every day at sendHourUtc (default 06:00 UTC = 08:00 in Finland in winter) and when flush() is
 * called (the server calls it before stopping). Nothing is sent on a day without questions. When sending fails, the
 * questions are kept and sent again after retryMs (default one hour).
 */
export function startDigest(opts: {
  digest: QuestionDigest;
  mailer: DigestMailer;
  recipient: string;
  from?: string;
  sendHourUtc?: number;
  retryMs?: number;
  now?: () => number;
  log?: (line: string) => void;
}) {
  const now = opts.now ?? (() => Date.now());
  const log = opts.log ?? (() => {});
  let timer: NodeJS.Timeout | null = null;
  let retry: NodeJS.Timeout | null = null;

  async function flush() {
    if (!opts.digest.size) return;
    const batch = opts.digest.take();
    const mail = digestMail(batch, now());
    try {
      await opts.mailer.sendMail({ from: opts.from || `"Portfolio Assistant" <${opts.recipient}>`, to: opts.recipient, subject: mail.subject, text: mail.text, html: mail.html });
      log(`[chat] Daily question e-mail sent (${batch.rows.length} listed).`);
    } catch (err) {
      opts.digest.putBack(batch);
      log(`[chat] Daily question e-mail FAILED: ${(err as Error).message}. The questions are kept and sent again later.`);
      if (!retry) {
        retry = setTimeout(() => {
          retry = null;
          void flush();
        }, opts.retryMs ?? 60 * 60_000);
        retry.unref?.();
      }
    }
  }

  function schedule() {
    timer = setTimeout(() => {
      void flush().finally(schedule);
    }, msUntilHour(opts.sendHourUtc ?? 6, now()));
    timer.unref?.();
  }
  schedule();

  return {
    flush,
    stop() {
      if (timer) clearTimeout(timer);
      if (retry) clearTimeout(retry);
    }
  };
}
