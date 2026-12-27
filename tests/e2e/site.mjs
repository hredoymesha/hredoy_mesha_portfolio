// Browser tests of the production build: smoke, CSP, third-party requests, CV buttons, LinkedIn, contact form UI, EN/BN switch,
// print profile, day/night art, accessibility (axe) and the CiteCraft proxy. Run: npm run test:e2e   (needs `npm run build` and Chromium)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import vm from "node:vm";
import { chromium, hasCitecraftPython, lum, open, ratio, results, rgbOf, root, startServer } from "./lib.mjs";

const R = results();
const siteSrc = fs.readFileSync(path.join(root, "src/data/siteData.ts"), "utf8");
const siteData = (() => { const t = siteSrc.slice(siteSrc.indexOf("export const siteData")).replace("export const siteData: SiteData =", "var N ="); const c = {}; vm.runInNewContext(t + ";globalThis.N=N", c); return c.N; })();
const homeWork = siteData.work.filter((w) => w.home);
const homePublications = siteData.publications.filter((p) => p.home);
const axeSrc = fs.readFileSync(path.join(root, "node_modules/axe-core/axe.min.js"), "utf8");
const withCiteCraft = hasCitecraftPython();
const srv = await startServer({ citecraft: withCiteCraft });
const base = srv.base;
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

