// Board epic level: epics as cards with a child rollup and due date, children kept off that
// level, drags still writing status, and the due date and notes editable in the detail panel. Uses only intercepted demo fixtures; no project data is
// read or written.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.SCOTTY_TEST_URL;
assert.ok(base, "Set SCOTTY_TEST_URL to an isolated demo server");

const bead = (id, status, issue_type, extra = {}) => ({
  id,
  title: `Level ${id}`,
  status,
  issue_type,
  priority: 2,
  labels: [],
  dependencies: [],
  created_at: "2026-09-01T00:00:00Z",
  updated_at: "2026-09-02T00:00:00Z",
  ...extra,
});
const childOf = (parent) => ({ dependencies: [{ type: "parent-child", depends_on_id: parent }] });

const beads = [
  bead("epic-a", "open", "epic", { due_at: "2026-03-14T00:00:00Z", notes: "**2026-03-01** kickoff" }),
  bead("epic-b", "in_progress", "epic"),
  bead("kid-done", "closed", "task", childOf("epic-a")),
  bead("kid-open", "open", "bug", childOf("epic-a")),
  bead("loose", "open", "task"),
];
const writes = [];
const patches = [];

const browser = await chromium.launch();
let page;
try {
  const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  page = await context.newPage();
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.route("**/api/p/demo/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith("/beads/stream")) return route.abort();
    if (path.endsWith("/order")) return route.fulfill({ json: { orders: {} } });
    if (path.endsWith("/beads")) {
      return route.fulfill({
        json: { beads, meta: { kind: "demo", humanActor: "reviewer", humanAllowlist: ["reviewer"], pollIntervalMs: 300000 } },
      });
    }
    if (path.endsWith("/status")) {
      const id = path.split("/").at(-2);
      const body = request.postDataJSON();
      const target = beads.find((candidate) => candidate.id === id);
      if (target) target.status = body.status;
      writes.push({ id, body });
      return route.fulfill({ json: target ?? {} });
    }
    const target = beads.find((candidate) => path.endsWith(`/beads/${candidate.id}`));
    if (request.method() === "PATCH") {
      const body = request.postDataJSON();
      patches.push({ id: target?.id, body });
      if (target && body.due !== undefined) target.due_at = body.due ? `${body.due}T00:00:00Z` : null;
      if (target) Object.assign(target, body.notes !== undefined ? { notes: body.notes } : {}, body.title ? { title: body.title } : {});
    }
    return route.fulfill({ json: target ?? {} });
  });

  const card = (id) => page.locator(`[data-keyboard-bead-id="${id}"]`);
  const center = async (locator) => {
    const box = await locator.boundingBox();
    assert.ok(box, "drag targets must be visible");
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };

  await page.goto(`${base}/p/demo?view=board&level=epics`);
  await page.getByRole("heading", { name: "Board", exact: true }).waitFor();
  const unlock = await context.request.put(`${base}/api/viewer-mode`, { data: { readOnly: false } });
  assert.equal(unlock.status(), 200, "isolated demo can be unlocked for mutation assertions");
  await page.reload();
  await card("epic-a").waitFor();

  assert.equal(await card("epic-b").count(), 1, "every epic is a card at the epic level");
  for (const id of ["kid-done", "kid-open", "loose"]) {
    assert.equal(await card(id).count(), 0, `${id} stays off the epic level`);
  }
  const epicText = await card("epic-a").innerText();
  assert.match(epicText, /1\/2/, "the epic card rolls up its children: one of two closed");
  assert.match(epicText, /Mar 14/, "the epic card shows its due date as the stored calendar day");

  // Moving an epic to another column changes its status.
  const from = await center(card("epic-a"));
  const to = await center(card("epic-b"));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 8, from.y + 8, { steps: 2 });
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.waitForTimeout(150);
  const statusWrite = page.waitForResponse((response) => response.url().endsWith("/beads/epic-a/status"));
  await page.mouse.up();
  await statusWrite;
  assert.deepEqual(writes, [{ id: "epic-a", body: writes[0].body }]);
  assert.equal(writes[0].body.status, "in_progress", "dropping an epic on In Progress sets in_progress");

  // The detail panel shows the due day and writes a new one as YYYY-MM-DD.
  await page.goto(`${base}/p/demo?view=board&level=epics&bead=epic-a`);
  const due = page.getByLabel("Due date");
  assert.equal(await due.inputValue(), "2026-03-14", "the detail panel shows the stored due day");
  await due.fill("2026-04-01");
  await page.waitForResponse((response) => response.url().endsWith("/beads/epic-a") && response.request().method() === "PATCH");
  assert.deepEqual(patches.at(-1), { id: "epic-a", body: { due: "2026-04-01" } }, "editing the due date sends only that day");

  // Clicking rendered notes edits them with the cursor where the click landed, and
  // typing saves after a pause, sending only that field: notes others appended to
  // meanwhile are never overwritten by an edit to another field.
  const panel = page.getByRole("dialog");
  const patchCount = () => patches.filter((p) => p.id === "epic-a").length;
  const patched = () =>
    page.waitForResponse((response) => response.url().endsWith("/beads/epic-a") && response.request().method() === "PATCH");
  // Click between "kick" and "off"; the rendered text lacks the ** around the date.
  const point = await panel.getByText("kickoff").evaluate((el) => {
    const text = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.includes("kickoff"));
    const at = text.textContent.indexOf("kickoff") + 4;
    const range = document.createRange();
    range.setStart(text, at - 1);
    range.setEnd(text, at + 1);
    const r = range.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.mouse.click(point.x, point.y);
  const notes = page.getByLabel("Notes");
  assert.equal(await notes.inputValue(), "**2026-03-01** kickoff", "clicking the notes opens them for editing");
  assert.equal(await notes.evaluate((el) => el === document.activeElement && el.selectionStart), "**2026-03-01** kick".length,
    "the cursor lands where the notes were clicked");
  const before = patchCount();
  let saved = patched();
  await page.keyboard.type("-");
  await page.keyboard.type("ed");
  await saved;
  assert.deepEqual(patches.at(-1).body, { notes: "**2026-03-01** kick-edoff" }, "typing saves only the notes, at the cursor");
  await page.waitForTimeout(1200);
  assert.equal(patchCount() - before, 1, "a burst of typing saves once");

  // The title is always a text box; Enter saves it right away.
  await page.getByLabel("Title").fill("Renamed epic");
  saved = patched();
  await page.getByLabel("Title").press("Enter");
  await saved;
  assert.deepEqual(patches.at(-1).body, { title: "Renamed epic" }, "saving the title sends only the title");

  // Closing the panel mid-pause still saves what was typed.
  await panel.getByText("kick-edoff").click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  saved = patched();
  await page.keyboard.press("Escape");
  await saved;
  assert.deepEqual(patches.at(-1).body, { notes: "**2026-03-01** kick-edoff!" }, "closing saves pending typing");

  // The work-item level is the board as before: no epics, every other item.
  await page.getByRole("button", { name: "Work items", exact: true }).click();
  await card("loose").waitFor();
  assert.equal(await card("kid-open").count(), 1, "children show at the work-item level");
  assert.equal(await card("epic-a").count(), 0, "epics stay off the work-item level");
  assert.match(page.url(), /level=items/, "the level is kept in the URL");

  assert.deepEqual(errors, [], "no page errors");
  console.log("PASS: epic level shows epics with rollup and due date, keeps children off, drags write status, and the detail panel edits the due date and notes");
} finally {
  await browser.close();
}
