import { expect, test, type Page } from "@playwright/test";
import { addTab } from "./add-tab";

// add-sidebar-split-pairs: tabs shown side by side are one sidebar row of cells, kept until
// taken apart by a cell's menu, Unsplit, a drag to a gap or closing a tab.

type Point = { x: number; y: number };

async function start(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(page.locator(".app-pane .ao-tp")).toHaveCount(1);
  await page.locator(".term-pane").first().click();
}

const workspace = (page: Page) => page.evaluate(() => (window as any).__terminescu.host.workspace());
const coreRows = async (page: Page) => (await workspace(page)).windows[0].sideTabs.map((s: any) => s.id) as string[];
const sideIds = (page: Page) => page.locator(".ao-st").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.side!));
const cellRows = (page: Page) => page.locator(".split-cell").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.cellSide!));
const panes = (page: Page) => page.locator(".app-pane .ao-tp");

async function addRow(page: Page) {
  const before = (await coreRows(page)).length;
  await page.keyboard.press("Meta+Shift+KeyN");
  await expect.poll(async () => (await coreRows(page)).length).toBe(before + 1);
  return (await coreRows(page)).at(-1)!;
}

/** Drags an element to a point, through small steps so the drag starts. */
async function drag(page: Page, from: string, to: Point | (() => Promise<Point>), check?: () => Promise<void>) {
  const box = (await page.locator(from).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2, { steps: 3 });
  const at = typeof to === "function" ? await to() : to;
  await page.mouse.move(at.x, at.y, { steps: 8 });
  await check?.();
  await page.mouse.up();
}

const rightEdge = async (page: Page): Promise<Point> => {
  const b = (await page.locator(".app-pane").boundingBox())!;
  return { x: b.x + b.width * 0.97, y: b.y + b.height / 2 };
};
const gap = async (page: Page, i: number): Promise<Point> => {
  const b = (await page.locator(`.side-gap[data-gap="${i}"]`).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

/** Drops row `side` on the right edge of what the window shows. */
async function dockRight(page: Page, side: string) {
  const cell = page.locator(`.split-cell[data-cell-side="${side}"]`);
  const from = (await cell.count()) ? `.split-cell[data-cell-side="${side}"]` : `.ao-st[data-side="${side}"]`;
  await drag(page, from, () => rightEdge(page), () => expect(page.locator(".dock-preview")).toHaveAttribute("data-side", "right"));
}

/** Rows a, b and c, with b docked beside the shown a: the split [a b], b selected. */
async function threeRows(page: Page) {
  await start(page);
  const [a] = await coreRows(page);
  const b = await addRow(page);
  const c = await addRow(page);
  await page.locator(`.ao-st[data-side="${a}"]`).click();
  await dockRight(page, b);
  await expect(panes(page)).toHaveCount(2);
  await expect.poll(() => cellRows(page)).toEqual([a, b]);
  return { a: a!, b, c };
}

test("a cell's menu takes its row out of the split; the shell keeps running", async ({ page }) => {
  const { a, b, c } = await threeRows(page);
  const pane = (await workspace(page)).windows[0].sideTabs.find((s: any) => s.id === b).tabs[0].layout.id;
  await page.locator(`.split-cell[data-cell-side="${b}"]`).click({ button: "right" });
  await page.getByRole("button", { name: "Remove from Split" }).click();
  await expect(page.locator(".side-split")).toHaveCount(0);
  await expect.poll(() => sideIds(page)).toEqual([a, b, c]);
  expect(JSON.stringify(await workspace(page))).toContain(pane);
});

test("Unsplit from the chord ends the shown split; the selected tab fills the window", async ({ page }) => {
  const { a, b, c } = await threeRows(page);
  await page.locator(`.split-cell[data-cell-side="${a}"]`).click();
  await page.locator(".term-pane").first().click();
  await page.keyboard.press("Control+Alt+Meta+KeyU");
  await expect(page.locator(".side-split")).toHaveCount(0);
  await expect(panes(page)).toHaveCount(1);
  await expect.poll(() => sideIds(page)).toEqual([a, b, c]);
  await expect(page.locator(`.ao-st[data-side="${a}"]`)).toHaveAttribute("aria-current", "true");
});

test("a cell dragged to a gap leaves the split and its row moves there", async ({ page }) => {
  const { a, b, c } = await threeRows(page);
  // The drawn list is [split, c]: the gap after c is index 3 of the core's rows.
  await drag(page, `.split-cell[data-cell-side="${b}"]`, () => gap(page, 3));
  await expect(page.locator(".side-split")).toHaveCount(0);
  await expect.poll(() => coreRows(page)).toEqual([a, c, b]);
});

test("the split row's grip moves the whole split between rows", async ({ page }) => {
  const { a, b, c } = await threeRows(page);
  await page.locator(".side-split").hover();
  await drag(page, ".split-grip", () => gap(page, 3));
  await expect.poll(() => coreRows(page)).toEqual([c, a, b]);
  await expect.poll(() => cellRows(page)).toEqual([a, b]);
});

test("the row chords count the split row once and show its split", async ({ page }) => {
  const { c } = await threeRows(page);
  await page.locator(`.ao-st[data-side="${c}"]`).click();
  await expect(panes(page)).toHaveCount(1);
  await page.locator(".term-pane").first().click();
  await page.keyboard.press("Control+Meta+Digit1");
  await expect(panes(page)).toHaveCount(2);
  await page.keyboard.press("Control+Meta+Digit2");
  await expect(panes(page)).toHaveCount(1);
  await expect(page.locator(`.ao-st[data-side="${c}"]`)).toHaveAttribute("aria-current", "true");
});

test("a split holds four tabs at most", async ({ page }) => {
  await start(page);
  const [a] = await coreRows(page);
  const more = [await addRow(page), await addRow(page), await addRow(page), await addRow(page)];
  await page.locator(`.ao-st[data-side="${a}"]`).click();
  for (const row of more.slice(0, 3)) await dockRight(page, row);
  await expect(page.locator(".split-cell")).toHaveCount(4);
  // A fifth shows the small preview and changes nothing.
  await drag(page, `.ao-st[data-side="${more[3]}"]`, () => rightEdge(page), () => expect(page.locator(".dock-preview.small")).toHaveCount(1));
  await expect(page.locator(".split-cell")).toHaveCount(4);
  await expect(panes(page)).toHaveCount(4);
});

test("the collapsed sidebar shows a split's icons side by side, names in the tip", async ({ page }) => {
  const { a, b } = await threeRows(page);
  await page.locator(".side-split").hover();
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  const icons = page.locator(".split-cell > .ao-i");
  await expect(icons).toHaveCount(2);
  const [x, y] = await icons.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()));
  expect(Math.abs(x!.top - y!.top)).toBeLessThan(2);
  expect(y!.left).toBeGreaterThan(x!.left);
  await page.locator(".side-split").hover();
  await expect(page.locator(".px-tip .px-tip-line")).toHaveCount(2);
  expect(a && b).toBeTruthy();
});

