# Security and privacy

## What the server does

- **Content-Security-Policy** in production: only scripts, styles, images, fonts and connections from the site itself. There are no inline scripts or styles and no third-party hosts. The server also sends `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `X-Frame-Options` and, over HTTPS, HSTS.
- **Contact form** (`POST /api/contact`): the request must come from the site itself (other origins go in `ALLOWED_ORIGINS`), a hidden field catches simple bots, there is a limit per visitor and an overall limit (answer 429 with `Retry-After`), the body is capped at 32 KB, fields have length limits, and everything a visitor types is escaped. Errors come back as short JSON with no stack trace.
- **Delivery status**: the visitor is told "delivered" only after the mail server accepted the message.
- **Chat assistant** (`POST /api/chat`): the request must come from the site itself, the body is capped at 16 KB and a question at 400 characters, and each visitor gets 5 questions a minute and 20 a day. Private questions and attempts to change the rules are refused. Links and e-mail addresses that are not on the site are taken out of the answers.
- **CiteCraft proxy**: GET, HEAD and POST only, same-origin check on POST, 120 requests a minute per visitor, 20 second timeout. The Python service listens on `127.0.0.1` only.
- **Secrets**: mail settings and the chat keys come from environment variables. `.env` is ignored by git.
- **CV files**: not in the repository. `npm run test:scan` fails if a PDF or a phone number pattern shows up in the source or the build.
- **No trackers**: no analytics and no cookies, and the browser loads nothing from other sites. The CiteCraft service stores nothing.
- **Chat and AI services**: the chat assistant works on my server. A question, with the last two questions and answers of the same conversation, goes from the server to Cloudflare Workers AI, and to Groq when Cloudflare cannot answer. The browser keeps the conversation until the tab is closed.

`TRUST_PROXY_HOPS` must match the real setup: 0 on a laptop, 1 behind Caddy or most hosts, 2 behind Cloudflare's proxy and a host. With a wrong number the per-visitor limits do not work properly.

## CiteCraft

- Input is checked against fixed schemas, with unknown fields rejected and sizes capped.
- Imported files are parsed as data. No endpoint accepts a file path, and nothing imported is run.
- Reference text is shown as plain React text, and the HTML export escapes it.
- URLs must be absolute HTTP(S). DOIs are never fetched.
- Duplicate detection only suggests; it changes nothing.

## Reporting a problem

Write to md.hredoy.mesha@gmail.com.