try {
  // smoke, CSP, third-party requests, art
  for (const theme of ["light", "dark"]) {
    const { ctx, page, problems, hosts, requests } = await open(b, base, { theme });
    const r = await page.evaluate(() => ({
      title: document.title, h1: document.querySelector("h1")?.textContent || "", sections: ["about", "research", "experience", "work", "skills", "education", "contact"].filter((id) => !document.getElementById(id)),
      navTargets: [...document.querySelectorAll("header nav a[href^='#'], header a[href^='#']")].filter((a) => a.getAttribute("href") !== "#top" && !document.querySelector(a.getAttribute("href"))).length,
      theme: document.documentElement.getAttribute("data-theme"), csp: window.__csp, canvasCount: document.querySelectorAll("canvas").length,
      heroImg: !!document.querySelector("figure img"), pdfLinks: document.querySelectorAll("a[href$='.pdf']").length, globe: !!document.getElementById("globe"), sketch: !!document.getElementById("sketchbook")
    }));
    R.ok(/Hredoy Mesha/.test(r.title) && /Analytics teams can act on/.test(r.h1), `[${theme}] page loads with the expected title and headline`);
    R.ok(r.sections.length === 0 && r.navTargets === 0, `[${theme}] all sections exist and every navigation link has a target ${r.sections.join(",")}`);
    R.ok(r.theme === theme, `[${theme}] stored theme is applied before first paint`);
    R.ok(problems.length === 0 && r.csp.length === 0, `[${theme}] no console errors, warnings or CSP violations ${problems.concat(r.csp)[0] || ""}`);
    R.ok([...hosts].every((h) => h === new URL(base).host), `[${theme}] only this site is contacted (${[...hosts].join(", ")})`);
    R.ok(!requests.some((u) => /\.pdf(\?|$)/i.test(u)), `[${theme}] no PDF is requested`);
    R.ok(r.canvasCount >= 1 && !r.heroImg, `[${theme}] hero artwork is a canvas drawn by code (no photo/img)`);
    R.ok(!r.pdfLinks && r.globe && !r.sketch, `[${theme}] no PDF links; Living Globe section is present; Sketchbook is not`);
    {
      await page.locator("#work").scrollIntoViewIfNeeded(); await page.waitForTimeout(800);
      for (const el of await page.locator("#work article img").all()) { await el.scrollIntoViewIfNeeded(); await page.waitForTimeout(400); }
      await page.waitForTimeout(800);
      const imgs = await page.evaluate(() => [...document.querySelectorAll("#work article img")].map((i) => ({ src: i.getAttribute("src"), ok: i.complete && i.naturalWidth > 0 })));
      R.ok(imgs.length === homeWork.length && imgs.every((i) => i.ok), `[${theme}] all ${homeWork.length} Selected Work pictures load (${imgs.filter((i) => !i.ok).map((i) => i.src).join(", ") || "ok"})`);
      const tex = await page.evaluate(async () => (await Promise.all(["daymap", "nightmap", "clouds"].map((n) => fetch(`/textures/earth-${n}-2k.jpg`).then((r) => r.headers.get("content-type"))))).join());
      R.ok(/image\/jpeg.*image\/jpeg.*image\/jpeg/.test(tex), `[${theme}] the three Earth images are served as pictures (${tex})`);
      await page.locator("#globe").scrollIntoViewIfNeeded(); await page.waitForTimeout(2500);
      // The credit line (and the globe help text) is switched off with a code comment in LivingGlobe.tsx.
      // The check below still runs whenever the credit is in the page; if it is commented out on purpose, it is reported instead of failed.
      const globeSrc = fs.readFileSync(path.join(root, "src/components/LivingGlobe/LivingGlobe.tsx"), "utf8");
      const creditSwitchedOff = /\{\/\*[\s\S]*?Textures: Solar System Scope[\s\S]*?\*\/\}/.test(globeSrc);
      if (creditSwitchedOff) R.info(`[${theme}] the Earth-image credit line is switched off (commented out in LivingGlobe.tsx), so it is not checked`);
      else R.ok(await page.getByText(/Textures: Solar System Scope/).isVisible(), `[${theme}] the Earth-image credit line is shown`);
      if (theme === "light") {
        const cv = page.locator("#globe canvas"); const box = await cv.boundingBox();
        const before = await cv.screenshot();
        await page.getByRole("button", { name: "Zoom in" }).click(); await page.getByRole("button", { name: "Zoom in" }).click(); await page.waitForTimeout(2500);
        const zoomed = await cv.screenshot();
        R.ok(!before.equals(zoomed), `[${theme}] the Zoom in buttons change the globe view`);
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 140, box.y + box.height / 2 + 10, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(2500);
        const dragged = await cv.screenshot();
        R.ok(!zoomed.equals(dragged), `[${theme}] dragging turns the globe`);
        // plain scrolling over the globe must scroll the page (no scroll trap); Ctrl + wheel zooms
        await page.evaluate(() => window.scrollTo(0, document.querySelector("#globe").offsetTop));
        await page.waitForTimeout(300);
        const y0 = await page.evaluate(() => window.scrollY);
        const b2 = await cv.boundingBox();
        await page.mouse.move(5, 5); await page.waitForTimeout(200); // leave the globe so mouse-wheel zoom is off again
        await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2); await page.mouse.wheel(0, 150); await page.waitForTimeout(400);
        R.ok((await page.evaluate(() => window.scrollY)) > y0, `[${theme}] before the globe is clicked, the mouse wheel over it still scrolls the page`);
        R.ok(await page.getByText("Click the globe to zoom with the mouse wheel").isVisible().catch(() => false), `[${theme}] a hint explains how to switch on mouse-wheel zoom`);
        // after a click the wheel zooms the globe and the page stays put
        await page.evaluate(() => window.scrollTo(0, document.querySelector("#globe").offsetTop));
        await page.waitForTimeout(300);
        const b3 = await cv.boundingBox(); const y1 = await page.evaluate(() => window.scrollY);
        await page.mouse.click(b3.x + b3.width / 2, b3.y + b3.height / 2); await page.waitForTimeout(300);
        const beforeWheel = await cv.screenshot();
        await page.mouse.wheel(0, -300); await page.waitForTimeout(2500);
        const afterWheel = await cv.screenshot();
        R.ok(!beforeWheel.equals(afterWheel) && (await page.evaluate(() => window.scrollY)) === y1, `[${theme}] after clicking the globe, the mouse wheel zooms it and the page does not scroll`);
        await cv.focus(); await page.keyboard.press("ArrowLeft"); await page.waitForTimeout(1500);
        R.ok(!afterWheel.equals(await cv.screenshot()), `[${theme}] the keyboard (arrow keys) turns the globe`);
        R.ok((await page.evaluate(() => getComputedStyle(document.querySelector("#globe canvas")).touchAction)) === "pan-y", `[${theme}] the globe lets vertical swipes scroll the page (touch-action: pan-y)`);
        R.ok((await page.locator('#globe button[aria-label$="show on the globe"]').allInnerTexts()).every((t) => t.endsWith("Show on the globe")), `[${theme}] the city cards end with "Show on the globe", without an arrow`);
        R.ok(/Local time \d\d:\d\d · (Day|Night|Twilight)/.test(await page.locator("#globe").innerText()), `[${theme}] city cards show the real local time and Day, Twilight or Night`);
      }
    }
    if (theme === "light") {
      const chips = page.locator(".career-timeline button[aria-pressed]");
      R.ok((await chips.count()) === 4 && (await page.locator(".career-timeline .timeline-item").count()) === 8 && !(await page.getByText("Field work").count()), `[${theme}] career timeline shows 4 filters (All, Data & IT, Research, Study), 6 roles plus 2 studies, and no "Field work" text`);
      await page.getByRole("button", { name: "Research", exact: true }).click();
      const research = await page.locator(".career-timeline .timeline-item .timeline-role").allInnerTexts();
      R.ok(research.length === 2 && research.some((t) => /Independent Researcher/.test(t)), `[${theme}] the Research filter keeps only research roles (${research.join(" | ")})`);
      await page.getByRole("button", { name: "Data & IT", exact: true }).click();
      R.ok((await page.locator(".career-timeline .timeline-item").count()) === 2, `[${theme}] the Data & IT filter keeps 2 roles`);
      await page.getByRole("button", { name: "Study", exact: true }).click();
      const studies = await page.locator(".career-timeline .timeline-item .timeline-role").allInnerTexts();
      R.ok(studies.length === 2 && studies.some((t) => /Master's in Governance of Digitalisation \(MSc\)/.test(t)), `[${theme}] the Study filter shows the Master's and the Bachelor's (${studies.join(" | ")})`);
      await page.getByRole("button", { name: "All", exact: true }).click(); await page.waitForTimeout(300);
      const whole = await page.locator(".career-timeline .timeline-when").allInnerTexts();
      R.ok(/2014|Jan 2014/.test(whole[whole.length - 1]) && /2025/.test(whole[0]), `[${theme}] with All selected the timeline runs from 2025 back to 2014 (${whole[whole.length - 1]} ... ${whole[0]})`);
      await page.getByRole("button", { name: "All", exact: true }).click();
      R.ok((await page.evaluate(() => getComputedStyle(document.querySelector(".career-timeline")).position)) === "sticky", `[${theme}] the Career timeline stays in view on a tall screen (sticky at 1280x900)`);
      const cols = await page.evaluate(() => { const g = document.querySelector("#experience .grid"); const k = [...g.children]; return k.map((c) => Math.round(c.getBoundingClientRect().width)); });
      R.ok(Math.abs(cols[0] / (cols[0] + cols[1]) - 0.7) < 0.03, `[${theme}] Experience columns are about 70/30 (${cols.join(" / ")}px)`);
    }
    const luma = await page.evaluate(() => { const c = document.querySelector("canvas"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let s = 0, n = 0; for (let i = 0; i < d.length; i += 64) { s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++; } return s / n; });
    R.ok(theme === "light" ? luma > 90 : luma < 80, `[${theme}] ${theme === "light" ? "late-afternoon (bright)" : "night (dark)"} artwork was drawn for the stored theme at load (mean luma ${luma.toFixed(0)})`);
    await ctx.close();
  }

  // theme toggle
  {
    const { ctx, page } = await open(b, base, { theme: "light" });
    const btn = page.locator('button[aria-label*="theme" i], button[aria-label*="mode" i]').first();
    await btn.click();
    R.ok((await page.getAttribute("html", "data-theme")) === "dark" && (await page.evaluate(() => localStorage.getItem("theme"))) === "dark", "theme toggle switches to dark and remembers it");
    await page.reload(); await page.waitForTimeout(800);
    R.ok((await page.getAttribute("html", "data-theme")) === "dark", "dark theme survives a reload");
    await ctx.close();
  }

  // CV buttons: private Google Drive links
  {
    const { ctx, page } = await open(b, base);
    const cv = page.locator('[data-cv="drive"]');
    R.ok((await cv.count()) === 2, "two CV links are shown");
    const info = await cv.evaluateAll((els) => els.map((e) => ({ tag: e.tagName, href: e.getAttribute("href"), target: e.getAttribute("target"), rel: e.getAttribute("rel"), dl: e.hasAttribute("download") })));
    R.ok(info.every((i) => i.tag === "A" && /^https:\/\/drive\.google\.com\/file\/d\/[\w-]+\/view/.test(i.href) && i.target === "_blank" && /noopener/.test(i.rel) && !i.dl), "CV links go only to Google Drive, open in a new tab with noopener, and are not downloads");
    R.ok(await page.locator("#cv-note").isVisible() && /request/i.test(await page.locator("#cv-note").textContent()), "a visible note explains that access can be requested");
    R.ok(!(await page.locator("a[href$='.pdf'], a[download]").count()), "no CV file is stored or linked from this site");
    R.ok((await page.locator('footer [data-cv="drive"]').count()) === 2 && !(await page.locator('main [data-cv]').count()), "the CV buttons are in the footer, not in the hero card");
    await ctx.close();
  }

  // "Request a CV by form": on wide screens the hero's left column slides to the middle while the form is open, and back when it closes
  for (const [w, h, wide] of [[1280, 800, true], [1024, 768, true], [390, 844, false]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto(base + "/", { waitUntil: "load" });
    const place = () => page.evaluate(() => { const l = document.querySelector(".hero-left"); const row = l.parentElement.getBoundingClientRect(); const r = l.getBoundingClientRect(); return { above: Math.round(r.top - row.top), below: Math.round(row.bottom - r.bottom) }; });
    const before = await place();
    const summary = page.locator("summary", { hasText: "Request a CV by form" });
    await summary.click(); await page.waitForTimeout(200);
    const open = await place();
    await summary.click(); await page.waitForTimeout(200);
    const closed = await place();
    const centred = wide ? open.above > 0 && Math.abs(open.above - open.below) <= 2 : open.above === 0;
    R.ok(before.above === 0 && centred && closed.above === 0, `${w}px: the hero's left column ${wide ? "is centred while the CV form is open" : "stays put"} and returns when it closes (${before.above} → ${open.above}/${open.below} → ${closed.above})`);
    await ctx.close();
  }

  // The round "Back to top" button never covers a footer link or note
  for (const [w, h] of [[320, 640], [768, 1024], [1280, 800]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    await page.goto(base + "/", { waitUntil: "load" });
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(500);
    const covered = await page.evaluate(() => { const r = document.querySelector('[aria-label="Back to top"]').getBoundingClientRect(); return [...document.querySelectorAll("footer a, footer p, footer button")].filter((e) => { const q = e.getBoundingClientRect(); return q.width > 0 && q.right > r.left && q.left < r.right && q.bottom > r.top && q.top < r.bottom; }).map((e) => e.textContent.trim()); });
    R.ok(covered.length === 0, `${w}px: the Back to top button covers nothing in the footer ${covered.join(", ")}`);
    await ctx.close();
  }

  // Publication cards: the abstract toggle and "Open Publication" share a row when there is room and the button never
  // overlaps the toggle text. On the home page the abstract opens in a reading window, so the cards keep their size.
  for (const [w, h, fontPx] of [[1440, 900, 16], [1024, 768, 16], [768, 1024, 16], [390, 844, 16], [360, 740, 16], [320, 640, 16], [280, 653, 16], [390, 844, 24]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    if (fontPx !== 16) { const cdp = await ctx.newCDPSession(page); await cdp.send("Page.setFontSizes", { fontSizes: { standard: fontPx, fixed: Math.round(fontPx * 0.8125) } }); }
    await page.goto(base + "/", { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate(() => [...document.querySelectorAll("#research article")].map((a) => {
      const s = a.querySelector(".pub-actions .pub-abstract-toggle"); const btn = a.querySelector(".pub-open-btn");
      const box = (e) => e && e.getBoundingClientRect();
      const card = box(a); const sb = box(s); const bb = box(btn);
      // the toggle's text, not its padded box
      let text = null; if (s) { const rg = document.createRange(); rg.selectNodeContents(s); text = rg.getBoundingClientRect(); }
      return { hasAbs: !!s, hasBtn: !!btn, inside: !bb || (bb.left >= card.left - 0.5 && bb.right <= card.right + 0.5),
        sameRow: !!(sb && bb) && Math.abs((sb.top + sb.bottom) / 2 - (bb.top + bb.bottom) / 2) <= 6,
        overlap: !!(text && bb) && text.right > bb.left && text.left < bb.right && text.bottom > bb.top && text.top < bb.bottom };
    }));
    const withBoth = r.filter((c) => c.hasAbs && c.hasBtn);
    R.ok(r.length >= 4 && r.every((c) => c.inside && !c.overlap), `${w}px/${fontPx}px font: every "Open Publication" button stays inside its card and never covers the abstract toggle`);
    if (w >= 390 && fontPx === 16) R.ok(withBoth.length >= 3 && withBoth.every((c) => c.sameRow), `${w}px: the abstract toggle and "Open Publication" sit on one row`);
    R.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w}px/${fontPx}px font: the page does not scroll sideways`);
    // The year sits beside the type with a dot between them. Where a card is too narrow the year goes to its own line and no dot is left behind.
    const meta = await page.evaluate(() => [...document.querySelectorAll("#research article .pub-meta-kind")].map((k) => { const t = k.firstElementChild.getBoundingClientRect(); const y = k.querySelector(".pub-meta-year"); const yr = y.getBoundingClientRect(); const dot = yr.left + parseFloat(getComputedStyle(y, "::before").left); const cut = dot < k.getBoundingClientRect().left && getComputedStyle(k).overflowX !== "visible"; return { beside: Math.abs((t.top + t.bottom) / 2 - (yr.top + yr.bottom) / 2) <= 6, dot: !cut, between: dot > t.right }; }));
    R.ok(meta.length >= 4 && meta.every((m) => m.beside === m.dot && m.beside === m.between), `${w}px/${fontPx}px font: a dot separates type and year only when they share a line`);
    if (w >= 360 && fontPx === 16) R.ok(meta.every((m) => m.beside), `${w}px: every publication's year is on the line of its type`);
    const toggle = page.locator("#research article").first().locator(".pub-abstract-toggle");
    const heights = () => page.evaluate(() => [...document.querySelectorAll("#research article")].map((a) => Math.round(a.getBoundingClientRect().height)).join());
    const before = await heights();
    await toggle.click(); await page.waitForTimeout(150);
    const win = await page.evaluate(() => { const d = document.querySelector("#research dialog[open]"); if (!d) return null; const r = d.getBoundingClientRect(); const c = d.querySelector(".pub-reader-close").getBoundingClientRect(); return { fits: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && Math.abs(r.left - (document.documentElement.clientWidth - r.right)) <= 1, close: c.width >= 24 && c.left >= r.left && c.right <= r.right && c.top >= r.top && c.bottom <= r.bottom, text: d.querySelector(".pub-abstract-text").textContent.length > 100, focus: document.activeElement === d.querySelector(".pub-reader-close") }; });
    R.ok(!!win && win.fits && win.close && win.text && win.focus && (await heights()) === before, `${w}px/${fontPx}px font: the abstract opens in a reading window that fits the screen and sits in the middle, the close button is inside it and has the focus, and the cards keep their size`);
    await page.keyboard.press("Escape"); await page.waitForTimeout(100);
    R.ok((await page.locator("#research dialog[open]").count()) === 0 && (await toggle.evaluate((t) => t === document.activeElement)), `${w}px/${fontPx}px font: Escape closes the reading window and the focus goes back to the toggle`);
    await ctx.close();
  }

  // The reading window also closes with its button and with a click beside it, and the page behind it does not scroll
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage(); const problems = [];
    page.on("pageerror", (e) => problems.push(String(e))); page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
    await page.goto(base + "/", { waitUntil: "load" });
    const toggle = page.locator("#research article").nth(3).locator(".pub-abstract-toggle");
    await toggle.scrollIntoViewIfNeeded(); await toggle.click(); await page.waitForTimeout(150);
    const y = await page.evaluate(() => window.scrollY);
    await page.mouse.move(4, h / 2); await page.mouse.wheel(0, 600); await page.waitForTimeout(250);
    R.ok((await page.evaluate(() => window.scrollY)) === y && (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)), `${w}px: the page behind the reading window does not scroll`);
    await page.locator("#research dialog[open] .pub-reader-close").click(); await page.waitForTimeout(100);
    R.ok((await page.locator("#research dialog[open]").count()) === 0, `${w}px: the close button closes the reading window`);
    await toggle.click(); await page.waitForTimeout(150);
    await page.mouse.click(4, h / 2); await page.waitForTimeout(100);
    R.ok((await page.locator("#research dialog[open]").count()) === 0, `${w}px: a click beside the reading window closes it`);
    await toggle.click(); await page.waitForTimeout(150);
    await page.locator("#research dialog[open] .pub-abstract-text").click(); await page.waitForTimeout(100);
    R.ok((await page.locator("#research dialog[open]").count()) === 1 && problems.length === 0, `${w}px: a click on the text keeps the reading window open ${problems[0] || ""}`);
    await ctx.close();
  }

  // The page with all publications: one row each, the type and year beside the text from tablet width up and above it on a phone;
  // an abstract opens in place, below the toggle row
  for (const [w, h] of [[1440, 900], [768, 1024], [390, 844], [280, 653]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    await page.goto(base + "/publications", { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const rows = await page.evaluate(() => [...document.querySelectorAll(".pub-row")].map((a) => { const m = a.querySelector(".pub-meta").getBoundingClientRect(); const t = a.querySelector("h3").getBoundingClientRect(); return { beside: m.right <= t.left + 0.5, above: m.bottom <= t.top + 0.5 }; }));
    const labels = await page.locator(".pub-row .pub-abstract-toggle").allInnerTexts();
    R.ok(labels.join("|") === siteData.publications.filter((p) => p.abstract).map((p) => p.abstractLabel ?? "Working Abstract").join("|"), `${w}px: /publications names each toggle as in the site data (${labels.join(", ")})`);
    R.ok(rows.length === siteData.publications.length && rows.every((r) => (w >= 768 ? r.beside : r.above)), `${w}px: /publications has one row for each publication, with the type and year ${w >= 768 ? "beside" : "above"} the text`);
    if (w >= 768) {
      // in the side column a type label stays on one line, with room for the wider fonts of iPads, Macs and Android (about 24% for these capitals)
      const labels = await page.evaluate(() => [...document.querySelectorAll(".pub-row .pub-meta-kind")].map((k) => { const g = document.createRange(); g.selectNodeContents(k.firstElementChild); const r = g.getBoundingClientRect(); return { oneLine: r.height < 1.9 * parseFloat(getComputedStyle(k.firstElementChild).fontSize), spare: k.closest(".pub-meta").clientWidth - r.width * 1.24 }; }));
      R.ok(labels.every((l) => l.oneLine && l.spare >= 0), `${w}px: on /publications every type label fits on one line of the side column ${JSON.stringify(labels.map((l) => Math.round(l.spare)))}`);
    }
    const first = page.locator(".pub-row").first();
    await first.locator(".pub-abstract-toggle").click(); await page.waitForTimeout(150);
    const open = await first.evaluate((a) => { const t = a.querySelector(".pub-abstract-text").getBoundingClientRect(); const bb = a.querySelector(".pub-open-btn").getBoundingClientRect(); const s = a.querySelector(".pub-abstract-toggle").getBoundingClientRect(); const row = Math.abs((s.top + s.bottom) / 2 - (bb.top + bb.bottom) / 2) <= 6; return { below: t.top >= (row ? Math.max(s.bottom, bb.bottom) : s.bottom) - 0.5, clear: !(t.right > bb.left && t.left < bb.right && t.bottom > bb.top && t.top < bb.bottom) }; });
    R.ok(open.below && open.clear, `${w}px: on /publications the opened abstract starts below the toggle row and is not covered by the button`);
    R.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w}px: /publications does not scroll sideways with an abstract open`);
    await ctx.close();
  }
  R.ok(siteData.publications.filter((p) => p.abstract).every((p) => (p.abstractLabel ?? "Working Abstract").length <= 16), "abstract toggles have short labels");
  // Running text is justified at every width: paragraphs and the points of a case study.
  // Titles, labels, buttons, short lists and the chat keep their own alignment.
  for (const w of [320, 390, 1280]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 } });
    const page = await ctx.newPage();
    for (const [route, selectors] of [
      ["/", ["#about p", "#research .pub-box p", "#work article p", "#education .edu-card p:not(.edu-meta)", "#contact p"]],
      ["/work/devforge", [".cs-summary", ".cs-section p", ".cs-section li"]],
      ["/citecraft", [".citecraft-intro", ".citecraft-footer"]]
    ]) {
      await page.goto(base + route, { waitUntil: "load" });
      await page.waitForSelector(selectors[0]);
      const left = await page.evaluate((list) => list.filter((sel) => { const found = [...document.querySelectorAll(sel)]; return found.length === 0 || found.some((e) => getComputedStyle(e).textAlign !== "justify"); }), selectors);
      R.ok(left.length === 0, `${w}px: the running text of ${route} is justified ${left.join(", ")}`);
    }
    await ctx.close();
  }

  // On a touch screen "Open Publication" has an enlarged tap area. It must stay around the button, also on the narrowest
  // phones where the button sits under the toggle, so a tap on the toggle's label opens the abstract and not the link.
  for (const [route, rows] of [["/", "#research article"], ["/publications", ".pub-row"]]) {
    for (const w of [280, 320, 360, 390]) {
      const ctx = await b.newContext({ viewport: { width: w, height: 700 }, hasTouch: true, isMobile: true });
      const page = await ctx.newPage();
      await page.goto(base + route, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      const hit = await page.evaluate((sel) => [...document.querySelectorAll(sel)].map((a) => { const t = a.querySelector(".pub-abstract-toggle"); if (!t) return true; t.scrollIntoView({ block: "center", behavior: "instant" }); const g = document.createRange(); g.selectNodeContents(t); const r = g.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e === t || t.contains(e); }), rows);
      R.ok(hit.length > 0 && hit.every(Boolean), `${w}px touch: on ${route} a tap on an abstract toggle lands on the toggle`);
      await ctx.close();
    }
  }

  // Footer: copyright | CV buttons | profile links on one row from 64rem; stacked in the same order on narrower screens
  for (const [w, h, fontPx] of [[1920, 1080, 16], [1440, 900, 16], [1024, 768, 16], [1023, 768, 16], [768, 1024, 16], [390, 844, 16], [320, 640, 16], [280, 653, 16], [1280, 800, 24]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    if (fontPx !== 16) { const cdp = await ctx.newCDPSession(page); await cdp.send("Page.setFontSizes", { fontSizes: { standard: fontPx, fixed: Math.round(fontPx * 0.8125) } }); }
    await page.goto(base + "/", { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const f = await page.evaluate(() => {
      const q = (s) => document.querySelector(s).getBoundingClientRect();
      const c = q(".footer-copy"), v = q(".footer-cv"), l = q(".footer-links"), fo = q("footer");
      const kids = [...document.querySelectorAll("footer a, footer p, footer button")].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
      return { c, v, l, inFooter: kids.every((r) => r.left >= fo.left - 0.5 && r.right <= fo.right + 0.5), rem: parseFloat(getComputedStyle(document.documentElement).fontSize) };
    });
    const wide = w >= 64 * f.rem;
    const ok = wide
      ? f.c.right <= f.v.left && f.v.right <= f.l.left && Math.abs((f.c.top + f.c.bottom) / 2 - (f.v.top + f.v.bottom) / 2) <= 24
      : f.c.bottom <= f.v.top && f.v.bottom <= f.l.top;
    R.ok(ok && f.inFooter, `${w}px/${fontPx}px font: footer shows copyright, CV buttons and links ${wide ? "in one row with the CV buttons in the middle" : "stacked in that order"}`);
    await ctx.close();
  }

  // Touch screens: small controls get an invisible tap area of at least 44 × 44 px; their own visible box always stays theirs
  {
    const TAP = 'header button[aria-label="Toggle dark/light theme"], header button[aria-label="Toggle navigation menu"], .lang-btn, .lnk-target, #experience button, [aria-label="Globe view"] button, button[aria-label="Zoom in"], button[aria-label="Zoom out"], button[aria-label="Tilt the globe up"], button[aria-label="Tilt the globe down"], button[aria-label="Reset view"], #contact button:not([aria-pressed]), #contact a[href^="mailto:"], #work a, #education a, .footer-links a, .footer-cv a';
    for (const [w, h, touch] of [[390, 844, true], [320, 640, true], [768, 1024, true], [1280, 800, false]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch && w < 700, reducedMotion: "reduce" });
      const page = await ctx.newPage();
      await page.goto(base + "/", { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      const r = await page.evaluate(async (sel) => {
        const els = [...document.querySelectorAll(sel)].filter((e) => e.getBoundingClientRect().width && getComputedStyle(e).visibility !== "hidden");
        let small = 0, grown = 0; const stolen = [];
        for (const e of els) {
          e.scrollIntoView({ block: "center", behavior: "instant" }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const q = e.getBoundingClientRect(); const cx = q.left + q.width / 2, cy = q.top + q.height / 2;
          const mine = (x, y) => { const hit = document.elementFromPoint(x, y); return !!hit && (hit === e || e.contains(hit)); };
          for (const [x, y] of [[cx, q.top + 2], [cx, q.bottom - 2], [q.left + 2, cy], [q.right - 2, cy]]) if (!mine(x, y)) { stolen.push((e.getAttribute("aria-label") || e.innerText).trim().slice(0, 30)); break; }
          if (q.height < 44) { small++; const y = cy - 22 + 1; const hit = document.elementFromPoint(cx, y); if (hit && (hit === e || e.contains(hit) || hit.closest("a,button"))) grown++; }
        }
        return { n: els.length, small, grown, stolen, after: getComputedStyle(els[0], "::after").content };
      }, TAP);
      R.ok(r.stolen.length === 0, `${w}px${touch ? " touch" : ""}: tapping inside any small control always reaches that control ${r.stolen.join(", ")}`);
      if (touch) R.ok(r.small > 10 && r.grown === r.small, `${w}px touch: ${r.grown}/${r.small} small controls also answer a tap up to 22px from their centre`);
      else R.ok(r.after === "none", `${w}px mouse: no extra tap area is added (${r.after})`);
      R.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w}px${touch ? " touch" : ""}: the extra tap areas do not make the page scroll sideways`);
      await ctx.close();
    }
  }

  // Links that open a new tab say so to screen readers
  for (const route of ["/", "/work", "/publications", "/citecraft", "/work/devforge", "/work/erp-bd", "/work/fundraising-kpi-analysis", "/work/retail-operations-dashboard"]) {
    const { ctx, page } = await open(b, base);
    await page.goto(base + route, { waitUntil: "load" });
    const missing = await page.evaluate(() => [...document.querySelectorAll('a[target="_blank"]')].filter((a) => !/new tab/i.test(a.textContent + " " + (a.getAttribute("aria-label") || ""))).map((a) => a.innerText.trim().slice(0, 30)));
    R.ok(missing.length === 0, `${route}: every link that opens a new tab tells screen readers so ${missing.join(", ")}`);
    await ctx.close();
  }

  // Bengali intro: same font as the Bengali About text, about 10% smaller than the English intro so both look the same size
  for (const [w, h] of [[1280, 900], [390, 844]]) {
    const read = async (lang) => {
      const ctx = await b.newContext({ viewport: { width: w, height: h } });
      await ctx.addInitScript((l) => { try { localStorage.setItem("hm-lang", l); } catch {} }, lang);
      const page = await ctx.newPage();
      await page.goto(base + "/", { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      const r = await page.evaluate(() => { const i = document.querySelector(".intro-summary"); const a = document.querySelector("#about p"); const s = (e) => getComputedStyle(e); return { lang: i.getAttribute("lang"), size: parseFloat(s(i).fontSize), font: s(i).fontFamily, aboutFont: s(a).fontFamily, text: i.textContent }; });
      await ctx.close(); return r;
    };
    const en = await read("en"); const bn = await read("bn");
    R.ok(bn.lang === "bn" && bn.font === bn.aboutFont && /^"?Noto Sans Bengali/.test(bn.font), `${w}px: the Bengali intro uses the same Bengali font as the Bengali About text (${bn.font.slice(0, 30)})`);
    const ratio = bn.size / en.size;
    R.ok(ratio >= 0.88 && ratio <= 0.95 && bn.size >= 15, `${w}px: the Bengali intro is a little smaller than the English one so they look the same size (${bn.size}px vs ${en.size}px)`);
    R.ok(bn.text.includes("location অ্যানালিসিসের টুল তৈরি করেছি") && !bn.text.includes("location বিশ্লেষণের টুল"), `${w}px: the Bengali intro says "অ্যানালিসিসের টুল"`);
  }

  // LinkedIn card
  for (const theme of ["light", "dark"]) {
    const { ctx, page } = await open(b, base, { theme });
    await ctx.route(/linkedin\.com/, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>mock</title>" }));
    const text = await page.evaluate(() => document.body.innerText);
    R.ok(!/Connect for academic discussions|prospective doctoral research partnerships/.test(text), `[${theme}] LinkedIn description text is gone`);
    const link = page.getByRole("link", { name: /Connect on LinkedIn/ });
    const st = await link.evaluate((e) => ({ href: e.getAttribute("href"), target: e.target, bg: getComputedStyle(e).backgroundColor, fg: getComputedStyle(e).color }));
    R.ok(st.href === siteData.profile.links.linkedin && st.target === "_blank", `[${theme}] LinkedIn link and target unchanged (${st.href})`);
    const panel = rgbOf(await page.evaluate(() => getComputedStyle(document.querySelector("aside")).backgroundColor));
    const bg = rgbOf(st.bg); const fg = rgbOf(st.fg);
    const eff = bg.length === 4 ? panel.slice(0, 3).map((v, i) => v * (1 - bg[3]) + bg[i] * bg[3]) : bg;
    R.ok(ratio(fg, eff) >= 4.5, `[${theme}] LinkedIn button text readable (${ratio(fg, eff).toFixed(1)}:1)`);
    if (theme === "light") R.ok(lum(...bg.slice(0, 3)) > 0.5, "[light] LinkedIn button is a light colour");
    const [pop] = await Promise.all([page.waitForEvent("popup", { timeout: 8000 }).catch(() => null), link.click()]);
    // The new tab can still be empty when it first appears, so wait for it to reach the profile address.
    const opened = pop ? await pop.waitForURL(/linkedin\.com\/in\/meshahredoy/, { timeout: 10000 }).then(() => true, () => false) : false;
    R.ok(opened, `[${theme}] clicking the button opens the LinkedIn profile in a new tab`);
    await ctx.close();
  }

  // removed texts
  {
    const { ctx, page } = await open(b, base);
    const all = await page.evaluate(() => document.body.innerText + document.documentElement.outerHTML);
    R.ok(!/Original Coded Painting|Monsoon, river, a wanderer|an original,? coded painting/i.test(all), "the painting texts are absent from visible text, aria-labels and markup");
    R.ok(!/Inquiries delivered directly to/i.test(all), '"Inquiries delivered directly to ..." is absent');
    await ctx.close();
  }

  // contact form: accurate feedback, spam trap
  {
    const { ctx, page } = await open(b, base, { width: 1280 });
    await page.locator("#contact").scrollIntoViewIfNeeded();
    const hp = await page.evaluate(() => { const i = document.getElementById("hp_extra"); const r = i.getBoundingClientRect(); return { tab: i.tabIndex, hiddenFromAT: !!i.closest("[aria-hidden='true']"), offscreen: r.right < 0 || r.left < -1000, auto: i.autocomplete }; });
    R.ok(hp.tab === -1 && hp.hiddenFromAT && hp.offscreen && hp.auto === "off", "the honeypot field is invisible, unreachable by keyboard and hidden from screen readers");
    await page.fill("#name", "Test Visitor"); await page.fill("#email", "visitor@example.org");
    await page.fill("#subject", "Hello"); await page.fill("#message", "Testing the form.");
    await page.getByRole("button", { name: /Send Message/ }).click();
    await page.waitForTimeout(800);
    const msg = await page.locator("#contact form").innerText();
    R.ok(/saved, but/i.test(msg) && !/has been delivered/i.test(msg), "with no mail server configured, the form says the message was saved but not e-mailed (never 'delivered')");
    const lines = fs.existsSync(path.join(srv.logs, "contact_submissions.jsonl")) ? fs.readFileSync(path.join(srv.logs, "contact_submissions.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l)) : [];
    R.ok(lines.length === 1 && lines[0].message === "Testing the form." && typeof lines[0].clientIp === "string" && lines[0].clientIp.length > 0, "the message and the visitor IP address are stored in the log");
    // mocked answers: success and rate limit
    await page.route("**/api/contact", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, delivered: true, message: "ok" }) }));
    await page.fill("#name", "Test Visitor"); await page.fill("#email", "visitor@example.org"); await page.fill("#subject", "Again"); await page.fill("#message", "Second message.");
    await page.getByRole("button", { name: /Send Message/ }).click(); await page.waitForTimeout(500);
    R.ok(/has been delivered/i.test(await page.locator("#contact form").innerText()), "a confirmed delivery shows the success message");
    await page.unroute("**/api/contact");
    await page.route("**/api/contact", (route) => route.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ success: false, error: "Too many messages in a short time. Please try again later." }) }));
    await page.fill("#name", "Test Visitor"); await page.fill("#email", "visitor@example.org"); await page.fill("#subject", "Third"); await page.fill("#message", "Third message.");
    await page.getByRole("button", { name: /Send Message/ }).click(); await page.waitForTimeout(500);
    R.ok(/Too many messages/i.test(await page.locator("#contact form").innerText()), "a rate-limit answer is shown to the visitor");
    await ctx.close();
  }

  // EN / বাংলা switch
  for (const width of [320, 390, 768, 1280, 1920]) {
    const { ctx, page } = await open(b, base, { width, height: 900 });
    const en = siteData.profile.summary;
    R.ok((await page.getByRole("button", { name: "English" }).getAttribute("aria-pressed")) === "true", `@${width}: English is pressed by default`);
    R.ok((await page.evaluate(() => document.querySelector("h1").getAttribute("lang"))) === null && (await page.getAttribute("html", "lang")) === "en", `@${width}: English text carries no language override`);
    const h0 = await page.evaluate(() => document.querySelector("h1").getBoundingClientRect().top);
    await page.getByRole("button", { name: /বাংলা/ }).focus(); await page.keyboard.press("Enter");
    await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({ h1: document.querySelector("h1").textContent, h1l: document.querySelector("h1").lang, avail: [...document.querySelectorAll("p")].find((p) => p.textContent.startsWith("Open to data"))?.textContent, hero: [...document.querySelectorAll("p[lang='bn']")].map((p) => p.textContent), pressed: [...document.querySelectorAll(".lang-btn")].map((b) => b.getAttribute("aria-pressed")), status: document.querySelector(".lang-switch [role='status']").textContent, font: getComputedStyle(document.querySelector("p[lang='bn']")).fontFamily, loaded: document.fonts.check('16px "Noto Sans Bengali"', "বাংলা"), ov: document.documentElement.scrollWidth - document.documentElement.clientWidth, lh: parseFloat(getComputedStyle(document.querySelector("p[lang='bn']")).lineHeight) / parseFloat(getComputedStyle(document.querySelector("p[lang='bn']")).fontSize) }));
    R.ok(r.h1.includes(siteData.introBn.headline.lead) && r.h1l === "" && siteData.introBn.summary.every((p) => r.hero.includes(p)) && r.avail === siteData.introBn.availability && siteData.introBn.aboutParagraphs.every((p) => r.hero.includes(p)), `@${width}: English headline and availability line stay English; Bengali summary and About paragraphs are shown with lang="bn"`);
    R.ok(r.pressed.join() === "false,true" && r.status === siteData.introBn.announce, `@${width}: keyboard switch updates aria-pressed and announces the change`);
    R.ok(/Noto Sans Bengali/.test(r.font) && r.loaded, `@${width}: the self-hosted Bengali font is applied and loaded`);
    R.ok(r.ov <= 0 && r.lh >= 1.6, `@${width}: no horizontal overflow, Bengali line height ${r.lh.toFixed(2)} (>= 1.6)`);
    await page.reload(); await page.waitForTimeout(800);
    R.ok((await page.evaluate(() => !!document.querySelector("p[lang='bn']"))), `@${width}: the choice is remembered in this browser after a reload`);
    await page.getByRole("button", { name: "English" }).click(); await page.waitForTimeout(200);
    const back = await page.evaluate(() => ({ s: [...document.querySelectorAll("p")].some((p) => p.textContent.startsWith("I am a data and IT professional")), l: document.querySelector("h1").getAttribute("lang"), top: document.querySelector("h1").getBoundingClientRect().top }));
    R.ok(back.s && back.l === null && Math.abs(back.top - h0) < 4, `@${width}: switching back restores the English text and layout`);
    R.ok(en.length > 0, `@${width}: (English source text present)`);
    await ctx.close();
  }

  // The name line with the language buttons, the heading row of Capabilities, and justified text without automatic hyphens
  for (const width of [390, 820, 1280, 1440]) {
    const { ctx, page } = await open(b, base, { width, noWebGL: true });
    const wide = width >= 1024;
    const r = await page.evaluate(() => {
      const box = (e) => e.getBoundingClientRect(); const mid = (e) => (box(e).top + box(e).bottom) / 2;
      const row = document.querySelector(".hero-top"), name = row.firstElementChild, sw = row.querySelector(".lang-switch");
      const grid = document.querySelector(".skill-grid"), h2 = grid.querySelector("h2"), cols = [...grid.querySelectorAll(".skill-col")], aside = grid.querySelector(".skill-col-aside"), rest = cols.filter((c) => c !== aside);
      const tags = [aside.querySelector("h3"), ...aside.querySelectorAll("li")];
      return {
        label: row.querySelector(".lang-label").getClientRects().length > 0, above: box(sw).bottom <= box(name).top, left: Math.abs(box(sw).left - box(row).left) < 1,
        beside: box(sw).left >= box(name).right && Math.abs(mid(sw) - mid(name)) < 8 && Math.abs(box(sw).right - box(row).right) < 1,
        room: Math.round(box(row).width - (box(name).width + box(sw).width) * 1.17 - 16),
        groups: cols.length, last: cols[cols.length - 1] === aside, rows: new Set(rest.map((c) => Math.round(box(c).top))).size,
        inHeading: Math.abs(mid(tags[0]) - mid(h2)) < 10 && box(aside).bottom < Math.min(...rest.map((c) => box(c).top)), atEnd: Math.abs(box(aside).right - box(grid).right) < 1, oneLine: new Set(tags.map((t) => Math.round(mid(t)))).size === 1,
        below: box(aside).top >= box(rest[rest.length - 1]).top && box(h2).bottom < box(cols[0].querySelector("h3")).top,
        hyphens: [...document.querySelectorAll("main *")].filter((e) => getComputedStyle(e).hyphens === "auto").length, justified: getComputedStyle(document.querySelector("#about p")).textAlign,
        over: document.documentElement.scrollWidth - innerWidth,
      };
    });
    R.ok(wide ? r.beside && !r.label && r.room >= 0 : r.above && r.left && r.label, `${width}px: the language buttons are ${wide ? "at the right end of the name line, without the label, with room for the wider phone fonts" : "above the name, with their label"} (${JSON.stringify({ label: r.label, above: r.above, beside: r.beside, room: r.room })})`);
    R.ok(r.groups === siteData.skills.length && r.last && r.over <= 0 && (wide ? r.rows === 1 && r.inHeading && r.atEnd && r.oneLine : r.below), `${width}px: Capabilities shows Languages ${wide ? "as one line at the right end of the heading's row, and the other groups in one row" : "as the last group under the others"} (${JSON.stringify({ rows: r.rows, inHeading: r.inHeading, atEnd: r.atEnd, oneLine: r.oneLine, below: r.below })})`);
    R.ok(r.hyphens === 0 && r.justified === "justify", `${width}px: body text is justified and nothing is hyphenated automatically (${r.hyphens} elements, ${r.justified})`);
    await ctx.close();
  }

  // Capabilities on large screens: the columns follow their content, so a long item stays on one line in wider fonts too.
  for (const width of [1024, 1280, 1920]) {
    const { ctx, page } = await open(b, base, { width, noWebGL: true });
    const r = await page.evaluate(() => {
      const cols = [...document.querySelectorAll(".skill-col:not(.skill-col-aside)")], lists = cols.map((c) => c.querySelector(".skill-list"));
      const names = () => lists.flatMap((l) => [...l.querySelectorAll("li > span:first-child")]);
      const wrapped = () => names().filter((s) => s.getBoundingClientRect().height > parseFloat(getComputedStyle(s).fontSize) * 2.2).map((s) => s.textContent);
      const natural = (s) => { const k = s.cloneNode(true); k.style.cssText = "position:absolute;white-space:nowrap;visibility:hidden"; s.parentNode.appendChild(k); const w = k.getBoundingClientRect().width; k.remove(); return w; };
      const longest = names().reduce((a, s) => (natural(s) > natural(a) ? s : a));
      const widest = cols.reduce((a, c) => (c.getBoundingClientRect().width > a.getBoundingClientRect().width ? c : a));
      const now = wrapped(), sizes = [...new Set(lists.map((l) => getComputedStyle(l).fontSize))];
      // the size five equal columns would give: 6.4% of (grid - 4 gaps of 20px) / 5, between 12.16px and 14.4px
      const equal = Math.min(14.4, Math.max(12.16, ((document.querySelector(".skill-grid").getBoundingClientRect().width - 80) / 5) * 0.064));
      // Georgia (iPads, Macs) and Noto Serif (Android) draw this text up to about 15% wider than Cambria.
      lists.forEach((l) => { l.style.letterSpacing = "0.07em"; });
      return { now, wider: wrapped(), sizes, sameSize: Math.abs(parseFloat(sizes[0]) - equal) < 0.05, follows: widest.contains(longest), over: document.documentElement.scrollWidth - innerWidth };
    });
    R.ok(!r.now.length && !r.wider.length && r.sizes.length === 1 && r.sameSize && r.follows && r.over <= 0, `${width}px: every Capabilities item is on one line, also when the font is about 15% wider; the columns share the text size that equal columns would give, and the widest column holds the longest item (${JSON.stringify(r)})`);
    await ctx.close();
  }

  // print profile
  {
    const { ctx, page } = await open(b, base);
    await page.emulateMedia({ media: "print" });
    const r = await page.evaluate(() => { const vis = (s) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length > 0); return { shown: ["#about", "#research", "#experience", "#skills", "#education", "#contact"].filter((s) => !vis(s)), hidden: ["header", "canvas", "form", "#work", "[data-cv]", ".lang-switch", ".to-top"].filter(vis), text: document.body.innerText }; });
    R.ok(r.shown.length === 0, "print: profile sections are shown " + r.shown.join(","));
    R.ok(r.hidden.length === 0, "print: navigation, artwork, form, work cards, CV buttons and switches are hidden " + r.hidden.join(","));
    R.ok(r.text.includes(siteData.profile.links.email) && /10\.69814\/wp\/2026121/.test(r.text), "print: e-mail address and publication DOIs are printed");
    R.ok(!/\+\d{1,3}[\s().-]?\d{2,4}[\s().-]?\d{3}/.test(r.text) && !/Sketchbook|Send Message/.test(r.text), "print: no phone-number pattern, no Sketchbook or form text");
    const pubs = await page.evaluate(() => [...document.querySelectorAll("#research article")].map((a) => { const shown = (e) => !!e && e.getClientRects().length > 0; const toggle = a.querySelector(".pub-abstract-toggle"), button = a.querySelector(".pub-open-btn"); const x = shown(toggle) && toggle.getBoundingClientRect(), y = shown(button) && button.getBoundingClientRect(); return { link: !!button, printed: [...a.querySelectorAll('a[href^="https://"]')].filter((l) => shown(l) && getComputedStyle(l, "::after").content.includes("http")).length, covered: !!x && !!y && x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom }; }));
    R.ok(pubs.some((p) => p.link) && pubs.filter((p) => p.link).every((p) => p.printed === 1) && pubs.every((p) => !p.covered), `print: a publication's address is printed once, and its button does not cover the abstract line (${JSON.stringify(pubs)})`);
    R.ok((await page.evaluate(() => [...document.querySelectorAll(".xp-toggle")].filter((e) => e.getClientRects().length).length + [...document.querySelectorAll(".xp-collapsible-body")].filter((e) => !e.getClientRects().length).length)) === 0, "print: every role's details are printed and the Show details buttons are not");
    const f = path.join(os.tmpdir(), "hm-print.pdf"); await page.pdf({ path: f, format: "A4" });
    let pages = -1; try { pages = +/Pages:\s+(\d+)/.exec(execFileSync("pdfinfo", [f]).toString())[1]; } catch { /* pdfinfo missing */ }
    pages === -1 ? R.skip("print: page count (pdfinfo not installed)") : R.ok(pages >= 3 && pages <= 11, `print: the profile is ${pages} A4 pages (3-11 allowed)`);
    await ctx.close();
  }

  // accessibility (axe)
  // Known, documented and NOT changed (design is frozen): white text on the light-green accent in dark mode.
  const KNOWN_CONTRAST = []; // none: the four green buttons now use dark text in dark mode
  for (const [w, theme, lang] of [[390, "light"], [1280, "light"], [390, "dark"], [1280, "dark"], [1280, "light", "bn"], [1280, "dark", "bn"]]) {
    const { ctx, page } = await open(b, base, { width: w, theme, lang });
    await page.evaluate(axeSrc);
    const ax = await page.evaluate(async () => {
      const r = await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] });
      return r.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => ({ text: (document.querySelector(n.target[0])?.innerText || "").trim().slice(0, 40), html: n.html.slice(0, 80) })) }));
    });
    const unknown = ax.filter((v) => v.id !== "color-contrast" || v.nodes.some((n) => !KNOWN_CONTRAST.some((re) => re.test(n.text))));
    const knownCount = ax.filter((v) => v.id === "color-contrast").reduce((n, v) => n + v.nodes.length, 0);
    R.ok(unknown.length === 0, `axe ${theme}${lang ? "/" + lang : ""} @${w}: no new violations (${unknown.map((v) => v.id + "[" + v.nodes.map((n) => n.text || n.html).join(" | ") + "]").join(", ") || "none"}; known dark-mode button contrast: ${knownCount})`);
    await ctx.close();
  }

  // accessibility of the globe's Day & Night view (not the default tab, so the loop above never sees it)
  for (const theme of ["light", "dark"]) {
    const { ctx, page } = await open(b, base, { width: 1280, theme });
    await page.locator("#globe").scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: "Day & Night" }).click(); await page.waitForTimeout(1500);
    await page.evaluate(axeSrc);
    const ax = await page.evaluate(async () => (await axe.run(document.querySelector("#globe"), { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] })).violations.map((v) => v.id + ":" + v.nodes.map((n) => (n.html || "").slice(0, 60)).join("|")));
    R.ok(ax.length === 0, `axe ${theme}: the globe's Day & Night view has no violations (${ax.join(", ") || "none"})`);
    await ctx.close();
  }

  // The home page shows the items marked "home"; /work and /publications show all of them
  for (const { path: route, section, button, items, home } of [
    { path: "/work", section: "#work", button: "Show all work", items: siteData.work, home: homeWork },
    { path: "/publications", section: "#research", button: "Show all publications", items: siteData.publications, home: homePublications }
  ]) {
    for (const [width, theme] of [[1280, "light"], [1280, "dark"], [820, "light"], [390, "light"], [390, "dark"], [280, "light"]]) {
      const { ctx, page, problems } = await open(b, base, { width, theme, noWebGL: true });
      const onHome = await page.locator(`${section} article`).count();
      const link = page.locator(section).getByRole("link", { name: button, exact: true });
      const shown = (await link.count()) === 1;
      const offCentre = shown ? await link.evaluate((a) => { const c = a.getBoundingClientRect(), box = a.parentElement.getBoundingClientRect(); return Math.abs(c.left + c.right - box.left - box.right) / 2; }) : 0;
      if (shown) { await link.click(); await page.waitForURL(base + route); } else await page.goto(base + route);
      await page.waitForSelector("h1"); await page.evaluate(axeSrc); await page.waitForTimeout(400);
      const r = await page.evaluate(async () => {
        const cards = [...document.querySelectorAll("main article")].map((a) => a.getBoundingClientRect());
        const rows = Object.values(Object.groupBy(cards, (c) => Math.round(c.top)));
        const main = document.querySelector("main"); const cs = getComputedStyle(main);
        const full = main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        return { cards: cards.length, gaps: rows.filter((row) => Math.abs(Math.max(...row.map((c) => c.right)) - Math.min(...row.map((c) => c.left)) - full) > 2).length, over: document.documentElement.scrollWidth - innerWidth, h1: document.querySelectorAll("h1").length, csp: window.__csp.length, theme: document.documentElement.getAttribute("data-theme"), back: document.querySelector(".cs-back").getAttribute("href"),
          axe: (await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] })).violations.map((v) => v.id) };
      });
      R.ok(onHome === home.length && shown === items.length > home.length && offCentre < 1, `[${theme}] @${width}: the home page shows ${home.length} cards and the centred "${button}" button`);
      R.ok(r.cards === items.length && r.gaps === 0 && r.h1 === 1 && r.back === "/" + section, `[${theme}] @${width}: ${route} shows all ${items.length} cards and no row is half empty (${r.gaps})`);
      if (route === "/work") {
        const names = await page.evaluate(() => [...document.querySelectorAll("main article a[href^='/work/']")].map((x) => x.textContent.trim()));
        R.ok(names.length === items.filter((w) => w.caseStudy).length && names.every((t) => t === "Case Study"), `[${theme}] @${width}: every case-study button on /work says "Case Study"`);
      }
      R.ok(r.over <= 0 && r.csp === 0 && problems.length === 0 && r.theme === theme && r.axe.length === 0, `[${theme}] @${width}: ${route} has no sideways overflow, console errors, CSP or accessibility violations ${problems[0] || r.axe.join(", ")}`);
      await ctx.close();
    }
  }

  // The way back at the top of these pages goes to its section and stays on one line next to the name; the one at the bottom goes to the start
  // Phones draw the page in Georgia or Noto Serif, about 17% wider than Cambria, so the check asks for that much spare room.
  const backFits = async (page, text, short) => {
    const wrong = [];
    for (const width of [280, 319, 320, 344, 360, 375, 390, 412, 480, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const r = await page.evaluate(() => { const mid = (e) => { const c = e.getBoundingClientRect(); return (c.top + c.bottom) / 2; }; const back = document.querySelector(".cs-back"); const brand = document.querySelector(".cs-brand"); const row = back.parentElement; const cs = getComputedStyle(row); const room = row.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); return { text: back.innerText.trim(), apart: Math.abs(mid(back) - mid(brand)), over: document.documentElement.scrollWidth - innerWidth, tight: Math.round((brand.getBoundingClientRect().width + back.getBoundingClientRect().width) * 1.17 + parseFloat(cs.columnGap) - room) }; });
      if (r.text !== (width < 320 ? short : text) || r.apart > 4 || r.over > 0 || r.tight > 0) wrong.push(`${width}px ${JSON.stringify(r)}`);
    }
    return wrong;
  };
  for (const [route, text, short, section] of [["/work", "Back to Selected Work", "Selected Work", "work"], ["/publications", "Publications & Research", "Publications", "research"], ["/citecraft", "Publications & Research", "Publications", "research"]]) {
    const { ctx, page } = await open(b, base, { width: 1280, noWebGL: true });
    await page.goto(base + route); await page.waitForSelector(".cs-back");
    const wrong = await backFits(page, text, short);
    R.ok(wrong.length === 0, `${route}: "${text}" fits on one line with the name from 280px up ${wrong.join(", ")}`);
    const hover = [];
    for (const link of [page.locator(".cs-back"), page.locator(".cs-footer a")]) {
      const look = () => link.evaluate((a) => { const c = getComputedStyle(a); return [c.textDecorationLine, c.color]; });
      await page.mouse.move(0, 0); const before = await look();
      await link.hover(); const after = await look();
      if (after[0] !== "none" || after[1] === before[1]) hover.push(after.join(" "));
    }
    R.ok(hover.length === 0, `${route}: under the mouse the two links change colour and get no underline ${hover.join(", ")}`);
    await page.locator(".cs-back").click(); await page.waitForTimeout(2500);
    const top = await page.evaluate((id) => Math.round(document.getElementById(id).getBoundingClientRect().top), section);
    await page.goto(base + route); await page.locator(".cs-footer").getByRole("link", { name: "Back to Home" }).click(); await page.waitForTimeout(1200);
    R.ok(Math.abs(top) < 120 && page.url() === base + "/" && (await page.evaluate(() => scrollY)) === 0, `${route}: the top link opens the ${section} section (${top}px from the top), the bottom one the start of the home page`);
    await ctx.close();
  }
  // The same link on the case-study pages: a study shown on the home page goes back to Selected Work, one that is only in the full list to All Work
  for (const [slug, text, short] of [["devforge", "Back to Selected Work", "Selected Work"], ["fundraising-kpi-analysis", "Back to All Work", "All Work"]]) {
    const { ctx, page } = await open(b, base, { width: 1280, noWebGL: true });
    await page.goto(`${base}/work/${slug}`); await page.waitForSelector(".cs-back");
    const wrong = await backFits(page, text, short);
    R.ok(wrong.length === 0, `/work/${slug}: "${text}" fits on one line with the name from 280px up ${wrong.join(", ")}`);
    await ctx.close();
  }

  // case-study pages, 404 screen, hero button, CV request form, experience details and phone menu
  {
    const caseSrc = fs.readFileSync(path.join(root, "src/data/caseStudies.ts"), "utf8");
    const slugs = [...caseSrc.matchAll(/^\s+slug: '([a-z0-9-]+)'/gm)].map((m) => m[1]);
    // Cards with a caseStudy must point at a real page. Some cards have none (Personal Assistant).
    R.ok(siteData.work.filter((w) => w.caseStudy).every((w) => slugs.includes(w.caseStudy)), `every Selected Work item that has a case study points at a real page (${slugs.join(", ")})`);
    for (const theme of ["light", "dark"]) {
      for (const slug of slugs) {
        const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, colorScheme: theme });
        await ctx.addInitScript((t) => { try { localStorage.setItem("theme", t); } catch { /* ignore */ } }, theme);
        const page = await ctx.newPage(); const problems = [];
        page.on("console", (m) => { if (["error", "warning"].includes(m.type())) problems.push(m.text().slice(0, 160)); });
        page.on("pageerror", (e) => problems.push(String(e).slice(0, 160)));
        await page.addInitScript(() => { window.__csp = []; document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(e.violatedDirective)); });
        const res = await page.goto(`${base}/work/${slug}`); await page.waitForSelector("h1"); await page.waitForTimeout(500);
        const r = await page.evaluate(() => ({ h1: document.querySelector("h1")?.textContent || "", title: document.title, sections: document.querySelectorAll(".cs-section").length, overflow: document.documentElement.scrollWidth - innerWidth, back: document.querySelector(".cs-back")?.getAttribute("href"), img: (() => { const i = document.querySelector(".cs-figure img"); return !!i && i.complete && i.naturalWidth > 0; })(), canonical: document.querySelector("link[rel=canonical]")?.getAttribute("href"), csp: window.__csp.length, theme: document.documentElement.getAttribute("data-theme") }));
        R.ok(res.status() === 200 && r.h1.length > 3 && /Case study/.test(r.title) && r.sections >= 3 && r.img && r.back === (homeWork.some((w) => w.caseStudy === slug) ? "/#work" : "/work") && r.canonical === `https://hredoymesha.com/work/${slug}`, `[${theme}] /work/${slug} loads with its heading, sections, picture, back link and canonical address`);
        R.ok(r.overflow <= 0 && r.csp === 0 && problems.length === 0 && r.theme === theme, `[${theme}] /work/${slug} has no sideways overflow at 360px, no console errors or CSP violations ${problems[0] || ""}`);
        await ctx.close();
      }
    }
    {
      const ctx = await b.newContext({ viewport: { width: 360, height: 740 } }); const page = await ctx.newPage(); const problems = [];
      // Chromium logs the 404 status of the page itself as a console error; that message is expected and is not counted.
      page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/status of 404/.test(m.text())) problems.push(m.text().slice(0, 160)); });
      const res = await page.goto(`${base}/work/not-a-page`); await page.waitForSelector("h1");
      R.ok(res.status() === 404 && /does not exist/.test(await page.textContent("h1")) && (await page.getAttribute("a.not-found-link", "href")) === "/", "an unknown address answers 404 and shows the page-not-found screen with a link home");
      R.ok(problems.length === 0, `the page-not-found screen has no console errors ${problems[0] || ""}`);
      const home = await page.goto(`${base}/`); R.ok(home.status() === 200, "the home page answers 200");
      await ctx.close();
    }
    for (const [pth, label] of [["/sitemap.xml", "sitemap"], ["/robots.txt", "robots"], ["/favicon.ico", "favicon.ico"], ["/apple-touch-icon.png", "apple-touch-icon"], ["/assets/favicon-192.png", "favicon-192.png"]]) {
      const r = await fetch(base + pth); R.ok(r.status === 200, `${label} is served (${r.status})`);
    }
    {
      const { ctx, page, problems, requests } = await open(b, base);
      const links = await page.evaluate(() => [...document.querySelectorAll("#work article a[href^='/work/']")].map((a) => a.getAttribute("href")));
      R.ok(links.length === homeWork.filter((w) => w.caseStudy).length && links.every((h) => slugs.includes(h.replace("/work/", ""))), `Selected Work shows ${links.length} case-study buttons that point at real pages`);
      const names = await page.evaluate(() => [...document.querySelectorAll("#work article a[href^='/work/']")].map((a) => a.textContent.trim()));
      R.ok(names.length > 0 && names.every((t) => t === "Case Study"), `every case-study button in Selected Work says "Case Study" (${[...new Set(names)].join(", ")})`);
      const pa = await page.evaluate(() => { const a = [...document.querySelectorAll("#work article")].find((x) => x.querySelector("h3")?.textContent === "Personal Assistant"); return a ? { n: [...document.querySelectorAll("#work article")].indexOf(a) + 1, btns: [...a.querySelectorAll("a")].map((l) => ({ t: l.textContent.replace(/\s*\(opens in a new tab\)/, "").trim(), h: l.getAttribute("href"), tg: l.getAttribute("target"), rel: l.getAttribute("rel") })) } : null; });
      const df = await page.evaluate(() => { const a = [...document.querySelectorAll("#work article")].find((x) => x.querySelector("h3")?.textContent === "DevForge: Web Dev Workbench"); return a ? [...a.querySelectorAll("a")].map((l) => ({ t: l.textContent.replace(/\s*\(opens in a new tab\)/, "").trim(), h: l.getAttribute("href"), tg: l.getAttribute("target") })) : null; });
      const dfData = siteData.work.find((w) => w.caseStudy === "devforge");
      R.ok(!!df && df.length === 2 && df[0].t === "Case Study" && df[0].h === "/work/devforge" && !df[0].tg && df[1].t === "Chrome Store" && df[1].h === dfData.actions[0].url && df[1].tg === "_blank", "the DevForge card has a Case Study button and a Chrome Store button that opens in a new tab");
      const paData = siteData.work.find((w) => w.title === "Personal Assistant");
      R.ok(!!pa && pa.n === 3 && pa.btns.length === 2 && pa.btns.every((b) => b.tg === "_blank" && /noopener/.test(b.rel)) && JSON.stringify(pa.btns.map((b) => [b.t, b.h])) === JSON.stringify(paData.actions.map((a) => [a.label, a.url])), "the Personal Assistant card is third and has two buttons (Web preview, Download APK) that open in a new tab, and no case-study link");
      // hero button: opens the anonymous note
      await page.getByRole("button", { name: /Prefer to stay anonymous/ }).click();
      const inView = await page.waitForFunction(() => { const r = document.getElementById("contact").getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, null, { timeout: 8000 }).then(() => true, () => false);
      R.ok(inView, "the hero's anonymous-note button scrolls to the contact form");
      // working-hours widget
      const pills = await page.evaluate(() => [...document.querySelectorAll(".work-status")].map((e) => e.textContent.trim()));
      R.ok(pills.length === 2 && pills.every((t) => /^(Working|Off) hours$/.test(t)), `the clocks show working-hours notes (${pills.join(", ")})`);
      await page.locator("#top").scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollTo(0, 0));
      // CV request form: required fields stop an empty form; a filled form posts to the contact API
      await page.locator(".cv-request summary").click();
      const before = requests.filter((u) => u.endsWith("/api/contact")).length;
      await page.getByRole("button", { name: "Send request" }).click(); await page.waitForTimeout(400);
      R.ok(requests.filter((u) => u.endsWith("/api/contact")).length === before, "the CV request form does not send an empty request");
      await page.getByLabel("Your name").fill("Test Reader"); await page.getByLabel("Your e-mail").fill("reader@example.com"); await page.getByLabel("Reason for the request").fill("Checking the form in a test.");
      const post = page.waitForRequest((r) => r.url().endsWith("/api/contact") && r.method() === "POST");
      await page.getByRole("button", { name: "Send request" }).click();
      const body = JSON.parse((await post).postData() || "{}");
      await page.waitForSelector(".cv-request-note", { timeout: 8000 });
      R.ok(/^CV request: /.test(body.subject) && /Checking the form/.test(body.message) && body.isAnonymous === false && body.hp === "", "a filled CV request form posts a normal contact message (subject starts with \"CV request:\")");
      R.ok(!!(await page.textContent(".cv-request-note")).trim(), "the CV request form shows the result to the visitor");
      R.ok(problems.length === 0, `no console errors during these checks ${problems[0] || ""}`);
      await ctx.close();
    }
    {
      // Experience: one card per role. The current role is open; the details of the others are closed until their button is used.
      // From tablet width up the current role takes a whole row and the others sit in level pairs; phones show one card per row.
      const roles = siteData.experience.length + siteData.personalExperience.length;
      for (const width of [390, 820, 1280]) {
        const { ctx, page } = await open(b, base, { width, height: 844, noWebGL: true });
        const st = await page.evaluate(() => { const box = (e) => e.getBoundingClientRect(); const list = box(document.querySelector(".xp-list")); const cards = [...document.querySelectorAll(".xp-card")]; return { cards: cards.length, toggles: [...document.querySelectorAll(".xp-toggle")].filter((e) => e.getClientRects().length).length, shown: [...document.querySelectorAll(".xp-collapsible-body")].filter((e) => getComputedStyle(e).display !== "none").length, first: !cards[0].querySelector(".xp-toggle") && cards[0].querySelectorAll(".xp-points li").length > 0 && cards[0].querySelector(".xp-points").getClientRects().length > 0, firstWide: Math.abs(box(cards[0]).width - list.width) < 1, columns: getComputedStyle(cards[0].querySelector(".xp-points")).columnCount, perRow: new Set(cards.slice(1).map((c) => Math.round(box(c).left))).size, uneven: cards.slice(1).filter((c, i, rest) => { const mate = rest[i % 2 ? i - 1 : i + 1]; return mate && (Math.abs(box(mate).top - box(c).top) > 1 || Math.abs(box(mate).height - box(c).height) > 1); }).length, out: cards.filter((c) => c.scrollWidth > c.clientWidth + 1 || box(c).right > list.right + 1).length, over: document.documentElement.scrollWidth - innerWidth }; });
        R.ok(st.cards === roles && st.toggles === roles - 1 && st.shown === 0 && st.first, `${width}px: ${st.cards} experience cards; the current role is open and has no button, the other ${st.toggles} start closed`);
        R.ok(st.firstWide && st.out === 0 && st.over <= 0 && (width < 768 ? st.perRow === 1 && st.columns !== "2" : st.perRow === 2 && st.uneven === 0 && st.columns === "2"), `${width}px: the current role takes a whole row${width < 768 ? " and the cards follow one per row" : " with its points in two columns, and the earlier roles sit in level pairs"} (${JSON.stringify(st)})`);
        const first = page.locator(".xp-toggle").first();
        await first.scrollIntoViewIfNeeded(); await first.click();
        const open1 = await page.evaluate(() => { const t = document.querySelector(".xp-toggle"); return { expanded: t.getAttribute("aria-expanded"), text: t.textContent.trim(), shown: getComputedStyle(document.getElementById(t.getAttribute("aria-controls"))).display }; });
        R.ok(open1.expanded === "true" && open1.shown !== "none" && open1.text === "Hide details", `${width}px: 'Show details' opens the details of that role (aria-expanded true) and turns into 'Hide details'`);
        await first.focus(); await page.keyboard.press("Enter");
        R.ok((await first.getAttribute("aria-expanded")) === "false" && (await page.evaluate(() => [...document.querySelectorAll(".xp-collapsible-body")].filter((e) => getComputedStyle(e).display !== "none").length)) === 0, `${width}px: the keyboard closes the details again`);
        // one more role would leave a card without a partner: it takes the whole row, like the first
        const odd = await page.evaluate(() => { const list = document.querySelector(".xp-list"); const extra = list.lastElementChild.cloneNode(true); list.appendChild(extra); const full = Math.abs(extra.getBoundingClientRect().width - list.getBoundingClientRect().width) < 1; extra.remove(); return full; });
        R.ok(odd, `${width}px: with an odd number of earlier roles the last card takes a whole row, so no place stays empty`);
        await ctx.close();
      }
      // phone menu leaves room to see the page
      for (const [w, h] of [[320, 568], [375, 667], [568, 320]]) {
        const m = await open(b, base, { width: w, height: h, noWebGL: true });
        await m.page.getByRole("button", { name: /navigation menu/i }).click(); await m.page.waitForTimeout(300);
        const hh = await m.page.evaluate(() => document.querySelector("header").getBoundingClientRect().height);
        R.ok(hh <= h * 0.62, `phone menu at ${w}x${h} leaves the page visible (menu header ${Math.round(hh)}px of ${h}px)`);
        await m.ctx.close();
      }
    }
  }

  // links with a section address (/#work) open at that section, also from a case-study page
  for (const [width, height] of [[1280, 800], [390, 844]]) {
    for (const id of ["about", "research", "experience", "work", "skills", "education", "contact"]) {
      const ctx = await b.newContext({ viewport: { width, height } });
      const page = await ctx.newPage();
      await page.goto(`${base}/#${id}`, { waitUntil: "load" });
      await page.waitForTimeout(1800);
      const r = await page.evaluate((id) => ({ y: Math.round(scrollY), top: Math.round(document.getElementById(id).getBoundingClientRect().top) }), id);
      R.ok(r.y > 50 && r.top >= -2 && r.top < height * 0.4, `@${width}: /#${id} opens at its section (scrolled ${r.y}px, section top ${r.top}px)`);
      await ctx.close();
    }
  }
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    for (const route of ["/", "/work", "/publications", "/citecraft", "/work/devforge", "/work/erp-bd", "/work/fundraising-kpi-analysis", "/work/retail-operations-dashboard"]) {
      await page.goto(`${base}${route}`, { waitUntil: "load" });
      const hiddenFirst = await page.evaluate(() => document.querySelector(".skip-link").getBoundingClientRect().bottom <= 0);
      await page.keyboard.press("Tab");
      const shown = await page.evaluate(() => document.activeElement.className === "skip-link" && document.activeElement.getBoundingClientRect().top >= 0);
      await page.keyboard.press("Enter");
      const onMain = await page.evaluate(() => document.activeElement.id === "main-content" && !!document.activeElement.closest("main") && scrollY === 0 && location.hash === "");
      await page.keyboard.press("Tab");
      const inside = await page.evaluate(() => !!document.activeElement.closest("main") && document.activeElement.id !== "main-content");
      R.ok(hiddenFirst && shown && onMain && inside, `${route}: "Skip to main content" is hidden until the first Tab, then Enter moves the focus into the page without scrolling or changing the address`);
    }
    await page.goto(`${base}/work/devforge`, { waitUntil: "load" });
    const store = await page.evaluate(() => ({ top: [...document.querySelectorAll(".cs-tag-row a")].map((a) => [a.textContent.replace(/\s*\(opens in a new tab\)/, "").trim(), a.getAttribute("href"), a.getAttribute("target")]), bottom: [...document.querySelectorAll(".cs-links a")].map((a) => [a.textContent.replace(/\s*\(opens in a new tab\)/, "").trim(), a.getAttribute("href")]) }));
    const storeUrl = siteData.work.find((w) => w.caseStudy === "devforge").actions[0].url;
    R.ok(JSON.stringify(store.top) === JSON.stringify([["Chrome Store", storeUrl, "_blank"]]) && store.bottom.some(([t, h]) => t === "Install from Chrome Web Store" && h === storeUrl) && store.bottom.some(([t]) => t === "Source on GitHub"), "the DevForge case study has a Chrome Store button at the top and Source on GitHub and Install from Chrome Web Store at the bottom, all with the card's store address");
    R.ok(await page.evaluate(() => document.querySelector(".cs-footer a")?.textContent.trim() === "Back to Home" && document.querySelector(".cs-footer a")?.getAttribute("href") === "/"), "the case study footer link is called Back to Home and opens the home page");
    await page.getByRole("link", { name: "Back to Selected Work" }).click();
    await page.waitForTimeout(1800);
    const r = await page.evaluate(() => ({ y: Math.round(scrollY), top: Math.round(document.getElementById("work").getBoundingClientRect().top) }));
    R.ok(r.y > 50 && r.top >= -2 && r.top < 320, `"Back to Selected Work" lands on the Selected Work section (scrolled ${r.y}px, section top ${r.top}px)`);
    await page.mouse.wheel(0, 1500); await page.waitForTimeout(1200);
    R.ok((await page.evaluate(() => Math.round(scrollY))) > r.y + 500, "after landing, the page does not pull a visitor who scrolls back to the section");
    await ctx.close();
    for (const hash of ["", "#unknown-section", "#%E0%A4%A", "#top"]) {
      const c2 = await b.newContext({ viewport: { width: 1280, height: 800 } });
      const p2 = await c2.newPage(); const errs = [];
      p2.on("pageerror", (e) => errs.push(String(e))); p2.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
      await p2.goto(`${base}/${hash}`, { waitUntil: "load" }); await p2.waitForTimeout(1200);
      R.ok((await p2.evaluate(() => Math.round(scrollY))) === 0 && errs.length === 0, `the home page with address "${hash || "(none)"}" stays at the top without errors ${errs[0] || ""}`);
      await c2.close();
    }
  }

  // The globe: nothing of it is downloaded until the visitor scrolls close; then it loads, draws, turns to a city and survives a lost graphics context
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage(); const urls = []; const problems = [];
    page.on("request", (r) => urls.push(r.url()));
    page.on("pageerror", (e) => problems.push(String(e))); page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
    await page.addInitScript(() => { window.__clears = 0; const clear = WebGL2RenderingContext.prototype.clear; WebGL2RenderingContext.prototype.clear = function (...a) { window.__clears++; return clear.apply(this, a); }; });
    await page.goto(base, { waitUntil: "networkidle" }); await page.waitForTimeout(1200);
    R.ok(!urls.some((u) => /\/textures\/|GlobeRenderer/.test(u)), "the 3D code and the Earth pictures are not downloaded before the visitor scrolls near the globe");
    R.ok((await page.locator("#globe canvas").count()) === 0, "no globe canvas exists before the visitor scrolls near it");
    await page.evaluate(() => document.getElementById("globe").scrollIntoView({ block: "start", behavior: "instant" })); await page.waitForTimeout(5000);
    R.ok(urls.some((u) => /GlobeRenderer/.test(u)) && urls.filter((u) => /\/textures\//.test(u)).length === 3, "close to the globe, the 3D code and the three Earth pictures are downloaded");
    R.ok((await page.locator("#globe canvas").count()) === 1 && (await page.getByText("Loading the globe").count()) === 0, "the globe is drawn and the loading note is gone");
    const frames = async (ms) => { const a = await page.evaluate(() => window.__clears); await page.waitForTimeout(ms); return (await page.evaluate(() => window.__clears)) - a; };
    const idleFrames = await frames(3000);
    R.ok(idleFrames > 5, `the globe keeps drawing while it is on screen (${idleFrames} frames in 3 s)`);
    const canvas = page.locator("#globe canvas");
    const still = await canvas.screenshot();
    await page.getByRole("button", { name: /Helsinki/ }).first().click(); await page.waitForTimeout(3500);
    const onHelsinki = await canvas.screenshot();
    R.ok(!still.equals(onHelsinki), "a click on the Helsinki card turns the globe");
    await page.getByRole("button", { name: /Dhaka/ }).first().click(); await page.waitForTimeout(3500);
    R.ok(!onHelsinki.equals(await canvas.screenshot()), "a click on the Dhaka card turns the globe to Dhaka");
    await page.getByRole("button", { name: "Reset view" }).click(); await page.waitForTimeout(3000);
    // lost graphics context: the globe pauses, comes back by itself, and draws again
    await page.evaluate(() => { const gl = document.querySelector("#globe canvas").getContext("webgl2"); window.__lose = gl.getExtension("WEBGL_lose_context"); window.__lose.loseContext(); }); await page.waitForTimeout(700);
    R.ok((await page.getByText("paused the graphics").count()) >= 1, "when the browser takes the graphics away, the globe says it is paused");
    await page.evaluate(() => window.__lose.restoreContext()); await page.waitForTimeout(2500);
    const after = await frames(2000);
    R.ok((await page.getByText("paused the graphics").count()) === 0 && (await page.getByText("WebGL Not Available").count()) === 0 && after > 5, `after the graphics come back, the globe draws again by itself (${after} frames in 2 s)`);
    // scrolled far away: the clock and drawing stop
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" })); await page.waitForTimeout(1500);
    R.ok((await frames(2000)) === 0, "the globe does not draw while it is far off screen");
    R.ok(problems.length === 0, `no console errors or page errors during the globe tests ${problems[0] || ""}`);
    await ctx.close();
  }

  // The globe on a phone and in the Day & Night view
  {
    const phone = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await phone.newPage(); const problems = [];
    page.on("pageerror", (e) => problems.push(String(e))); page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
    await page.goto(`${base}/#globe`, { waitUntil: "load" }); await page.waitForTimeout(5000);
    const geo = await page.evaluate(() => { const c = document.querySelector("#globe canvas").parentElement.getBoundingClientRect(); const z = document.querySelector('#globe button[aria-label="Zoom in"]').getBoundingClientRect(); return { boxTop: c.top, ctlBottom: z.bottom, ctlLeft: z.left, ctlRight: z.right }; });
    R.ok(geo.ctlBottom <= geo.boxTop + 1 && geo.ctlLeft >= 0 && geo.ctlRight <= 390, `phone: the zoom and tilt buttons sit above the globe box, not on the globe (buttons end at ${Math.round(geo.ctlBottom)}px, box starts at ${Math.round(geo.boxTop)}px)`);
    const canvas = page.locator("#globe canvas");
    await page.getByRole("button", { name: "Day & Night" }).tap(); await page.waitForTimeout(3500);
    R.ok(!(await page.locator("#globe .absolute.z-10.max-w-\\[220px\\]").isVisible()), "phone: the Day & Night note is not drawn over the globe (the times are in the panel below)");
    R.ok(/Dhaka \d\d:\d\d · (Day|Night|Twilight)/.test(await page.locator("#globe").innerText()) && /Helsinki \d\d:\d\d · (Day|Night|Twilight)/.test(await page.locator("#globe").innerText()), "phone: the panel under the globe shows each city's local time and day or night");
    const beforeSun = await canvas.screenshot();
    await page.getByRole("button", { name: /Helsinki/ }).first().tap(); await page.waitForTimeout(3500);
    R.ok(!beforeSun.equals(await canvas.screenshot()), "a city button in the Day & Night panel turns the globe to that city");
    await page.getByRole("button", { name: "Living Globe" }).tap(); await page.waitForTimeout(3500);
    // a tap on the globe: no keyboard focus frame, drag-anywhere mode on, and off again by itself
    const box = await canvas.boundingBox(); await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); await page.waitForTimeout(400);
    const afterTap = await page.evaluate(() => { const c = document.querySelector("#globe canvas"); return { action: c.style.touchAction, focused: document.activeElement === c, outline: getComputedStyle(c).outlineStyle }; });
    R.ok(afterTap.action === "none" && afterTap.outline === "none", `phone: a tap on the globe switches drag-anywhere on, and no focus frame is drawn around it (${JSON.stringify(afterTap)})`);
    await page.waitForTimeout(10800);
    R.ok((await page.evaluate(() => document.querySelector("#globe canvas").style.touchAction)) === "pan-y", "phone: after ten quiet seconds the page scrolls over the globe again");
    R.ok(problems.length === 0, `no errors on the phone globe tests ${problems[0] || ""}`);
    await phone.close();
    const desk = await b.newContext({ viewport: { width: 1280, height: 800 } }); const dp = await desk.newPage();
    await dp.goto(`${base}/#globe`, { waitUntil: "load" }); await dp.waitForTimeout(5000);
    await dp.getByRole("button", { name: "Day & Night" }).click(); await dp.waitForTimeout(1500);
    const ov = await dp.evaluate(() => { const o = document.querySelector("#globe .absolute.z-10.max-w-\\[220px\\]"); const c = document.querySelector("#globe canvas").getBoundingClientRect(); if (!o) return null; const q = o.getBoundingClientRect(); return { visible: q.width > 0, inside: q.left >= c.left - 1 && q.right <= c.right + 1 }; });
    R.ok(ov && ov.visible && ov.inside, "desktop: the Day & Night note with both cities' local times stays in the corner of the globe");
    await desk.close();
  }

  // Large text sizes on small screens: nothing runs off the screen, the toast does not cover the back-to-top button
  {
    for (const [w, zoom, route] of [[320, 200, "/"], [390, 200, "/"], [280, 200, "/"], [390, 300, "/"], [320, 300, "/"], [280, 300, "/"], [280, 250, "/work/devforge"], [320, 200, "/work/devforge"], [390, 200, "/work/erp-bd"]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: 700 }, bypassCSP: true });
      const page = await ctx.newPage();
      await page.goto(base + route, { waitUntil: "load" });
      await page.addStyleTag({ content: `html { font-size: ${16 * zoom / 100}px !important; }` }); await page.waitForTimeout(800);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      R.ok(wide <= 0, `${w}px wide, text at ${zoom}%, ${route}: the page does not scroll sideways (${wide}px too wide)`);
      await ctx.close();
    }
    {
      const clockCtx = await b.newContext({ viewport: { width: 320, height: 700 } });
      const clockPage = await clockCtx.newPage();
      await clockPage.goto(base + "/", { waitUntil: "load" }); await clockPage.waitForTimeout(800);
      const sizes = await clockPage.evaluate(() => [...document.querySelectorAll("span")].filter((x) => /^\d\d:\d\d:\d\d$/.test(x.textContent.trim())).map((x) => parseFloat(getComputedStyle(x).fontSize)));
      R.ok(sizes.length === 4 && sizes.slice(0, 2).every((n) => n === 24) && sizes.slice(2).every((n) => n === 14), `320px wide, normal text: the four clocks keep their usual size (${sizes.join(", ")} px)`);
      await clockCtx.close();
    }
    {
      const bigCtx = await b.newContext({ viewport: { width: 280, height: 640 }, bypassCSP: true });
      const bigPage = await bigCtx.newPage();
      await bigPage.goto(base + "/", { waitUntil: "load" });
      await bigPage.addStyleTag({ content: "html { font-size: 48px !important; }" }); await bigPage.waitForTimeout(600);
      await bigPage.evaluate(() => window.scrollTo(0, 900)); await bigPage.waitForTimeout(500);
      const big = await bigPage.evaluate(() => {
        const t = document.querySelector('button[aria-label="Back to top"]').getBoundingClientRect();
        return { w: Math.round(t.width), h: Math.round(t.height), header: document.querySelector("header").getBoundingClientRect().height / innerHeight };
      });
      R.ok(big.w <= 44 && big.h <= 44, `280px wide, text at 300%: the back-to-top button stays 44px (${big.w}x${big.h})`);
      R.ok(big.header < 0.4, `280px wide, text at 300%: the top bar takes less than 40% of the screen (${Math.round(big.header * 100)}%)`);
      await bigCtx.close();
    }
    const ctx = await b.newContext({ viewport: { width: 320, height: 640 } });
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
    const page = await ctx.newPage();
    await page.goto(base + "/#contact", { waitUntil: "load" }); await page.waitForTimeout(1200); await page.evaluate(() => window.scrollBy(0, 600)); await page.waitForTimeout(600);
    await page.getByRole("button", { name: /copy.*email|email.*copy/i }).first().click(); await page.waitForTimeout(500);
    const overlap = await page.evaluate(() => {
      const t = document.querySelector("div.fixed[role=status]"), k = document.querySelector('button[aria-label="Back to top"]');
      if (!t || !k) return "missing";
      const a = t.getBoundingClientRect(), c = k.getBoundingClientRect();
      return !(a.right < c.left || a.left > c.right || a.bottom < c.top || a.top > c.bottom);
    });
    R.ok(overlap === false, `320px wide: the pop-up message does not cover the back-to-top button (${overlap})`);
    await ctx.close();
  }

  // The phone menu closes with Escape, and a reload or the Back button returns to the old scroll position
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage(); const problems = [];
    page.on("pageerror", (e) => problems.push(String(e))); page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
    await page.goto(base + "/", { waitUntil: "load" }); await page.waitForTimeout(1200);
    const toggle = page.getByRole("button", { name: /toggle navigation menu/i });
    await page.keyboard.press("Escape");
    R.ok((await page.locator("nav.mobile-menu").count()) === 0, "Escape with the phone menu closed does nothing");
    await toggle.click(); await page.waitForTimeout(300);
    R.ok((await page.locator("nav.mobile-menu").count()) === 1, "the phone menu opens");
    const entries = await page.locator("nav.mobile-menu > *").allInnerTexts();
    R.ok(entries.length === 8 && entries[7] === "Anonymous Note" && !/\p{Extended_Pictographic}/u.test(entries.join("")), `the phone menu has eight entries, the last is Anonymous Note, and none has an emoji (${entries.join(", ")})`);
    R.ok((await page.getByRole("link", { name: "See the work" }).locator("svg").count()) === 0, "the See the work button has no arrow");
    await page.keyboard.press("Escape"); await page.waitForTimeout(300);
    R.ok((await page.locator("nav.mobile-menu").count()) === 0, "Escape closes the phone menu");
    R.ok(await page.evaluate(() => document.activeElement?.getAttribute("aria-label") === "Toggle navigation menu"), "after Escape the keyboard focus is back on the menu button");
    R.ok((await toggle.getAttribute("aria-expanded")) === "false", "aria-expanded is false after Escape");
    await toggle.click(); await page.locator("nav.mobile-menu").getByRole("button", { name: "Anonymous Note" }).click(); await page.waitForTimeout(1800);
    R.ok((await page.locator("nav.mobile-menu").count()) === 0 && (await page.evaluate(() => [...document.querySelectorAll("#contact button[aria-pressed=true]")].some((x) => /Anonymous/.test(x.textContent)))), "Anonymous Note in the phone menu closes the menu and opens the anonymous form");
    const gap = await page.evaluate(async () => {
      let y = -1; while (y !== window.scrollY) { y = window.scrollY; await new Promise((r) => setTimeout(r, 200)); }
      return Math.round(document.getElementById("message-form").getBoundingClientRect().top - document.querySelector("header").getBoundingClientRect().bottom);
    });
    R.ok(gap >= 0 && gap <= 40, `from the phone menu the page stops with the message form just below the header (${gap}px below)`);
    const at = () => page.evaluate(() => Math.round(window.scrollY));
    await page.evaluate(() => window.scrollTo({ top: 6000, behavior: "instant" })); await page.waitForTimeout(700);
    await page.reload({ waitUntil: "load" }); await page.waitForTimeout(2500);
    const afterReload = await at();
    R.ok(Math.abs(afterReload - 6000) <= 6, `a reload returns to the old scroll position (${afterReload})`);
    await page.evaluate(() => window.scrollTo({ top: 4000, behavior: "instant" })); await page.waitForTimeout(700);
    await page.goto(base + "/work/devforge", { waitUntil: "load" }); await page.waitForTimeout(500);
    await page.goBack({ waitUntil: "load" }); await page.waitForTimeout(3000);
    const afterBack = await at();
    R.ok(Math.abs(afterBack - 4000) <= 6, `the Back button from a case study returns to the old scroll position (${afterBack})`);
    await page.goto(base + "/work/devforge", { waitUntil: "load" }); await page.waitForTimeout(500);
    await page.goto(base + "/#work", { waitUntil: "load" }); await page.waitForTimeout(3500);
    const workTop = await page.evaluate(() => Math.round(document.getElementById("work").getBoundingClientRect().top));
    R.ok(Math.abs(workTop) <= 90, `a new visit to /#work still lands on the Work section (${workTop}px from the top)`);
    R.ok(problems.length === 0, `no errors during the Escape and scroll tests ${problems[0] || ""}`);
    await ctx.close();
  }

  // Anonymous Note has one place at every width: the header button on computers, the menu below that
  {
    for (const [width, inHeader] of [[390, false], [640, false], [768, false], [1023, false], [1024, true], [1440, true]]) {
      const ctx = await b.newContext({ viewport: { width, height: 800 } });
      const page = await ctx.newPage(); await page.goto(base + "/", { waitUntil: "load" }); await page.waitForTimeout(600);
      if (!inHeader) await page.getByRole("button", { name: /toggle navigation menu/i }).click();
      const places = await page.evaluate(() => [...document.querySelectorAll("header button")].filter((x) => x.textContent.trim() === "Anonymous Note" && x.getBoundingClientRect().width > 0).map((x) => (x.closest("nav") ? "menu" : "header")));
      R.ok(places.length === 1 && places[0] === (inHeader ? "header" : "menu"), `${width}px: Anonymous Note shows once, in the ${inHeader ? "header" : "menu"} (${places.join(", ") || "nowhere"})`);
      await ctx.close();
    }
  }

  // Each case-study page has its own link-preview picture, served by the real build
  {
    for (const [slug, file] of [["devforge", "devforge-v2.jpg"], ["retail-operations-dashboard", "retail-operations-dashboard.png"], ["fundraising-kpi-analysis", "fundraising-kpi-analysis.jpg"], ["erp-bd", "erp-bd.jpg"]]) {
      const page = await fetch(`${base}/work/${slug}`).then((r) => r.text());
      R.ok(page.includes(`property="og:image" content="https://hredoymesha.com/share/${file}"`) && page.includes(`name="twitter:image" content="https://hredoymesha.com/share/${file}"`), `${slug}: the page names its own sharing picture`);
      const pic = await fetch(`${base}/share/${file}`);
      R.ok(pic.status === 200 && /^image\/(jpeg|png)/.test(pic.headers.get("content-type") || "") && (await pic.arrayBuffer()).byteLength < 400000, `${slug}: the sharing picture is served as a small image`);
    }
    const home = await fetch(`${base}/`).then((r) => r.text());
    R.ok(home.includes('property="og:image" content="https://hredoymesha.com/og-image-2.png"'), "the home page keeps its own sharing picture");
  }

  // The health page tells nothing about the mail or CiteCraft set-up, and the contact card file is a valid vCard
  {
    const health = await fetch(`${base}/healthz`).then((r) => r.json());
    R.ok(JSON.stringify(health) === JSON.stringify({ ok: true }), `/healthz answers only {"ok":true} (${JSON.stringify(health)})`);
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
    const page = await ctx.newPage(); await page.goto(base + "/", { waitUntil: "load" });
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save contact card" }).click()]);
    const vcf = fs.readFileSync(await dl.path(), "utf8");
    const lines = vcf.split("\r\n");
    R.ok(dl.suggestedFilename() === "MD-Hredoy-Mesha.vcf" && vcf.startsWith("BEGIN:VCARD\r\nVERSION:3.0\r\n") && vcf.endsWith("END:VCARD\r\n"), "the contact card downloads as MD-Hredoy-Mesha.vcf and is wrapped in BEGIN:VCARD / END:VCARD");
    R.ok(!/(^|[^\r])\n/.test(vcf), "every line of the contact card ends with CRLF");
    R.ok(lines.includes(`TITLE:${siteData.profile.role}`) && lines.includes(`FN:${siteData.profile.name}`) && lines.includes(`EMAIL;TYPE=INTERNET:${siteData.profile.links.email}`), "the contact card title, name and e-mail are the ones on the site");
    await ctx.close();
  }

  // Portfolio Assistant chat box (no AI keys here, so it answers the approved FAQ questions only)
  {
    const { ctx, page, problems } = await open(b, base, { noWebGL: true });
    const launch = page.getByRole("button", { name: "Ask AI about my work" });
    R.ok(await launch.isVisible(), "the chat button is visible with the name \"Ask AI about my work\"");
    await launch.click();
    const win = page.getByRole("dialog", { name: "Portfolio Assistant" });
    R.ok(await win.isVisible(), "the chat button opens the Portfolio Assistant window");
    // The box gets the focus one animation frame after the window opens, so wait up to 1 second for it.
    const focused = await page.waitForFunction(() => document.activeElement?.id === "chat-input", null, { timeout: 1000 }).then(() => true, () => false);
    R.ok(focused, "the question box gets the keyboard focus when the chat opens");
    await page.getByRole("button", { name: "Experience", exact: true }).click();
    await page.waitForSelector(".chat-a .chat-src", { timeout: 8000 });
    const ans = await page.evaluate(() => ({ text: document.querySelector(".chat-a-text")?.textContent ?? "", src: document.querySelector(".chat-src")?.getAttribute("href"), label: document.querySelector(".chat-src")?.textContent }));
    R.ok(/F2F Team Leader at UNICEF Finland/.test(ans.text) && ans.src === "/#experience" && /Source: Experience/.test(ans.label), `the "Experience" chip gets the approved FAQ answer with its source (${ans.label})`);
    await page.keyboard.press("Escape");
    R.ok(!(await win.isVisible().catch(() => false)) && (await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))) === "Ask AI about my work", "Escape hides the chat and puts the focus back on the chat button");
    await launch.click();
    R.ok((await page.locator(".chat-q").count()) === 1, "hiding the chat keeps the conversation");
    await page.getByRole("button", { name: "New chat" }).click();
    R.ok((await page.locator(".chat-q").count()) === 0, "\"New chat\" clears the conversation");
    R.ok((await page.evaluate(() => window.__csp.length)) === 0 && problems.length === 0, `the chat works without CSP violations or console errors ${problems.join(" | ")}`);
    await ctx.close();
  }
  // The chat is on every page, and the conversation goes along to the next page of the site (same browser tab only)
  {
    const { ctx, page } = await open(b, base, { noWebGL: true });
    await page.locator(".chat-launch").click();
    await page.getByRole("button", { name: "Experience", exact: true }).click();
    await page.waitForSelector(".chat-src", { timeout: 8000 });
    for (const path of ["/work/devforge", "/no-such-page"]) {
      await page.goto(base + path);
      await page.waitForSelector(".chat-launch");
      await page.locator(".chat-launch").click();
      R.ok((await page.locator(".chat-q").count()) === 1, `${path}: the chat button is there and the conversation from the home page continues`);
      await page.keyboard.press("Escape");
    }
    const other = await ctx.newPage();
    await other.goto(base + "/");
    await other.locator(".chat-launch").click();
    R.ok((await other.locator(".chat-q").count()) === 0, "a new browser tab starts with an empty chat (the conversation stays in its own tab)");
    await ctx.close();
  }
  const hintFits = (page) => page.evaluate(() => {
    const i = document.querySelector("#chat-input"), cs = getComputedStyle(i), ps = getComputedStyle(i, "::placeholder");
    const c = document.createElement("canvas").getContext("2d");
    c.font = `${ps.fontWeight} ${ps.fontSize} ${ps.fontFamily}`;
    return { room: Math.round(i.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)), need: Math.round(c.measureText(i.placeholder).width) };
  });
  for (const [w, h] of [[1280, 900], [390, 844], [320, 568]]) {
    const { ctx, page } = await open(b, base, { width: w, height: h, noWebGL: true });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(400);
    const covered = await page.evaluate(() => {
      const L = document.querySelector(".chat-launch").getBoundingClientRect();
      return [...document.querySelectorAll("footer a, footer button")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && L.left < r.right && r.left < L.right && L.top < r.bottom && r.top < L.bottom; }).map((e) => e.textContent.trim());
    });
    R.ok(covered.length === 0, `${w}px: at the bottom of the page the chat button covers no footer link ${covered.join(", ")}`);
    if (w < 640) {
      await page.locator(".chat-launch").click();
      const full = await page.evaluate(() => { const r = document.querySelector(".chat-win").getBoundingClientRect(); return r.left === 0 && r.top === 0 && Math.round(r.width) === innerWidth && Math.round(r.height) === innerHeight; });
      R.ok(full, `${w}px: on phones the chat window covers the whole screen`);
      const hint = await hintFits(page);
      R.ok(hint.need <= hint.room, `${w}px: the hint text in the question box is not cut (${hint.need} of ${hint.room}px)`);
      await page.goBack();
      await page.waitForTimeout(300);
      R.ok((await page.locator(".chat-win").count()) === 0 && new URL(page.url()).pathname === "/", `${w}px: the phone's Back button hides the chat and stays on the page`);
      await page.locator(".chat-launch").click();
      await page.getByRole("button", { name: "Experience", exact: true }).click();
      await page.waitForSelector(".chat-src", { timeout: 8000 });
      await page.locator(".chat-src").first().click();
      // The site scrolls smoothly, so from the bottom of the page this can take a moment.
      await page.waitForFunction(() => Math.abs(document.getElementById("experience").getBoundingClientRect().top) < 120, null, { timeout: 5000 }).catch(() => {});
      const went = await page.evaluate(() => ({ hash: location.hash, top: Math.round(document.getElementById("experience").getBoundingClientRect().top), open: !!document.querySelector(".chat-win") }));
      R.ok(went.hash === "#experience" && Math.abs(went.top) < 120 && !went.open, `${w}px: a Source button closes the chat and goes to that part of the page (${JSON.stringify(went)})`);
      for (const from of ["/work", "/work/devforge"]) {
        await page.goto(base + from, { waitUntil: "load" });
        await page.locator(".chat-launch").click();
        await page.locator(".chat-src").first().click();
        await page.waitForFunction(() => Math.abs(document.getElementById("experience")?.getBoundingClientRect().top ?? 9999) < 120, null, { timeout: 8000 }).catch(() => {});
        const there = await page.evaluate(() => ({ at: location.pathname + location.hash, top: Math.round(document.getElementById("experience")?.getBoundingClientRect().top ?? 9999) }));
        await page.goBack(); await page.waitForTimeout(400);
        R.ok(there.at === "/#experience" && Math.abs(there.top) < 120 && new URL(page.url()).pathname === from, `${w}px: on ${from} a Source button opens the page it names, and Back returns (${JSON.stringify(there)})`);
      }
    }
    await ctx.close();
  }
  {
    // A folded phone is only 280px wide.
    const { ctx, page } = await open(b, base, { width: 280, height: 653, noWebGL: true });
    await page.locator(".chat-launch").click();
    const hint = await hintFits(page);
    R.ok(hint.need <= hint.room, `280px: the hint text in the question box is not cut (${hint.need} of ${hint.room}px)`);
    await ctx.close();
  }

  // CiteCraft through the Node proxy
  if (!withCiteCraft) R.skip("CiteCraft proxy tests (no Python environment found: create citecraft/.venv, see README)");
  else {
    const h = await fetch(base + "/api/citecraft/health");
    R.ok(h.ok && (await h.json()).status === "ok", "CiteCraft API answers through the Node proxy (/api/citecraft/health)");
    const render = await fetch(base + "/api/citecraft/render", { method: "POST", headers: { "content-type": "application/json", origin: base }, body: JSON.stringify({ style: "apa", references: [{ id: "r1", source_type: "book", title: "User entered title", authors: [{ family: "Writer", given: "Alex" }], year: 2024, publisher: "Local Press" }] }) });
    const body = await render.json();
    R.ok(render.ok && body.citations?.[0] === "(Writer, 2024)" && /User entered title/.test(body.bibliography?.[0]), "CiteCraft renders an APA citation and bibliography through the proxy");
    const foreign = await fetch(base + "/api/citecraft/render", { method: "POST", headers: { "content-type": "application/json", origin: "https://evil.example" }, body: "{}" });
    R.ok(foreign.status === 403, "CiteCraft POST requests from other origins are refused");
    const { ctx, page, problems } = await open(b, base);
    await page.goto(base + "/citecraft"); await page.waitForSelector(".citecraft-output");
    R.ok(await page.locator(".citecraft-panel").isVisible(), "the CiteCraft page shows the tool and its example");
    R.ok((await page.evaluate(() => window.__csp.length)) === 0 && problems.length === 0, `the CiteCraft page loads without CSP violations or console errors ${problems[0] || ""}`);
    await page.evaluate(axeSrc);
    const ax = await page.evaluate(async () => (await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] })).violations.map((v) => v.id));
    R.ok(ax.length === 0, `axe: the CiteCraft page has no violations ${ax.join(", ")}`);
    await ctx.close();
  }
} finally {
  await b.close();
  srv.stop();
}
const failed = R.done();
process.exit(failed ? 1 : 0);