test("the window saves its splits with the shown tab", async ({ page }) => {
  const { a, b } = await threeRows(page);
  const saved = () =>
    page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k.startsWith("terminescu.splits."));
      return key ? JSON.parse(localStorage.getItem(key)!) : null;
    });
  const tabOf = async (side: string) => (await workspace(page)).windows[0].sideTabs.find((s: any) => s.id === side).tabs[0].id;
  const rows = (v: any): string[] => (v.type === "pane" ? [v.id] : v.children.flatMap(rows));
  await expect.poll(async () => (await saved())?.splits.map(rows)).toEqual([[await tabOf(a), await tabOf(b)]]);
  await expect.poll(async () => (await saved())?.shown).toBe(await tabOf(b));
});

test("a waiting Claude session marks its cell and the split row", async ({ page }) => {
  const { b } = await threeRows(page);
  const pane = (await workspace(page)).windows[0].sideTabs.find((s: any) => s.id === b).tabs[0].layout.id;
  await page.evaluate((id) => (window as any).__terminescu.host.setAgent(id, { session: "s-1", state: "waiting", lastMessage: null }), pane);
  await expect(page.locator(`.split-cell[data-cell-side="${b}"]`)).toHaveClass(/\bneed\b/);
  await expect(page.locator(".side-split")).toHaveClass(/\bneed\b/);
});

test("a one-tab row in a split renames in its cell on a double-click, as its row did", async ({ page }) => {
  const { a, b } = await threeRows(page);
  const title = async (side: string) => (await workspace(page)).windows[0].sideTabs.find((s: any) => s.id === side).tabs[0].title;
  await page.locator(`.split-cell[data-cell-side="${b}"] .split-n`).dblclick();
  const input = page.locator(`.split-cell[data-cell-side="${b}"]`).getByRole("textbox", { name: "Tab name" });
  await input.fill("api");
  await input.press("Enter");
  await expect.poll(() => title(b)).toBe("api");
  await expect(page.locator(`.split-cell[data-cell-side="${b}"]`)).toContainText("api");
  await page.locator(`.split-cell[data-cell-side="${a}"] .split-n`).dblclick();
  await page.keyboard.press("Escape");
  await expect(page.locator(".split-cell .side-rename")).toHaveCount(0);
  await expect.poll(() => title(a)).toBeFalsy();
});

test("a folder whose tab was in a split still moves by its own row", async ({ page }) => {
  await start(page);
  await addTab(page);
  const [folder] = await coreRows(page);
  const kid = await page.locator(".ao-st-kids [data-kid]").nth(1).getAttribute("data-kid");
  const row = await addRow(page);
  await drag(page, `[data-kid="${kid}"]`, () => rightEdge(page), () => expect(page.locator(".dock-preview")).toHaveAttribute("data-side", "right"));
  await expect.poll(() => cellRows(page)).toEqual([row, folder]);
  // The cell drew the folder's tab; once it goes, the folder's row must still drag.
  await page.locator(".term-pane").first().click();
  await page.keyboard.press("Control+Alt+Meta+KeyU");
  await expect(page.locator(".side-split")).toHaveCount(0);
  await drag(page, `.ao-st[data-side="${folder}"]`, () => gap(page, 2));
  await expect.poll(() => coreRows(page)).toEqual([row, folder]);
});
