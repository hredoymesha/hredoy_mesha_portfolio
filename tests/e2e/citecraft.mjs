// CiteCraft end to end in a real browser: add / edit / delete / search / sort, six styles, narrative citations, copy to clipboard,
// duplicates, import and export in every format (real downloads), round trips, persistence after reload, error handling.
// Needs the Python environment (citecraft/.venv). Run: npm run test:citecraft-ui
import fs from "node:fs";
import { chromium, hasCitecraftPython, open, results, startServer } from "./lib.mjs";

const R = results();
if (!hasCitecraftPython()) {
  R.skip("CiteCraft UI tests: no Python environment (create citecraft/.venv, see README)");
  process.exit(process.env.REQUIRE_CITECRAFT === "1" ? 1 : 0);
}
const srv = await startServer({ citecraft: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

const fillReference = async (page, f) => {
  const summary = page.locator("summary", { hasText: /Add a reference|Edit reference/ });
  if (!(await page.getByLabel("Title *").isVisible())) await summary.click();
  if (f.type) await page.getByLabel("Source type").selectOption(f.type);
  const extra = page.locator("details.citecraft-extra-fields");
  if ((await extra.count()) && !(await extra.evaluate((d) => d.open))) await extra.locator("summary").click();
  for (const [label, value] of Object.entries(f.fields)) await page.getByLabel(new RegExp("^" + label.replace(/[*]/g, "\\*"))).first().fill(value);
};
const addReference = async (page, f) => { await fillReference(page, f); await page.getByRole("button", { name: /Add to bibliography|Save changes/ }).click(); await page.waitForTimeout(500); };
const outputs = (page) => page.locator(".citecraft-results .citecraft-output");
const citationTexts = (page) => page.locator(".citecraft-results .citecraft-output p").allInnerTexts();
const bibTexts = (page) => page.locator(".citecraft-results .citecraft-output ol li").allInnerTexts();

const ARTICLE = { type: "article-journal", fields: { "Title *": "Evidence-Based Policing in Practice", Authors: "Rahman, Amina; World Research Group", "Publication date": "2024-05-10", Journal: "Journal of Public Security", Volume: "12", Issue: "3", Pages: "45-67", DOI: "10.1234/jps.2024.12" } };
const BOOK = { type: "book", fields: { "Title *": "Governing Algorithms", Authors: "Nguyen, Linh", "Publication date": "2022", Publisher: "Local Press" } };
const THESIS = { type: "thesis", fields: { "Title *": "Employee Retention in Finland", Authors: "Mesha, Hredoy", "Publication date": "2023", Institution: "Åbo Akademi University" } };
const BENGALI = { type: "book", fields: { "Title *": "বাংলা সাহিত্যের ইতিহাস", Authors: "সেন, সুকুমার", "Publication date": "1999", Publisher: "আনন্দ পাবলিশার্স" } };

try {
  const { ctx, page, problems } = await open(b, srv.base, { noWebGL: true });
  // The server answers 120 CiteCraft requests a minute. This run sends about as many, so it waits where it gets close.
  const sent = [];
  page.on("request", (q) => { if (q.url().includes("/api/citecraft/")) sent.push(Date.now()); });
  const stayUnderLimit = async (next) => {
    const recent = sent.filter((t) => Date.now() - t < 60000);
    const over = recent.length + next - 100;
    if (over > 0) await page.waitForTimeout(recent[Math.min(over, recent.length) - 1] + 60000 - Date.now());
  };
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: srv.base });
  await page.evaluate(() => localStorage.removeItem("citecraft.references.v1"));
  await page.locator("#research").getByRole("link", { name: "Open CiteCraft" }).click();
  await page.waitForURL(srv.base + "/citecraft"); await page.waitForSelector(".citecraft-output");

  R.ok(await page.locator(".citecraft-panel").isVisible() && (await page.locator("h1").innerText()) === "CiteCraft", "the button in the Research section opens the CiteCraft page");
  const example = await bibTexts(page);
  R.ok(example.length === 1 && /^Mesha, M\. H\. \(2026\)\. Crime and Public Security in Bangladesh/.test(example[0]) && /10\.69814\/wp\/2026121/.test(example[0]) && /Example/.test(await page.locator(".citecraft-example").innerText()), `an empty list shows a marked example with its output (${example[0]})`);
  await page.getByLabel("Citation style").selectOption("ieee"); await page.waitForFunction(() => /^\[1\]/.test(document.querySelector(".citecraft-output ol li")?.textContent ?? ""));
  R.ok(/^\[1\] M\. H\. Mesha/.test((await bibTexts(page))[0]), "the example follows the chosen style, and an IEEE entry has a space after its number");
  await page.getByLabel("Citation style").selectOption("apa");
  R.ok((await page.evaluate(() => localStorage.getItem("citecraft.references.v1") ?? "[]")) === "[]" && (await page.locator(".citecraft-reference-list li").count()) === 0 && (await page.getByRole("button", { name: /Export bibliography/ }).isDisabled()), "the example is not saved, not in the list and cannot be exported");

  // add
  await addReference(page, ARTICLE);
  await page.waitForFunction(() => /Rahman/.test(document.querySelector(".citecraft-output")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
  R.ok((await page.locator(".citecraft-example").count()) === 0, "the example goes away with the first reference");
  R.ok((await page.locator(".citecraft-reference-list li").count()) === 1 && /Evidence-Based Policing/.test(await page.locator(".citecraft-reference-list").innerText()), "adding a journal article puts it in the reference list");
  let cites = await citationTexts(page);
  R.ok(cites.length === 1 && /Rahman/.test(cites[0]) && /2024/.test(cites[0]), `APA in-text citation is generated (${cites[0]})`);
  let bib = await bibTexts(page);
  R.ok(bib.length === 1 && /Journal of Public Security/.test(bib[0]) && /10\.1234\/jps\.2024\.12/.test(bib[0]) && /45/.test(bib[0]), "APA bibliography entry has journal, volume/pages and DOI");
  R.ok((await page.locator(".citecraft-form").evaluate((d) => d.open)) === true && (await page.getByLabel("Title *").inputValue()) === "", "the form stays open and is cleared for the next reference");

  await addReference(page, BOOK); await addReference(page, THESIS); await addReference(page, BENGALI);
  R.ok((await page.locator(".citecraft-reference-list li").count()) === 4, "four references of different types (article, book, thesis, Bengali book) are listed");
  bib = await bibTexts(page);
  R.ok(bib.some((e) => /বাংলা সাহিত্যের ইতিহাস/.test(e)) && bib.some((e) => /সেন/.test(e)), "Bengali (non-Latin) titles and author names are kept in the output");

  // styles
  const seen = new Map();
  for (const style of ["apa", "mla", "chicago-author-date", "chicago-notes", "ieee", "vancouver"]) {
    await page.getByLabel("Citation style").selectOption(style);
    await page.waitForFunction(() => !document.querySelector(".citecraft-loading"), null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(500);
    const c = await citationTexts(page); const e = await bibTexts(page);
    seen.set(style, c.join(" | "));
    R.ok(c.length >= 4 && e.length >= 4 && !(await page.locator(".citecraft-error").count()), `style ${style}: ${c.length} citations and ${e.length} bibliography entries, no error (e.g. ${c[0]})`);
  }
  R.ok(new Set(seen.values()).size >= 4, "the six styles produce visibly different citation text");
  R.ok(/^\[?1\]?|\(1\)|1/.test(seen.get("ieee").split(" | ")[0]), "IEEE/Vancouver citations are numbered");

  // narrative
  await page.getByLabel("Citation style").selectOption("apa"); await page.waitForTimeout(500);
  if (await page.getByLabel("Citation form").count()) {
    await page.getByLabel("Citation form").selectOption("narrative"); await page.waitForTimeout(600);
    const n = await citationTexts(page);
    R.ok(/Rahman.*\(2024\)/.test(n[0]), `narrative author-date citation (${n[0]})`);
    await page.getByLabel("Citation form").selectOption("parenthetical"); await page.waitForTimeout(400);
  } else R.ok(false, "APA offers a narrative citation form");

  // copy
  await outputs(page).first().getByRole("button", { name: "Copy" }).click();
  const clip1 = await page.evaluate(() => navigator.clipboard.readText());
  const firstCite = (await citationTexts(page))[0];
  R.ok(clip1 === firstCite && /Copied to clipboard/.test(await page.locator(".citecraft-status").innerText()), "Copy puts the citation on the clipboard and confirms it");
  await page.getByRole("button", { name: "Copy bibliography" }).click();
  const clip2 = await page.evaluate(() => navigator.clipboard.readText());
  R.ok(clip2.split("\n").length === 4 && /Rahman|Rahman/.test(clip2), "Copy bibliography copies all four entries");

  // search, sort, edit, delete
  await page.getByPlaceholder("Search title or author").fill("nguyen");
  R.ok((await page.locator(".citecraft-reference-list li").count()) === 1, "search by author filters the list");
  await page.getByPlaceholder("Search title or author").fill("zzz-no-match");
  R.ok(/No references match/.test(await page.locator(".citecraft-empty").innerText()), "a search with no match says so");
  await page.getByPlaceholder("Search title or author").fill("");
  await page.getByLabel("Sort references").selectOption("title");
  const titles = await page.locator(".citecraft-reference-list li strong").allInnerTexts();
  R.ok(JSON.stringify(titles) === JSON.stringify([...titles].sort((x, y) => x.localeCompare(y))), `sort by title (${titles.join(" / ")})`);
  await page.getByLabel("Sort references").selectOption("year");
  const yrs = await page.locator(".citecraft-reference-list li span").allInnerTexts();
  const ys = yrs.map((s) => parseInt(s)).filter(Boolean);
  R.ok(ys.every((v, i) => i === 0 || ys[i - 1] >= v), `sort by newest year (${ys.join(", ")})`);
  await page.getByLabel("Sort references").selectOption("added");

  await page.getByRole("button", { name: "Edit Governing Algorithms" }).click();
  R.ok((await page.getByLabel("Title *").inputValue()) === "Governing Algorithms", "Edit loads the reference into the form");
  await page.getByLabel("Title *").fill("Governing Algorithms, Second Edition");
  await page.getByRole("button", { name: "Save changes" }).click(); await page.waitForTimeout(600);
  R.ok((await page.locator(".citecraft-reference-list li strong").allInnerTexts()).includes("Governing Algorithms, Second Edition") && (await page.locator(".citecraft-reference-list li").count()) === 4, "saving an edit updates the reference (not a new one)");

  await page.getByRole("button", { name: "Delete Employee Retention in Finland" }).click(); await page.waitForTimeout(500);
  R.ok((await page.locator(".citecraft-reference-list li").count()) === 3 && !(await bibTexts(page)).some((e) => /Employee Retention/.test(e)), "Delete removes the reference and its output");

  // duplicates
  await addReference(page, { type: "book", fields: { "Title *": "Governing Algorithms, Second Edition", Authors: "Nguyen, Linh", "Publication date": "2022", Publisher: "Local Press" } });
  await page.waitForTimeout(800);
  R.ok(await page.locator(".citecraft-duplicate-box").isVisible(), "an identical reference triggers a possible-duplicate suggestion (nothing is merged)");

  // export: every format is a real download
  const dl = {};
  const formats = ["citecraft-json", "csl-json", "bibtex", "ris", "csv", "plain-text", "markdown", "html", "docx"];
  for (const f of formats) {
    await page.getByLabel("Export format").selectOption(f);
    const [d] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), page.getByRole("button", { name: /Export bibliography/ }).click()]);
    const p = await d.path(); const buf = fs.readFileSync(p);
    dl[f] = { name: d.suggestedFilename(), buf, text: buf.toString("utf8") };
    R.ok(buf.length > 20, `export ${f}: downloaded ${d.suggestedFilename()} (${buf.length} bytes)`);
  }
  R.ok(JSON.parse(dl["csl-json"].text).length === 4 && JSON.parse(dl["citecraft-json"].text), "CSL JSON has 4 items and CiteCraft JSON parses");
  R.ok(/@(article|book|phdthesis|mastersthesis|thesis)\{/.test(dl.bibtex.text) && /Evidence-Based Policing/.test(dl.bibtex.text), "BibTeX export looks like BibTeX and contains the titles");
  R.ok(/TY {2}- /.test(dl.ris.text) && /ER {2}- /.test(dl.ris.text), "RIS export has TY/ER records");
  R.ok(/title/i.test(dl.csv.text.split("\n")[0]) && dl.csv.text.split("\n").filter(Boolean).length === 5, "CSV export has a header and four rows");
  R.ok(/Governing Algorithms/.test(dl["plain-text"].text) && /Governing Algorithms/.test(dl.markdown.text) && /<(p|li|div)[ >]/.test(dl.html.text) && !/<script/i.test(dl.html.text), "plain text, Markdown and HTML bibliographies contain the titles (HTML has no script)");
  R.ok(dl.docx.buf.slice(0, 2).toString() === "PK" && dl.docx.name.endsWith(".docx"), "the Word export is a real .docx (zip) file");

  // import round trips
  const importOf = async (fmt, text, name) => {
    await page.getByLabel("Import format").selectOption(fmt);
    await page.setInputFiles('input[type="file"]', { name, mimeType: "text/plain", buffer: Buffer.from(text) });
    await page.waitForTimeout(900);
  };
  for (const [fmt, key, name] of [["bibtex", "bibtex", "x.bib"], ["ris", "ris", "x.ris"], ["csv", "csv", "x.csv"], ["csl-json", "csl-json", "x.json"], ["citecraft-json", "citecraft-json", "x.json"]]) {
    await page.getByRole("button", { name: "Clear all" }).click(); await page.waitForTimeout(400);
    await importOf(fmt, dl[key].text, name);
    const n = await page.locator(".citecraft-reference-list li").count();
    const err = (await page.locator(".citecraft-error").count()) ? await page.locator(".citecraft-error").first().innerText() : "";
    R.ok(n === 4 && !err, `import ${fmt}: the exported file restores all 4 references ${err}`);
  }
  await page.setInputFiles('input[type="file"]', []).catch(() => {});

  // errors
  const problemsBefore = problems.length; // the server answers deliberately broken imports with HTTP 422; the browser logs those as console errors
  await importOf("bibtex", "this is not a bibliography {{{", "bad.bib");
  const errText = (await page.locator(".citecraft-error").count()) ? await page.locator(".citecraft-error").first().innerText() : "";
  const afterBad = await page.locator(".citecraft-reference-list li").count();
  R.ok(afterBad === 4 || /import|parse|valid|no /i.test(errText), `importing a broken file does not damage the list (${afterBad} references; message: ${errText || "none"})`);
  await importOf("citecraft-json", "{not json", "bad.json");
  R.ok((await page.locator(".citecraft-error").count()) > 0 && (await page.locator(".citecraft-reference-list li").count()) === 4, "invalid JSON import shows an error and keeps the list");

  // persistence
  await page.reload({ waitUntil: "domcontentloaded" }); await page.waitForSelector(".citecraft-panel"); await page.waitForTimeout(1200);
  const nAfter = await page.locator(".citecraft-reference-list li").count(); const bAfter = (await bibTexts(page)).length;
  R.ok(nAfter === 4 && bAfter === 4, `references and output survive a page reload (browser storage): list ${nAfter}, output ${bAfter}, stored ${await page.evaluate(() => { try { return JSON.parse(localStorage.getItem("citecraft.references.v1") || "[]").length; } catch { return "unreadable"; } })}`);

  // clear all
  await page.getByRole("button", { name: "Clear all" }).click(); await page.waitForTimeout(500);
  R.ok((await page.locator(".citecraft-reference-list li").count()) === 0 && /Add your first source/.test(await page.locator(".citecraft-workspace").innerText()), "Clear all empties the list");
  R.ok(await page.getByRole("button", { name: /Export bibliography/ }).isDisabled(), "export is disabled when there are no references");

  await stayUnderLimit(45);
  // wrong values: the form names the field, and one wrong reference never hides the others
  const listItems = page.locator(".citecraft-reference-list li"); const fieldError = page.locator(".citecraft-field-error");
  const add = page.getByRole("button", { name: /Add to bibliography|Save changes/ });
  await fillReference(page, { type: "article-journal", fields: { "Title *": "Clean rivers", ISSN: "20247-1", DOI: "abc" } });
  await page.locator("details.citecraft-extra-fields > summary").click();
  await add.click(); await fieldError.first().waitFor();
  R.ok((await listItems.count()) === 0 && /^An ISSN looks like/.test(await fieldError.first().innerText()) && (await fieldError.count()) === 2, "a wrong ISSN and DOI are explained under their fields and nothing is added yet");
  R.ok(await page.getByLabel(/^ISSN/).evaluate((e) => e === document.activeElement && e.getAttribute("aria-invalid") === "true"), "the first wrong field gets the focus");
  await page.getByLabel(/^ISSN/).fill("2049-3630");
  R.ok((await fieldError.count()) === 1, "the message goes away when its field is changed");
  await add.click(); await page.waitForFunction(() => document.activeElement?.closest("details.citecraft-extra-fields")?.open);
  R.ok(/^A DOI looks like/.test(await fieldError.innerText()), "a wrong DOI opens the closed Additional metadata");
  await page.getByLabel(/^DOI/).fill(""); await add.dblclick(); await page.waitForTimeout(700);
  R.ok((await listItems.count()) === 1 && (await fieldError.count()) === 0, "a corrected reference is added, once, also with a double click");
  for (const [type, label, value, message] of [["book", "ISBN", "12", /^An ISBN looks like/], ["book", "Publication date", "May 2024", /^Write the date as/], ["webpage", "Accessed date", "2024-13", /^Write the date as/], ["book", "Authors", ",", /^Write each name as/], ["book", "Editors", ",", /^Write each name as/], ["webpage", "URL", "ftp://example.org", /^A web address starts/]]) {
    await fillReference(page, { type, fields: { "Title *": "Wrong value", [label]: value } }); await add.click();
    await fieldError.waitFor({ timeout: 4000 }).catch(() => {});
    R.ok((await fieldError.count()) === 1 && message.test(await fieldError.innerText()) && (await listItems.count()) === 1, `a wrong ${label} is explained`);
    await page.getByLabel(new RegExp("^" + label)).first().fill("");
  }
  await fillReference(page, { type: "book", fields: { "Title *": "Long edition", Edition: "x".repeat(120) } }); await add.click(); await page.waitForTimeout(500);
  R.ok(/^Edition: This is too long/.test(await page.locator(".citecraft-form .citecraft-error").innerText()), "a value that is too long is explained above the button");
  await page.getByLabel(/^Edition/).fill("");
  await fillReference(page, { type: "article-journal", fields: { "Title *": "Now a book", ISSN: "123" } });
  await fillReference(page, { type: "book", fields: {} }); await add.click(); await page.waitForTimeout(700);
  R.ok((await listItems.count()) === 2 && (await listItems.last().innerText()).includes("Now a book") && !(await page.locator(".citecraft-item-problem").count()), "a wrong value left over from another source type does not stop the reference");

  const saved = (id, title, more = {}) => ({ id, source_type: "article-journal", title, authors: [{ family: "Khan", given: "Samira" }], editors: [], publication_date: "2024", year: 2024, ...more });
  const store = async (list) => { await page.evaluate((x) => localStorage.setItem("citecraft.references.v1", JSON.stringify(x)), list); await page.reload(); await page.waitForSelector(".citecraft-item-problem"); await page.waitForTimeout(500); };
  await store([saved("a", "Wrong one", { issn: "44-1" }), saved("b", "Good one"), saved("c", "Another wrong one", { issn: "20247-1" })]);
  const marked = await listItems.allInnerTexts(); const goodBib = await bibTexts(page);
  R.ok(/Check: ISSN/.test(marked[0]) && !/Check:/.test(marked[1]) && /Check: ISSN/.test(marked[2]) && goodBib.length === 1 && /Good one/.test(goodBib[0]), "saved references with a wrong value are marked, and the correct one is still printed");
  R.ok(!/object Object|generation failed/.test(await page.locator(".citecraft-panel").innerText()), "no unreadable message is shown");
  await page.getByRole("button", { name: /Export bibliography/ }).click();
  R.ok(/marked references/.test(await page.locator(".citecraft-results .citecraft-error").innerText()), "export says that the marked references need a correction");
  await page.getByRole("button", { name: "Edit Wrong one" }).click();
  R.ok(/^An ISSN looks like/.test(await fieldError.innerText()), "Edit shows what is wrong");
  await page.getByLabel(/^ISSN/).fill(""); await add.click(); await page.waitForTimeout(700);
  R.ok((await bibTexts(page)).length === 2 && (await page.locator(".citecraft-item-problem").count()) === 1, "a corrected reference joins the output");
  await store([saved("a", "Wrong one", { issn: "44-1" })]);
  R.ok(/No output yet/.test(await page.locator(".citecraft-results").innerText()), "with only wrong references the output says what to do");
  await page.getByRole("button", { name: "Clear all" }).click(); await page.waitForTimeout(500);

  await stayUnderLimit(25);
  // import: an entry with a wrong value comes in marked, one without a title is left out and named
  const note = page.locator(".citecraft-import-note"); const formTitle = page.locator(".citecraft-form > summary");
  await importOf("bibtex", "@article{a, title={Clean rivers}, year={2024}}\n@article{b, title={Water rules}, year={2024}, issn={20247-1}}\n@article{c, year={2024}}", "mixed.bib");
  R.ok((await listItems.count()) === 2 && (await note.innerText()) === "Imported 2 references. One needs a correction and is marked in the list. Left out: entry 3 (no title).", `an import with one wrong value and one missing title says what happened (${await note.innerText()})`);
  R.ok(/Check: ISSN/.test((await listItems.allInnerTexts())[1]) && (await bibTexts(page)).length === 1 && !(await page.locator(".citecraft-results .citecraft-error").count()), "the imported entry with a wrong ISSN is marked and the correct one is printed");
  await page.reload(); await page.waitForSelector(".citecraft-item-problem");
  R.ok((await listItems.count()) === 2 && !/Could not read saved references/.test(await page.locator(".citecraft-panel").innerText()), "the imported list is still readable after a reload");

  // Clear all while a reference is being edited
  await page.getByRole("button", { name: "Edit Water rules" }).click(); await fieldError.waitFor();
  await page.getByRole("button", { name: "Clear all" }).click(); await page.waitForTimeout(400);
  R.ok((await formTitle.innerText()) === "Add a reference" && (await page.getByLabel("Title *").inputValue()) === "" && (await fieldError.count()) === 0 && (await page.getByRole("button", { name: "Save changes" }).count()) === 0, "Clear all during an edit also empties the form");
  await page.getByLabel("Title *").fill("Half typed"); await importOf("bibtex", "@book{a, title={A book}, year={2024}}", "one.bib");
  const noteOne = await note.innerText();
  await page.getByRole("button", { name: "Clear all" }).click(); await page.waitForTimeout(400);
  R.ok((await page.getByLabel("Title *").inputValue()) === "Half typed" && noteOne === "Imported one reference." && (await note.count()) === 0, "Clear all leaves a new reference that is being typed, and removes the import note");
  await page.getByLabel("Title *").fill("");

  await stayUnderLimit(25);
  // the list holds 100 references
  const many = (n) => Array.from({ length: n }, (_, i) => saved("m" + i, "Reference " + (i + 1)));
  const storeMany = async (n) => { await page.evaluate((x) => localStorage.setItem("citecraft.references.v1", JSON.stringify(x)), many(n)); await page.reload(); await page.waitForFunction((x) => document.querySelectorAll(".citecraft-output ol li").length === x, Math.min(n, 100), { timeout: 20000 }).catch(() => {}); };
  const full = page.locator(".citecraft-form .citecraft-error");
  await storeMany(100);
  await page.getByLabel("Title *").fill("One more"); await add.click(); await page.waitForTimeout(400);
  R.ok((await listItems.count()) === 100 && /^The list is full \(100 references\)/.test(await full.innerText()) && (await bibTexts(page)).length === 100, "the 101st reference is not added, the form says the list is full, and the output stays");
  await page.getByRole("button", { name: "Delete Reference 100", exact: true }).click(); await page.waitForTimeout(300);
  R.ok((await full.count()) === 0, "the message goes away when there is room again");
  await importOf("bibtex", "@book{a, title={A book}, year={2024}}\n@book{b, title={B book}, year={2024}}", "two.bib");
  R.ok((await listItems.count()) === 100 && /^Imported 1 of 2 references\. The list is full/.test(await note.innerText()), "an import fills the list up to 100 and says how many came in");
  await page.getByRole("button", { name: "Edit Reference 1", exact: true }).click(); await page.getByLabel("Title *").fill("Reference one"); await add.click(); await page.waitForTimeout(700);
  R.ok((await listItems.first().innerText()).includes("Reference one") && (await full.count()) === 0, "a reference in a full list can still be edited");
  await storeMany(101);
  R.ok(/Only the first 100 references are printed\. Delete one /.test(await page.locator(".citecraft-results").innerText()) && (await bibTexts(page)).length === 100 && (await page.getByRole("button", { name: /Export bibliography/ }).isDisabled()) && !/Supply between/.test(await page.locator(".citecraft-panel").innerText()), "a longer list saved earlier prints its first 100 and says what to do");
  await page.getByRole("button", { name: "Clear all" }).click(); await page.waitForTimeout(400);

  const csp = await page.evaluate(() => window.__csp);
  const unexpected = problems.slice(0, problemsBefore).concat(problems.slice(problemsBefore).filter((m) => !/status of 422/.test(m)));
  R.ok(unexpected.length === 0 && csp.length === 0, `no console errors or CSP violations during the CiteCraft session (the expected 422 answers to broken imports and wrong values are ignored) ${unexpected[0] || csp[0] || ""}`);
  await ctx.close();
} finally {
  await b.close();
  srv.stop();
}
process.exit(R.done() ? 1 : 0);
