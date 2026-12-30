import { expect, test, type Locator, type Page } from "@playwright/test";

const PAGES = ["Home", "Scan", "My Triggers"];
const TITLE = "Is my trigger in this?";
const SENTENCE =
  /^Take a photo of an ingredients label and see which of your reflux or gastritis triggers are in it\.$/;
const STEPS = ["Add your triggers", "Take a photo of the label", "See what['’]s in it"];
// The app name ("SafeBites") and the legal note are outside `main` and the phone menu.
const BANNED_WORDS = /search|favorite|safe/i;

function heading(page: Page, name: string): Locator {
  return page.getByRole("heading", { name, exact: true });
}

function checkLink(page: Page): Locator {
  return page.getByRole("main").getByRole("link", { name: "Check a label", exact: true });
}

// Hidden menus have no role, so this is the menu the user sees.
function menu(page: Page): Locator {
  return page.getByRole("navigation");
}

function menuLink(page: Page, name: string): Locator {
  return menu(page).getByRole("link", { name, exact: true });
}

function legalNoteEnd(page: Page): Locator {
  return page.getByRole("contentinfo").getByText(/individual dietary needs\.$/);
}

async function expectThreePages(page: Page) {
  await expect(menu(page)).toHaveCount(1);
  await expect(menu(page).getByRole("link")).toHaveCount(PAGES.length);
  for (const name of PAGES) {
    await expect(menuLink(page, name)).toBeVisible();
  }
}

async function saveScreenshot(page: Page, name: string) {
  await page.screenshot({ path: `test-results/screenshots/${name}.png`, fullPage: true });
}

test.describe("home page", () => {
  test("F52 says what the app does, with one button and three numbered steps", async ({ page }) => {
    await page.goto("/");
    const main = page.getByRole("main");
    const steps = main.getByRole("listitem");

    const inOrder = [
      heading(page, TITLE),
      main.getByText(SENTENCE),
      checkLink(page),
      heading(page, "How it works"),
      steps.nth(0),
      steps.nth(1),
      steps.nth(2),
    ];
    const tops: number[] = [];
    for (const locator of inOrder) {
      await expect(locator).toBeVisible();
      tops.push((await locator.boundingBox())!.y);
    }
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    expect(new Set(tops).size).toBe(tops.length);

    await expect(steps).toHaveCount(STEPS.length);
    for (const [index, step] of STEPS.entries()) {
      // The number may or may not be part of the item's text.
      await expect(steps.nth(index)).toHaveText(new RegExp(`^\\s*(${index + 1}[.)]?\\s*)?${step}\\s*$`));
      // The number is on the screen: written in the item, drawn by the list marker or by CSS before the item.
      const numbered = await steps.nth(index).evaluate((item, number) => {
        const written = (item as HTMLElement).innerText.trim().startsWith(number);
        const style = getComputedStyle(item);
        const marker =
          item.parentElement?.tagName === "OL" &&
          style.display === "list-item" &&
          style.listStyleType.startsWith("decimal");
        const generated = [item, ...item.querySelectorAll("*")].some((element) => {
          const { content } = getComputedStyle(element, "::before");
          return content.includes("counter") || content.includes(number);
        });
        return written || marker || generated;
      }, String(index + 1));
      expect(numbered, `step ${index + 1} shows its number`).toBe(true);
    }

    await expectThreePages(page);
    expect(await main.innerText()).not.toMatch(BANNED_WORDS);
    expect(await menu(page).innerText()).not.toMatch(BANNED_WORDS);
    await saveScreenshot(page, "home-phone");
  });

  const examples = [
    { name: "with a saved trigger", triggers: ["tomato"], shown: "Choose photo" },
    { name: "with no triggers", triggers: [], shown: "Add your triggers first" },
  ];

  for (const { name, triggers, shown } of examples) {
    test(`F53 opens the Scan page from the button ${name}`, async ({ page }) => {
      if (triggers.length > 0) {
        await page.addInitScript((saved) => localStorage.setItem("myTriggers", saved), JSON.stringify(triggers));
      }
      // Opening the home page and pressing the button sends nothing to any service.
      const sent: string[] = [];
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (/^\/(api|off-api|search-api)\//.test(url.pathname) || url.hostname.endsWith("openfoodfacts.org")) {
          sent.push(request.url());
        }
      });
      await page.goto("/");
      await expect(checkLink(page)).toBeVisible();
      const saved = await page.evaluate(() => localStorage.getItem("myTriggers"));

      await checkLink(page).click();

      await expect(page).toHaveURL("/scan");
      await expect(page.getByText(shown, { exact: true })).toBeVisible();
      expect(await page.evaluate(() => localStorage.getItem("myTriggers"))).toBe(saved);
      expect(sent).toEqual([]);
    });
  }

  test("F57 has nothing to press in the main content except the Check a label link", async ({ page }) => {
    await page.goto("/");
    const main = page.getByRole("main");

    await expect(checkLink(page)).toBeVisible();
    await expect(main.getByRole("link")).toHaveCount(1);
    await expect(main.getByRole("button")).toHaveCount(0);
  });
});

test.describe("menu", () => {
  // Home comes last, so that pressing it has to change the page.
  const destinations = [
    { name: "Scan", path: "/scan", title: "Check a label" },
    { name: "My Triggers", path: "/my-triggers", title: "My Triggers" },
    { name: "Home", path: "/", title: TITLE },
  ];

  async function expectEveryLinkOpensItsPage(page: Page) {
    for (const { name, path, title } of destinations) {
      await menuLink(page, name).click();

      await expect(page).toHaveURL(path);
      await expect(page.getByRole("main").getByRole("heading", { name: title, exact: true })).toBeVisible();
      await expectThreePages(page);
    }
  }

  test("F54 has three working links at the bottom of a phone screen", async ({ page }) => {
    await page.goto("/");
    await expectThreePages(page);
    const screen = page.viewportSize()!;
    const box = (await menu(page).boundingBox())!;
    expect(box.y).toBeGreaterThan(screen.height / 2);

    await expectEveryLinkOpensItsPage(page);
  });

  test.describe(() => {
    test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

    test("F54 has three working links on the left of a wide screen", async ({ page }) => {
      await page.goto("/");
      // Only one menu is visible, so there is no bottom menu.
      await expectThreePages(page);
      for (const name of PAGES) {
        const link = (await menuLink(page, name).boundingBox())!;
        expect(link.x + link.width).toBeLessThan(320);
      }
      await expect(heading(page, TITLE)).toBeVisible();
      await saveScreenshot(page, "home-desktop");

      await expectEveryLinkOpensItsPage(page);
    });
  });

  test.describe(() => {
    test.use({ viewport: { width: 390, height: 600 } });

    test("F56 stays above the page while it is scrolled", async ({ page }) => {
      await page.goto("/");
      await expectThreePages(page);
      await expect(heading(page, TITLE)).toBeVisible();
      const start = (await menu(page).boundingBox())!;

      // Links that something else covers, at any scroll position from the top to the bottom.
      const covered = await menu(page).evaluate((nav) => {
        const found: string[] = [];
        const end = document.documentElement.scrollHeight - window.innerHeight;
        for (let top = 0; ; top += 20) {
          window.scrollTo(0, Math.min(top, end));
          for (const link of nav.querySelectorAll("a")) {
            const box = link.getBoundingClientRect();
            const points = [
              [box.left + box.width / 2, box.top + box.height / 2],
              [box.left + 4, box.top + 4],
              [box.right - 4, box.top + 4],
              [box.left + 4, box.bottom - 4],
              [box.right - 4, box.bottom - 4],
            ];
            if (!points.every(([x, y]) => nav.contains(document.elementFromPoint(x, y)))) {
              found.push(`${link.textContent} at ${window.scrollY}`);
            }
          }
          if (top >= end) return found;
        }
      });
      expect(covered).toEqual([]);

      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

      await expect(legalNoteEnd(page)).toBeInViewport();
      const lastBox = (await legalNoteEnd(page).boundingBox())!;
      const menuBox = (await menu(page).boundingBox())!;
      expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(menuBox.y);
      // The menu has not moved with the page.
      expect(menuBox.y).toBeCloseTo(start.y, 0);
    });
  });
});

test.describe("readability", () => {
  // Every visible element with text of its own inside the root: its font size and its contrast with what is behind it.
  function measureText(root: Locator) {
    return root.evaluate((container) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      // Painting on a canvas turns any CSS color (oklch, transparent ones too) into RGB.
      const paint = (color: string) => {
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
      };
      const luminance = (rgb: number[]) => {
        const [r, g, b] = rgb.map((value) => {
          const part = value / 255;
          return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };

      return [container, ...container.querySelectorAll("*")]
        .filter(
          (element) =>
            [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim()) &&
            element.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
        )
        .map((element) => {
          const layers: string[] = [];
          let opacity = 1;
          for (let node: Element | null = element; node; node = node.parentElement) {
            layers.unshift(getComputedStyle(node).backgroundColor);
            opacity *= Number(getComputedStyle(node).opacity);
          }
          paint("white");
          let background: number[] = [];
          for (const layer of layers) background = paint(layer);
          context.globalAlpha = opacity;
          const color = paint(getComputedStyle(element).color);
          context.globalAlpha = 1;
          const [dark, light] = [luminance(color), luminance(background)].sort((a, b) => a - b);
          return {
            text: element.textContent!.trim().slice(0, 40),
            fontSize: parseFloat(getComputedStyle(element).fontSize),
            contrast: (light + 0.05) / (dark + 0.05),
          };
        });
    });
  }

  for (const width of [390, 320]) {
    test.describe(() => {
      test.use({ viewport: { width, height: 844 } });

      test(`F55 is easy to read on a ${width} pixel screen`, async ({ page }) => {
        await page.goto("/");
        const main = page.getByRole("main");
        const sentence = main.getByText(SENTENCE);
        await expect(sentence).toBeVisible();

        const widths = await page.evaluate(() => ({
          content: document.documentElement.scrollWidth,
          page: document.documentElement.clientWidth,
        }));
        expect(widths.content).toBeLessThanOrEqual(widths.page);
        expect(widths.content).toBeLessThanOrEqual(width);

        const mainText = await measureText(main);
        expect(mainText.length).toBeGreaterThan(0);
        expect(mainText.filter(({ fontSize }) => fontSize < 14)).toEqual([]);

        // The width the lines of the sentence really take, not the width of its box.
        const sentenceWidth = await sentence.evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return range.getBoundingClientRect().width;
        });
        expect(sentenceWidth).toBeGreaterThanOrEqual(width * 0.6);

        await expect(checkLink(page)).toBeInViewport({ ratio: 1 });

        const note = await measureText(page.getByRole("contentinfo"));
        expect(note.length).toBeGreaterThan(0);
        expect(note.filter(({ fontSize, contrast }) => fontSize < 14 || contrast < 4.5)).toEqual([]);

        if (width === 320) await saveScreenshot(page, "home-narrow");
      });
    });
  }
});

test.describe("removed addresses", () => {
  for (const path of ["/search", "/my-favorite-products", "/product/123", "/no-such-page"]) {
    test(`F58 sends ${path} to the home page`, async ({ page }) => {
      await page.goto(path);

      await expect(page).toHaveURL("/");
      await expect(heading(page, TITLE)).toBeVisible();
      await expectThreePages(page);
    });
  }
});
