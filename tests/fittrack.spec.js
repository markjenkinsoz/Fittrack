const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const SCREEN_DIR = path.join(__dirname, "..", "screenshots");

function pad(n) {
  return String(n).padStart(2, "0");
}
function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function addDays(key, n) {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + n);
  return dateKey(dt);
}
function uid(i) {
  return "00000000-0000-4000-8000-" + String(100000000000 + i);
}

function buildSeed() {
  const today = dateKey();
  const days = {};
  const dayMenus = [
    // today
    [
      { name: "Eggs and toast", calories: 350, protein: 22 },
      { name: "Greek yogurt", calories: 140, protein: 18 },
      { name: "Chicken breast", calories: 185, protein: 31 },
      { name: "Salmon and rice", calories: 620, protein: 42 },
      { name: "Protein shake", calories: 160, protein: 30 },
      { name: "Apple", calories: 95, protein: 0.5 },
    ],
    // recent days — vary around the goals
    [
      { name: "Oatmeal with berries", calories: 320, protein: 12 },
      { name: "Chicken breast", calories: 420, protein: 62 },
      { name: "Greek yogurt", calories: 140, protein: 18 },
      { name: "Steak and potatoes", calories: 980, protein: 58 },
      { name: "Protein shake", calories: 160, protein: 30 },
      { name: "Ice cream", calories: 280, protein: 5 },
    ],
    [
      { name: "Eggs and toast", calories: 350, protein: 22 },
      { name: "Turkey sandwich", calories: 540, protein: 38 },
      { name: "Protein shake", calories: 160, protein: 30 },
      { name: "Pasta and meatballs", calories: 890, protein: 41 },
    ],
    [
      { name: "Greek yogurt", calories: 140, protein: 18 },
      { name: "Chicken burrito", calories: 780, protein: 48 },
      { name: "Salmon and rice", calories: 620, protein: 42 },
      { name: "Cottage cheese", calories: 180, protein: 25 },
    ],
    [
      { name: "Oatmeal with berries", calories: 320, protein: 12 },
      { name: "Chicken breast", calories: 185, protein: 31 },
      { name: "Rice and veggies", calories: 410, protein: 8 },
      { name: "Protein shake", calories: 160, protein: 30 },
    ],
    [
      { name: "Eggs and toast", calories: 350, protein: 22 },
      { name: "Tuna salad", calories: 430, protein: 40 },
      { name: "Steak and potatoes", calories: 980, protein: 58 },
      { name: "Greek yogurt", calories: 140, protein: 18 },
      { name: "Banana and peanut butter", calories: 280, protein: 8 },
    ],
    [
      { name: "Protein shake", calories: 160, protein: 30 },
      { name: "Chicken breast", calories: 420, protein: 62 },
      { name: "Salmon and rice", calories: 620, protein: 42 },
      { name: "Apple", calories: 95, protein: 0.5 },
      { name: "Almonds", calories: 170, protein: 6 },
    ],
  ];
  for (let i = 13; i >= 0; i--) {
    const key = addDays(today, -i);
    const menu = dayMenus[i === 0 ? 0 : ((i - 1) % (dayMenus.length - 1)) + 1];
    const foods = menu.map((meal, j) => ({
      id: uid(i * 10 + j + 1),
      name: meal.name,
      calories: meal.calories,
      protein: meal.protein,
      createdAt: Date.now() - i * 86400000 + j * 1000,
    }));
    days[key] = { foods };
  }

  const yesterday = addDays(today, -2);
  const lastWeek = addDays(today, -9);
  const workouts = [
    {
      id: uid(5001),
      date: lastWeek,
      notes: "Push day",
      createdAt: Date.now() - 9 * 86400000,
      updatedAt: Date.now() - 9 * 86400000,
      exercises: [
        {
          id: uid(5101),
          name: "Bench press",
          sets: [
            { id: uid(5201), reps: 8, weight: 135 },
            { id: uid(5202), reps: 8, weight: 145 },
            { id: uid(5203), reps: 6, weight: 155 },
          ],
        },
        {
          id: uid(5102),
          name: "Overhead press",
          sets: [
            { id: uid(5204), reps: 8, weight: 75 },
            { id: uid(5205), reps: 8, weight: 75 },
          ],
        },
      ],
    },
    {
      id: uid(5002),
      date: yesterday,
      notes: "Push day",
      createdAt: Date.now() - 2 * 86400000,
      updatedAt: Date.now() - 2 * 86400000,
      exercises: [
        {
          id: uid(5301),
          name: "Bench press",
          sets: [
            { id: uid(5302), reps: 8, weight: 145 },
            { id: uid(5303), reps: 6, weight: 155 },
            { id: uid(5304), reps: 5, weight: 165 },
          ],
        },
        {
          id: uid(5305),
          name: "Incline dumbbell press",
          sets: [
            { id: uid(5306), reps: 10, weight: 50 },
            { id: uid(5307), reps: 10, weight: 50 },
          ],
        },
      ],
    },
    {
      id: uid(5003),
      date: today,
      notes: "Push day",
      createdAt: Date.now() - 3600000,
      updatedAt: Date.now() - 3600000,
      exercises: [
        {
          id: uid(5401),
          name: "Bench press",
          sets: [
            { id: uid(5402), reps: 8, weight: 145 },
          ],
        },
      ],
    },
  ];

  return {
    version: 1,
    settings: { calorieGoal: 2200, proteinGoal: 160 },
    days,
    favorites: [
      { id: uid(8001), name: "Greek yogurt", calories: 140, protein: 18 },
      { id: uid(8002), name: "Chicken breast", calories: 185, protein: 31 },
      { id: uid(8003), name: "Protein shake", calories: 160, protein: 30 },
    ],
    recents: [
      { name: "Oatmeal with berries", calories: 320, protein: 12 },
      { name: "Chicken breast", calories: 185, protein: 31 },
    ],
    exerciseNames: ["Bench press", "Overhead press", "Incline dumbbell press", "Squat", "Deadlift"],
    workouts,
  };
}

async function collectErrors(page) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

test.describe("FitTrack PWA", () => {
  test("adds food, workouts, export/import without JS errors", async ({ page, context }) => {
    const errors = await collectErrors(page);
    await context.addInitScript(() => localStorage.clear());
    await page.goto("/Fittrack/");
    await expect(page.getByTestId("date-title")).toHaveText("Today");
    await expect(page.getByTestId("food-empty")).toBeVisible();

    // Settings goals
    await page.getByRole("tab", { name: "Settings" }).click();
    const cal = page.locator("#goal-cal");
    const pro = page.locator("#goal-pro");
    await cal.fill("2000");
    await pro.fill("150");
    await pro.blur();

    // Add food
    await page.getByRole("tab", { name: "Today" }).click();
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByTestId("manual-toggle").click();
    await page.locator("#food-name").fill("Chicken breast");
    await page.locator("#food-cal").fill("185");
    await page.locator("#food-pro").fill("31");
    await page.locator("#food-fav").check();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByTestId("food-list")).toContainText("Chicken breast");
    await expect(page.getByTestId("food-list")).toContainText("185 cal");
    await expect(page.getByTestId("ring-cal")).toContainText("185");
    await expect(page.getByTestId("ring-pro")).toContainText("31");
    await expect(page.getByTestId("quick-add")).toContainText("Chicken breast");

    // Quick add favorite
    await page.getByTestId("quick-add").getByRole("button", { name: /Chicken breast/ }).click();
    await expect(page.getByTestId("food-list").locator(".food-row")).toHaveCount(2);

    // Edit one entry
    await page.getByRole("button", { name: "Edit Chicken breast" }).first().click();
    await page.locator("#food-cal").fill("200");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByTestId("food-list")).toContainText("200 cal");

    // Delete one
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Delete Chicken breast" }).first().click();
    await expect(page.getByTestId("food-list").locator(".food-row")).toHaveCount(1);

    // Previous day navigation
    await page.getByRole("button", { name: "Previous day" }).click();
    await expect(page.getByTestId("date-title")).toHaveText("Yesterday");
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByTestId("manual-toggle").click();
    await page.locator("#food-name").fill("Oatmeal");
    await page.locator("#food-cal").fill("320");
    await page.locator("#food-pro").fill("12");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByTestId("food-list")).toContainText("Oatmeal");
    await page.getByRole("button", { name: "Next day" }).click();
    await expect(page.getByTestId("date-title")).toHaveText("Today");
    await expect(page.getByTestId("food-list")).toContainText("Chicken breast");

    // Workout + last time
    await page.getByRole("tab", { name: "Workouts" }).click();
    await page.getByRole("button", { name: "Start workout" }).click();
    const yesterday = addDays(dateKey(), -1);
    await page.locator("#start-wo-date").fill(yesterday);
    await page.locator("#start-wo-form").getByRole("button", { name: "Start" }).click();
    await page.getByTestId("session-details").locator("summary").click();
    await page.locator("#wo-notes").fill("Push day");
    await page.locator("#wo-notes").blur();
    await page.getByRole("button", { name: "+ Add exercise" }).click();
    await page.locator("#ex-name").fill("Bench press");
    await page.locator("#ex-form").getByRole("button", { name: "Add" }).click();
    await expect(page.getByTestId("exercise-list")).toContainText("Bench press");
    const firstReps = page.locator('input[data-act="set-reps"]').first();
    const firstWt = page.locator('input[data-act="set-weight"]').first();
    await firstReps.fill("8");
    await firstWt.fill("135");
    await firstWt.blur();
    await page.getByRole("button", { name: "+ Add set" }).click();
    await page.locator('input[data-act="set-reps"]').nth(1).fill("8");
    await page.locator('input[data-act="set-weight"]').nth(1).fill("145");
    await page.locator('input[data-act="set-weight"]').nth(1).blur();

    await page.getByRole("button", { name: "Back to workouts" }).click();
    await page.getByRole("button", { name: "Start workout" }).click();
    await page.locator("#start-wo-form").getByRole("button", { name: "Start" }).click();
    await page.getByRole("button", { name: "+ Add exercise" }).click();
    await page.locator("#ex-name").fill("Bench press");
    await page.locator("#ex-form").getByRole("button", { name: "Add" }).click();
    await expect(page.getByTestId("last-time")).toBeVisible();
    await expect(page.getByTestId("last-time")).toContainText("8×135");
    await expect(page.getByTestId("last-time")).toContainText("8×145");
    await page.getByRole("button", { name: "Use last sets" }).click();
    await expect(page.locator('input[data-act="set-weight"]').nth(1)).toHaveValue("145");

    // History renders
    await page.getByRole("tab", { name: "History" }).click();
    await expect(page.getByTestId("chart-cal")).toBeVisible();
    await expect(page.getByTestId("chart-pro")).toBeVisible();
    await expect(page.getByTestId("chart-wo")).toBeVisible();
    await page.getByRole("button", { name: "30 days" }).click();
    await expect(page.getByTestId("chart-cal")).toBeVisible();

    // Export
    await page.getByRole("tab", { name: "Settings" }).click();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export backup" }).click();
    const download = await downloadPromise;
    const tmp = path.join(SCREEN_DIR, "..", "test-results", "backup.json");
    fs.mkdirSync(path.dirname(tmp), { recursive: true });
    await download.saveAs(tmp);
    const exported = JSON.parse(fs.readFileSync(tmp, "utf8"));
    expect(exported.settings.calorieGoal).toBe(2000);
    expect(exported.settings.lastBackupAt).toBeGreaterThan(0);
    expect(exported.settings.proteinGoal).toBe(150);
    expect(exported.workouts.length).toBeGreaterThanOrEqual(2);
    const todayFoods = (exported.days[dateKey()] || { foods: [] }).foods;
    expect(todayFoods.some((f) => f.name === "Chicken breast")).toBeTruthy();

    // Import into a clean storage by replacing with a slightly edited backup
    exported.settings.calorieGoal = 2100;
    const importPath = path.join(SCREEN_DIR, "..", "test-results", "import.json");
    fs.writeFileSync(importPath, JSON.stringify(exported));
    page.once("dialog", (dialog) => dialog.accept());
    const fileChooserPromise = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Import backup" }).click();
    const chooser = await fileChooserPromise;
    await chooser.setFiles(importPath);
    await expect(page.locator("#goal-cal")).toHaveValue("2100");
    await page.getByRole("tab", { name: "Today" }).click();
    await expect(page.getByTestId("food-list")).toContainText("Chicken breast");

    const serious = errors.filter(
      (e) => !/service worker|favicon|Download is starting/i.test(e)
    );
    expect(serious, `JS errors: ${serious.join("\n")}`).toEqual([]);
  });

  test("takes iPhone screenshots of today, workout, and history", async ({ page, context }) => {
    const errors = await collectErrors(page);
    const seed = buildSeed();
    await context.addInitScript((data) => {
      localStorage.setItem("fittrack-v1", JSON.stringify(data));
    }, seed);
    fs.mkdirSync(SCREEN_DIR, { recursive: true });

    await page.goto("/Fittrack/");
    await expect(page.getByTestId("date-title")).toHaveText("Today");
    await expect(page.getByTestId("food-list")).toContainText("Greek yogurt");
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(SCREEN_DIR, "01-today.png"),
      fullPage: false,
    });

    await page.getByRole("tab", { name: "Workouts" }).click();
    await page.getByRole("button", { name: /Push day/ }).first().click();
    await expect(page.getByTestId("last-time")).toBeVisible();
    await expect(page.getByTestId("exercise-list")).toContainText("Bench press");
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(SCREEN_DIR, "02-workout.png"),
      fullPage: false,
    });

    await page.getByRole("tab", { name: "History" }).click();
    await expect(page.getByTestId("chart-cal")).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(SCREEN_DIR, "03-history.png"),
      fullPage: false,
    });

    const serious = errors.filter(
      (e) => !/service worker|favicon|Download is starting/i.test(e)
    );
    expect(serious, `JS errors: ${serious.join("\n")}`).toEqual([]);
  });

  test("loads the manifest and service worker from /Fittrack/", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/Fittrack/");
    await expect(page.getByTestId("date-title")).toHaveText("Today");
    expect(page.url()).toMatch(/\/Fittrack\/?$/);

    const manifestHref = await page.locator('link[rel="manifest"]').getAttribute("href");
    const scriptSrc = await page.locator("script[src]").getAttribute("src");
    const iconSrc = await page.locator("img.brand-icon").getAttribute("src");
    expect(manifestHref).toBe("manifest.json");
    expect(scriptSrc).toBe("app.js?v=20");
    expect(iconSrc).toBe("icons/icon-192.png");

    const pageUrl = page.url();
    const manifestUrl = new URL(manifestHref, pageUrl);
    expect(manifestUrl.pathname).toBe("/Fittrack/manifest.json");

    const manifestRes = await page.request.get(manifestUrl.href);
    expect(manifestRes.status()).toBe(200);
    const manifest = await manifestRes.json();
    const startUrl = new URL(manifest.start_url, manifestUrl);
    const scopeUrl = new URL(manifest.scope, manifestUrl);
    expect(startUrl.pathname).toBe("/Fittrack/");
    expect(scopeUrl.pathname).toBe("/Fittrack/");
    expect(manifest.start_url.startsWith("/")).toBe(false);
    expect(manifest.scope.startsWith("/")).toBe(false);

    for (const icon of manifest.icons) {
      expect(icon.src.startsWith("/")).toBe(false);
      const iconUrl = new URL(icon.src, manifestUrl);
      expect(iconUrl.pathname.startsWith("/Fittrack/icons/")).toBe(true);
      const iconRes = await page.request.get(iconUrl.href);
      expect(iconRes.status(), icon.src).toBe(200);
    }

    const swRes = await page.request.get(new URL("./sw.js", pageUrl).href);
    expect(swRes.status()).toBe(200);
    const swText = await swRes.text();
    expect(swText).toContain("./index.html");
    expect(swText).toContain("fittrack-v20");
    expect(swText).not.toContain("fittrack-v19");
    expect(swText).not.toContain("fittrack-v15");
    expect(swText).not.toContain("fittrack-v14");
    expect(swText).not.toContain("fittrack-v13");
    expect(swText).not.toContain("fittrack-v12");
    expect(swText).not.toContain("fittrack-v11");
    expect(swText).not.toContain("fittrack-v10");
    expect(swText).toContain('cache: "no-store"');
    expect(swText).toContain("self.skipWaiting()");
    expect(swText).toContain("self.clients.claim()");
    expect(swText).not.toContain("fittrack-v9");
    expect(swText).not.toContain("fittrack-v8");
    expect(swText).not.toContain("fittrack-v7");
    expect(swText).not.toContain("fittrack-v6");
    expect(swText).not.toContain("fittrack-v5");
    expect(swText).not.toContain('"/index.html"');
    expect(swText).not.toContain("'/index.html'");

    const registration = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const cacheNames = await caches.keys();
      const cache = await caches.open(cacheNames[0]);
      const keys = await cache.keys();
      return {
        scope: reg.scope,
        script: reg.active ? reg.active.scriptURL : "",
        cached: keys.map((request) => request.url),
      };
    });

    expect(new URL(registration.scope).pathname).toBe("/Fittrack/");
    expect(new URL(registration.script).pathname).toBe("/Fittrack/sw.js");
    const cachedPaths = registration.cached.map((url) => new URL(url).pathname);
    expect(cachedPaths).toEqual(
      expect.arrayContaining([
        "/Fittrack/",
        "/Fittrack/index.html",
        "/Fittrack/styles.css",
        "/Fittrack/app.js",
        "/Fittrack/manifest.json",
        "/Fittrack/apple-touch-icon.png",
        "/Fittrack/icons/icon-192.png",
        "/Fittrack/icons/icon-512.png",
        "/Fittrack/icons/icon-192-maskable.png",
        "/Fittrack/icons/icon-512-maskable.png",
        "/Fittrack/data/foods/index.json",
        "/Fittrack/data/foods/common.json",
        "/Fittrack/data/nutrition.json",
        "/Fittrack/data/restaurants.json",
        "/Fittrack/data/exercise-demos.json",
        "/Fittrack/data/plans.json",
        "/Fittrack/vendor/zxing.min.js",
        "/Fittrack/images/exercises/air-squat-1.webp",
        "/Fittrack/images/exercises/air-squat-1.jpg",
        "/Fittrack/images/exercises/halo-1.webp",
      ])
    );

    const appText = await (await page.request.get(new URL("./app.js", pageUrl).href)).text();
    expect(appText).toContain('updateViaCache: "none"');
    expect(appText).toContain("registration.update()");
    expect(appText).toContain("controllerchange");

    expect(errors, `JS errors: ${errors.join("\n")}`).toEqual([]);
  });

  test("an upgrade deletes the previous service-worker cache", async ({ page }) => {
    await page.goto("/Fittrack/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.evaluate(async () => {
      const cache = await caches.open("fittrack-v6");
      await cache.put(new Request(new URL("./stale-app.js", location.href).href), new Response("old app"));
      const names = await caches.keys();
      if (!names.includes("fittrack-v6")) throw new Error("old cache was not created");
    });
    await page.reload();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(async () => {
      const names = await caches.keys();
      return names.includes("fittrack-v20") && !names.includes("fittrack-v6");
    });
    const names = await page.evaluate(() => caches.keys());
    expect(names).toContain("fittrack-v20");
    expect(names).not.toContain("fittrack-v6");
    const script = await page.evaluate(() => navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL);
    expect(script).toMatch(/\/Fittrack\/sw\.js$/);
  });

  test("searches USDA foods and mocked Open Food Facts brands", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    await page.route("**/api.nal.usda.gov/**", async (route) => {
      await route.fulfill({ contentType: "application/json", body: JSON.stringify({ foods: [] }) });
    });
    await page.route("**/world.openfoodfacts.org/**", async (route) => {
      const url = route.request().url();
      if (url.includes("/product/")) {
        await route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({
            status: 1,
            product: {
              code: "012345678905",
              product_name: "Greek Yogurt",
              brands: "Yoplait",
              serving_size: "150 g",
              serving_quantity: 150,
              nutriments: { "energy-kcal_serving": 120, proteins_serving: 15 },
            },
          }),
        });
        return;
      }
      if (url.includes("zzzznotfood")) {
        await route.fulfill({ contentType: "application/json", body: JSON.stringify({ products: [] }) });
        return;
      }
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          products: [
            {
              code: "111",
              product_name: "Protein Bar",
              brands: "Clif",
              serving_size: "68 g",
              serving_quantity: 68,
              nutriments: { "energy-kcal_serving": 250, proteins_serving: 10 },
            },
          ],
        }),
      });
    });

    await page.goto("/Fittrack/");
    const foods = await page.request.get("/Fittrack/data/foods/index.json");
    expect(foods.status()).toBe(200);
    const body = await foods.json();
    expect(body.count).toBeGreaterThan(8000);
    expect(body.shards.length).toBeGreaterThan(10);
    expect(body.source).toMatch(/USDA FoodData Central/);
    expect(body.source).toMatch(/Foundation/);
    expect(body.source).toMatch(/FNDDS/);
    const shard = await page.request.get("/Fittrack/data/foods/b.json");
    expect(shard.status()).toBe(200);

    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.locator("#food-search").fill("bananas raw");
    const hit = page.getByTestId("search-results").getByRole("button").first();
    await expect(hit).toContainText("Bananas, raw");
    expect(Number(await hit.getAttribute("data-cal"))).toBe(105);
    await hit.click();
    await expect(page.getByTestId("serving-adjust")).toBeVisible();
    await page.locator("#food-servings").fill("2");
    await expect(page.locator("#food-cal")).toHaveValue("210");
    await expect(page.locator("#food-pro")).toHaveValue("2.6");
    await expect(page.locator("#serving-label")).toContainText("236 g");
    await page.locator("#food-fav").check();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByTestId("food-list")).toContainText("Bananas, raw");
    await expect(page.getByTestId("food-list")).toContainText("210 cal");
    await expect(page.getByTestId("quick-add")).toContainText("Bananas, raw");

    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.locator("#food-search").fill("zzzznotfood");
    await expect(page.getByTestId("search-results")).toContainText("No foods match");
    await expect(page.getByTestId("brand-status")).toContainText("No brand matches");
    await page.locator("#food-search").fill("clif");
    await expect(page.getByTestId("brand-results")).toContainText("Clif Protein Bar");
    await page.getByTestId("brand-results").getByRole("button").first().click();
    await expect(page.locator("#food-name")).toHaveValue("Clif Protein Bar");
    await expect(page.locator("#food-cal")).toHaveValue("250");
    await page.getByRole("button", { name: "Cancel" }).click();

    expect(errors, `JS errors: ${errors.join("\n")}`).toEqual([]);
  });

  test("shows nutrition grades without dropping an existing log", async ({ page, context }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    await page.route("**/api.nal.usda.gov/**", async (route) => {
      await route.fulfill({ contentType: "application/json", body: JSON.stringify({ foods: [] }) });
    });
    await page.route("**/world.openfoodfacts.org/**", async (route) => {
      await route.fulfill({ contentType: "application/json", body: JSON.stringify({ products: [] }) });
    });
    const today = dateKey();
    await context.addInitScript((payload) => {
      localStorage.setItem("fittrack-v1", JSON.stringify(payload));
    }, {
      version: 1,
      settings: { calorieGoal: 2200, proteinGoal: 160 },
      days: { [today]: { foods: [{ id: "keep-oatmeal", name: "Oatmeal", calories: 300, protein: 12, createdAt: 1 }] } },
      favorites: [],
      recents: [],
      exerciseNames: [],
      workouts: [],
    });

    const foods = await page.request.get("/Fittrack/data/foods/index.json");
    const index = await foods.json();
    expect(index.count).toBeGreaterThan(12000);
    expect(index.shards).toContain("common");
    const common = await page.request.get("/Fittrack/data/foods/common.json");
    const commonBody = await common.json();
    expect(commonBody.f.length).toBeGreaterThan(300);
    const nutrition = await page.request.get("/Fittrack/data/nutrition.json");
    const nutritionBody = await nutrition.json();
    expect(nutritionBody.sources.sr).toMatch(/SR Legacy/);
    expect(nutritionBody.sources.fd).toMatch(/Foundation/);
    const banana = nutritionBody.foods["Bananas, raw"];
    expect(banana[0]).toBe("sr");
    expect(banana[5]).toBeCloseTo(0.33, 2);
    expect(banana[14]).toBeCloseTo(358, 0);

    await page.goto("/Fittrack/");
    await expect(page.getByTestId("food-list")).toContainText("Oatmeal");
    await expect(page.getByTestId("food-list")).toContainText("300 cal");
    await expect(page.getByTestId("daily-grade")).toHaveCount(0);
    await expect(page.getByTestId("drinks-today")).toHaveCount(0);

    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.locator("#food-search").fill("chicken breast roasted");
    const hit = page.getByTestId("search-results").getByRole("button").first();
    await expect(hit).toContainText("Chicken breast, roasted");
    await expect(hit.getByTestId("grade-pill")).toHaveText(/A|B/);
    await page.getByTestId("search-results").getByRole("button", { name: "Details" }).first().click();
    const detail = page.getByTestId("food-detail");
    await expect(detail).toContainText("Potassium");
    await expect(detail).toContainText("USDA");
    await expect(detail.getByTestId("grade-explain")).toBeVisible();
    await expect(detail.getByTestId("grade-explain")).toContainText(/Nutrient/);
    await expect(detail.getByTestId("grade-explain")).toContainText(/Clean/);
    fs.mkdirSync(SCREEN_DIR, { recursive: true });
    await page.screenshot({ path: path.join(SCREEN_DIR, "04-search-grades.png"), fullPage: false });
    await detail.locator(".grade-head").scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(SCREEN_DIR, "05-food-detail.png"), fullPage: false });

    await hit.click();
    await page.getByTestId("manual-toggle").click();
    await page.locator("#food-organic").check();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByTestId("food-list")).toContainText("Chicken breast, roasted");
    await expect(page.getByTestId("food-list")).toContainText("Organic");
    await expect(page.getByTestId("food-list")).toContainText("Oatmeal");
    await expect(page.getByTestId("food-list").getByTestId("grade-pill")).toHaveCount(0);
    await page.screenshot({ path: path.join(SCREEN_DIR, "06-daily-grade.png"), fullPage: false });

    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByTestId("manual-toggle").click();
    await page.locator("#food-name").fill("Kitchen oats");
    await page.locator("#food-cal").fill("150");
    await page.locator("#food-pro").fill("5");
    await page.locator("#food-ingredients").fill("oats, milk");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByTestId("food-list")).toContainText("Kitchen oats");
    await page.getByRole("button", { name: "Edit Kitchen oats" }).click();
    await expect(page.locator("#food-ingredients")).toHaveValue("oats, milk");
    await page.getByRole("button", { name: "Cancel" }).click();

    expect(errors, `JS errors: ${errors.join("\n")}`).toEqual([]);
  });

  test("looks up a barcode and skips brand search while offline", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    await page.addInitScript(() => {
      window.FitTrackBarcodeDetector = class {
        async detect() {
          return [{ rawValue: "012345678905" }];
        }
      };
    });
    await page.route("**/world.openfoodfacts.org/**", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          status: 1,
          product: {
            code: "012345678905",
            product_name: "Greek Yogurt",
            brands: "Yoplait",
            serving_size: "150 g",
            serving_quantity: 150,
            nutriments: { "energy-kcal_serving": 120, proteins_serving: 15 },
          },
        }),
      });
    });

    await page.goto("/Fittrack/");
    await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 32;
      canvas.height = 32;
      window.FitTrackFakeStream = canvas.captureStream(5);
    });
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByRole("button", { name: "Scan barcode" }).click();
    await expect(page.locator("#food-name")).toHaveValue("Yoplait Greek Yogurt", { timeout: 8000 });
    await expect(page.locator("#food-cal")).toHaveValue("120");
    await page.getByRole("button", { name: "Cancel" }).click();

    await page.evaluate(() => {
      Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
    });
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.locator("#food-search").fill("yogurt");
    await expect(page.getByTestId("brand-status")).toContainText(/offline/i);
    await expect(page.getByTestId("search-results")).toContainText("Yogurt");
    await page.getByTestId("barcode-toggle").click();
    await page.locator("#food-barcode").fill("999999999999");
    await page.getByRole("button", { name: "Look up" }).click();
    await expect(page.getByTestId("barcode-status")).toContainText(/offline/i);

    expect(errors, `JS errors: ${errors.join("\n")}`).toEqual([]);
  });

  test("uses the ZXing fallback when BarcodeDetector is missing", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    await page.addInitScript(() => {
      window.FitTrackForceZxing = true;
    });
    await page.goto("/Fittrack/");
    await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 16;
      canvas.height = 16;
      window.FitTrackFakeStream = canvas.captureStream(5);
    });
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByRole("button", { name: "Scan barcode" }).click();
    await expect
      .poll(() => page.evaluate(() => !!(window.ZXing && window.ZXing.BrowserMultiFormatReader)))
      .toBe(true);
    await expect(page.getByTestId("scan-status")).toContainText(/barcode|camera|type the barcode/i);
    expect(errors, `JS errors: ${errors.join("\n")}`).toEqual([]);
  });

  test("tracks daily weight without dropping existing food logs", async ({ page, context }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    const today = dateKey();
    const weights = {};
    weights[addDays(today, -20)] = { lb: 184.0, note: "start", updatedAt: 1 };
    weights[addDays(today, -10)] = { lb: 182.5, note: "", updatedAt: 2 };
    weights[addDays(today, -1)] = { lb: 181.0, note: "yesterday", updatedAt: 3 };
    await context.addInitScript((payload) => {
      localStorage.setItem("fittrack-v1", JSON.stringify(payload));
    }, {
      version: 1,
      settings: { calorieGoal: 2200, proteinGoal: 160 },
      days: { [today]: { foods: [{ id: "keep-me", name: "Oatmeal", calories: 300, protein: 12, createdAt: 1 }] } },
      favorites: [],
      recents: [],
      exerciseNames: [],
      workouts: [],
      weights,
    });

    await page.goto("/Fittrack/");
    await expect(page.getByTestId("food-list")).toContainText("Oatmeal");
    await expect(page.getByTestId("weight-today")).toContainText("Not logged");
    await page.getByRole("button", { name: "Log weight" }).click();
    await page.locator("#weight-lb").fill("180.5");
    await page.locator("#weight-note").fill("morning");
    await page.getByRole("button", { name: "Save weight" }).click();
    await expect(page.getByTestId("weight-today")).toContainText("180.5");

    await page.getByRole("tab", { name: "Weight" }).click();
    await expect(page.getByTestId("weight-current")).toContainText("180.5");
    await expect(page.getByTestId("weight-change")).toContainText("-3.5");
    await expect(page.getByTestId("weight-chart")).toBeVisible();
    await expect(page.getByTestId("weight-ma")).toBeVisible();
    await expect(page.getByTestId("weight-list").locator(".food-row")).toHaveCount(4);

    const entryBox = await page.getByTestId("weight-entry").boundingBox();
    const chartBox = await page.getByTestId("weight-chart").boundingBox();
    expect(entryBox.y).toBeLessThan(chartBox.y);
    await page.locator("#weight-lb").fill("181.2");
    await page.locator("#weight-note").fill("evening");
    await page.getByRole("button", { name: "Save weight" }).click();
    await expect(page.getByTestId("weight-list").locator(".food-row")).toHaveCount(4);
    await expect(page.getByTestId("weight-current")).toContainText("181.2");
    await expect(page.getByTestId("weight-list")).toContainText("evening");

    await page.getByRole("button", { name: "90 days" }).click();
    await expect(page.getByTestId("weight-chart")).toBeVisible();
    await page.getByRole("button", { name: "1 year" }).click();
    await page.getByRole("button", { name: "All" }).click();
    await expect(page.getByTestId("weight-list").locator(".food-row")).toHaveCount(4);

    await page.getByRole("tab", { name: "Settings" }).click();
    await page.locator("#goal-weight").fill("175");
    await page.locator("#goal-weight").blur();
    await page.getByRole("tab", { name: "Weight" }).click();
    await expect(page.getByText("Goal 175.0 lb")).toBeVisible();
    await expect(page.getByTestId("weight-goal-line")).toHaveCount(1);

    await page.getByRole("button", { name: "Edit weight " + addDays(today, -20) }).click();
    await page.locator("#weight-note").fill("edited");
    await page.getByRole("button", { name: "Save weight" }).click();
    await expect(page.getByTestId("weight-list")).toContainText("edited");
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Delete weight " + addDays(today, -20) }).click();
    await expect(page.getByTestId("weight-list")).not.toContainText("edited");

    await page.getByRole("tab", { name: "Settings" }).click();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export backup" }).click();
    const download = await downloadPromise;
    const tmp = path.join(SCREEN_DIR, "..", "test-results", "weight-backup.json");
    fs.mkdirSync(path.dirname(tmp), { recursive: true });
    await download.saveAs(tmp);
    const exported = JSON.parse(fs.readFileSync(tmp, "utf8"));
    expect(exported.weights[today].lb).toBe(181.2);
    expect(exported.settings.weightGoal).toBe(175);
    expect(exported.days[today].foods[0].name).toBe("Oatmeal");

    expect(errors, `JS errors: ${errors.join("\n")}`).toEqual([]);
  });

  test("starts a leveled home plan and suggests moving up", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    await page.goto("/Fittrack/");
    await page.getByRole("tab", { name: "Workouts" }).click();
    await page.getByRole("button", { name: "Home plans" }).click();
    await expect(page.getByTestId("plan-disclaimer")).toContainText("doctor");
    await expect(page.getByTestId("plan-disclaimer")).not.toContainText("surgery");
    await expect(page.getByTestId("week-plan")).toContainText("Strength A");
    await expect(page.getByTestId("week-plan")).toContainText("Rest");
    await page.getByRole("button", { name: "Level 1" }).click();
    await expect(page.getByTestId("level-summary")).toContainText("2 sets");
    await page.getByRole("button", { name: "Open Strength A" }).click();
    await expect(page.getByTestId("plan-cue").first()).not.toHaveText("");
    await expect(page.getByRole("heading", { name: "Squat to a bench" })).toBeVisible();
    await page.getByRole("button", { name: "Start this workout" }).click();
    const easyCard = page.locator(".ex-card", { hasText: "Squat to a bench" });
    await expect(easyCard.locator('input[data-act="set-reps"]')).toHaveCount(2);
    await expect(easyCard.locator('input[data-act="set-reps"]').first()).toHaveValue("8");
    await expect(easyCard).toContainText("Knees track over mid-foot");
    await easyCard.locator('input[data-act="set-weight"]').first().fill("25");
    await easyCard.locator('input[data-act="set-weight"]').first().blur();
    await page.getByTestId("session-details").locator("summary").click();
    await page.getByRole("button", { name: "Too easy" }).click();
    await page.getByRole("button", { name: "Back to workouts" }).click();

    await page.getByRole("button", { name: "Home plans" }).click();
    await page.getByRole("button", { name: "Start Strength A" }).click();
    await expect(page.locator(".ex-card", { hasText: "Squat to a bench" }).getByTestId("last-time")).toContainText("8×25");
    await page.getByTestId("session-details").locator("summary").click();
    await page.getByRole("button", { name: "Too easy" }).click();
    await page.getByRole("button", { name: "Back to workouts" }).click();
    await page.getByRole("button", { name: "Home plans" }).click();
    await page.getByRole("button", { name: "Start Strength A" }).click();
    await page.getByTestId("session-details").locator("summary").click();
    await page.getByRole("button", { name: "Too easy" }).click();
    await page.getByRole("button", { name: "Back to workouts" }).click();
    await page.getByRole("button", { name: "Home plans" }).click();
    await expect(page.getByTestId("level-up")).toContainText("Level 2");
    await page.getByRole("button", { name: "Move to Level 2" }).click();
    await expect(page.getByRole("button", { name: "Level 2", exact: true })).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "Level 5" }).click();
    await page.getByRole("button", { name: "Open Strength A" }).click();
    await expect(page.getByRole("heading", { name: "Double dumbbell squat" })).toBeVisible();
    await page.getByRole("button", { name: "Start this workout" }).click();
    const hardCard = page.locator(".ex-card", { hasText: "Double dumbbell squat" });
    await expect(hardCard.locator('input[data-act="set-reps"]')).toHaveCount(4);
    await expect(page.locator(".ex-card", { hasText: "Easy bike spin" })).toContainText("min");

    expect(errors, `JS errors: ${errors.join("\n")}`).toEqual([]);
  });

  test("builds a breakfast of 2 scrambled eggs and 6 oz egg whites", async ({ page, context }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    const today = dateKey();
    await context.addInitScript((payload) => {
      localStorage.setItem("fittrack-v1", JSON.stringify(payload));
    }, {
      version: 1,
      settings: { calorieGoal: 2200, proteinGoal: 160 },
      days: {
        [today]: { foods: [{ id: "old-oatmeal", name: "Oatmeal", calories: 300, protein: 10, createdAt: 1 }] },
      },
      favorites: [],
      recents: [],
      exerciseNames: [],
      workouts: [],
    });

    await page.goto("/Fittrack/");
    await expect(page.getByTestId("food-list")).toContainText("Oatmeal");
    await expect(page.getByTestId("food-list")).toContainText("300 cal");

    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.locator("#food-search").fill("scrambled egg");
    const egg = page.getByTestId("search-results").getByRole("button", { name: /Egg omelet or scrambled egg, no added fat/ });
    await expect(egg).toBeVisible();
    await egg.click();
    await expect(page.locator("#food-unit")).toHaveValue("p0");
    await page.locator("#food-servings").fill("2");
    await expect(page.locator("#serving-label")).toContainText("2 × 1 egg");
    await expect(page.locator("#food-cal")).toHaveValue("143");
    await expect(page.locator("#food-pro")).toHaveValue("12.4");
    await page.getByRole("button", { name: "Add to meal" }).click();
    await expect(page.getByTestId("meal-total")).toContainText("143 cal");

    await page.locator("#food-search").fill("egg white raw");
    const whites = page.getByTestId("search-results").getByRole("button", { name: /white only, raw/i });
    await expect(whites).toBeVisible();
    await whites.click();
    await page.locator("#food-unit").selectOption("oz");
    await page.locator("#food-servings").fill("6");
    await expect(page.locator("#serving-label")).toContainText("6 oz");
    await expect(page.locator("#food-cal")).toHaveValue("88");
    await expect(page.locator("#food-pro")).toHaveValue("18.2");
    await page.getByRole("button", { name: "Add to meal" }).click();
    await expect(page.getByTestId("meal-total")).toContainText("231 cal");
    await expect(page.getByTestId("meal-total")).toContainText("30.6 g");

    await page.locator("#meal-name").fill("Breakfast");
    await page.locator("#food-fav").check();
    await page.getByRole("button", { name: "Add", exact: true }).click();

    await expect(page.getByTestId("food-list")).toContainText("Oatmeal");
    const meal = page.locator(".food-row", { hasText: "Breakfast" });
    await expect(meal.getByTestId("meal-lines")).toContainText("2 × 1 egg");
    await expect(meal.getByTestId("meal-lines")).toContainText("Egg omelet or scrambled egg, no added fat");
    await expect(meal.getByTestId("meal-lines")).toContainText("6 oz");
    await expect(meal.getByTestId("meal-lines")).toContainText("Egg, white only, raw");
    await expect(meal).toContainText("231 cal");
    await expect(meal).toContainText("30.6 g protein");
    await expect(page.getByTestId("quick-add")).toContainText("Breakfast");

    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Delete Breakfast" }).click();
    await expect(page.getByTestId("food-list")).not.toContainText("Breakfast");
    await page.getByTestId("quick-add").getByRole("button", { name: /Breakfast/ }).click();
    await expect(page.locator(".food-row", { hasText: "Breakfast" })).toContainText("231 cal");
    await expect(page.getByTestId("food-list")).toContainText("Oatmeal");

    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.locator("#food-search").fill("egg white raw");
    await page.getByTestId("search-results").getByRole("button", { name: /white only, raw/i }).click();
    await expect(page.locator("#food-unit")).toHaveValue("oz");
    await expect(page.locator("#food-servings")).toHaveValue("6");

    expect(errors, `JS errors: ${errors.join("\n")}`).toEqual([]);
  });

  test("finds official restaurant items and shows an exercise drawing", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByTestId("search-filters").click();
    await expect(page.locator("#food-place option")).toHaveCount(8);
    await page.locator("#food-search").fill("butterburger single");
    const burger = page.getByTestId("search-results").getByRole("button", { name: /^Culver's ButterBurger, Single/ });
    await expect(burger).toContainText("Culver's");
    await expect(burger).toContainText("390");
    await expect(burger).toContainText("20");
    await burger.click();
    await expect(page.locator("#food-cal")).toHaveValue("390");
    await expect(page.locator("#food-pro")).toHaveValue("20");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByTestId("food-list")).toContainText("Culver's ButterBurger, Single");
    await expect(page.getByTestId("food-list")).toContainText("390 cal");

    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByTestId("search-filters").click();
    await page.locator("#food-place").selectOption("braums");
    await page.locator("#food-search").fill("quarter lb cheeseburger");
    await expect(page.getByTestId("search-results")).toContainText("Braum's");
    await expect(page.getByTestId("search-results")).toContainText("530");
    await expect(page.getByTestId("search-results")).not.toContainText("Bananas");
    await page.getByRole("button", { name: "Cancel" }).click();

    await page.getByRole("tab", { name: "Workouts" }).click();
    await page.getByRole("button", { name: "Home plans" }).click();
    await page.getByRole("button", { name: "Level 1" }).click();
    await page.getByRole("button", { name: "Open Strength A" }).click();
    const squat = page.locator(".plan-ex", { hasText: "Squat to a bench" });
    await expect(squat.locator("img")).toHaveAttribute("src", /images\/exercises\/air-squat-1\.jpg/);
    await expect(squat.locator("source")).toHaveAttribute("type", "image/webp");
    await expect(squat.locator("source")).toHaveAttribute("srcset", /air-squat-1\.webp/);
    await expect(squat.locator("img")).toHaveAttribute("loading", "lazy");
    await expect(squat.locator(".frame-count")).toHaveText("Step 1 of 3");
    await expect(squat.locator(".frame-cue")).toContainText("Stand tall");
    await squat.locator(".frame-nav").getByRole("button", { name: "Next step" }).click();
    await expect(squat.locator(".frame-count")).toHaveText("Step 2 of 3");
    await expect(squat.locator("img")).toHaveAttribute("src", /images\/exercises\/air-squat-2\.jpg/);
    await expect(squat.locator("source")).toHaveAttribute("srcset", /air-squat-2\.webp/);
    await squat.locator(".frame-dot").nth(2).click();
    await expect(squat.locator(".frame-count")).toHaveText("Step 3 of 3");
    await expect(squat.getByRole("link", { name: "Watch demo" })).toHaveAttribute("href", /youtube\.com\/watch\?v=GIz1C3yfE1s/);
    const halo = page.locator("body");
    await page.getByRole("button", { name: "Back to plans" }).click();
    await page.getByRole("button", { name: "Open Kettlebell circuit" }).click();
    await expect(page.locator(".plan-ex", { hasText: "Kettlebell halo, very light" }).locator("img")).toHaveAttribute(
      "src",
      /halo-1\.jpg/
    );
    await expect(page.locator(".plan-ex", { hasText: "Kettlebell halo, very light" }).locator(".frame-count")).toHaveText(
      "Step 1 of 3"
    );
    expect(halo).toBeTruthy();

    expect(errors, `JS errors: ${errors.join("\n")}`).toEqual([]);
  });

  test("grades a restaurant item from the published panel and explains why", async ({ page }) => {
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.locator("#food-search").fill("butterburger single");
    const row = page.getByTestId("search-results").locator(".hit-row").filter({
      has: page.getByRole("button", { name: /^Culver's ButterBurger, Single/ }),
    });
    await expect(row.getByTestId("grade-pill")).toBeVisible();
    await row.getByRole("button", { name: "Details" }).click();
    const detail = page.getByTestId("restaurant-detail");
    await expect(detail).toContainText("17");
    await expect(detail).toContainText("Total fat");
    await expect(detail.getByTestId("grade-explain")).toContainText("ultra-processed");
    await expect(detail.getByTestId("grade-explain")).toContainText("Saturated fat");
  });

  test("gives every exercise its own demo link", async ({ page }) => {
    const data = await (await page.request.get("/Fittrack/data/exercise-demos.json")).json();
    const urls = [];
    for (const [id, demo] of Object.entries(data.demos)) {
      expect(demo.video, id).toMatch(/https:\/\/www\.youtube\.com\/watch\?v=/);
      expect(demo.video, id).not.toContain("sOUCmU27mjE");
      urls.push(demo.video);
    }
    expect(new Set(urls).size).toBe(urls.length);
    await page.goto("/Fittrack/");
    await page.getByRole("tab", { name: "Workouts" }).click();
    await page.getByRole("button", { name: "Home plans" }).click();
    await page.getByRole("button", { name: "Level 2", exact: true }).click();
    await page.getByRole("button", { name: "Open Level 2 strength" }).click();
    await expect(page.locator(".plan-ex", { hasText: "Kettlebell swing" }).getByRole("link", { name: "Watch demo" })).toHaveAttribute(
      "href",
      /watch\?v=LBhaLLc153A/
    );
  });

  test("counts a hold down from timestamps and leaves rep work without one", async ({ page }) => {
    await page.clock.install();
    await page.goto("/Fittrack/");
    await page.getByRole("tab", { name: "Workouts" }).click();
    await page.getByRole("button", { name: "Home plans" }).click();
    await page.getByRole("button", { name: "Open Strength A" }).click();
    const hold = page.locator(".plan-ex", { hasText: "Figure-4 stretch" });
    const timer = hold.getByTestId("exercise-timer");
    await expect(timer.getByTestId("timer-display")).toHaveText("0:30");
    const squat = page.locator(".plan-ex", { hasText: "Squat to a bench" });
    await expect(squat.getByTestId("exercise-timer")).toHaveCount(0);
    await expect(squat.getByTestId("rest-timer")).toBeVisible();
    await expect(page.locator(".plan-ex", { hasText: "Easy bike spin" }).getByTestId("timer-display").first()).toHaveText("4:00");
    await timer.getByRole("button", { name: "Start" }).click();
    await page.clock.fastForward(10000);
    await expect(timer.getByTestId("timer-display")).toHaveText("0:20");
    await timer.getByRole("button", { name: "Pause" }).click();
    await page.clock.fastForward(15000);
    await expect(timer.getByTestId("timer-display")).toHaveText("0:20");
    await timer.getByRole("button", { name: "Resume" }).click();
    await page.clock.fastForward(20000);
    await expect(timer.getByTestId("timer-display")).toHaveText("0:00");
    await expect(timer.getByTestId("timer-done")).toBeVisible();
  });

  test("opens the level 3 session with harder moves and a plank timer", async ({ page }) => {
    await page.goto("/Fittrack/");
    await page.getByRole("tab", { name: "Workouts" }).click();
    await page.getByRole("button", { name: "Home plans" }).click();
    await page.getByRole("button", { name: "Level 3", exact: true }).click();
    await expect(page.getByTestId("level-summary")).toContainText("3 sets");
    await page.getByRole("button", { name: "Open Level 3 strength" }).click();
    const lunge = page.locator(".plan-ex", { hasText: "Dumbbell reverse lunge" });
    await expect(lunge.locator(".frame-count")).toHaveText("Step 1 of 4");
    await expect(lunge).toContainText("3 sets");
    await expect(lunge.getByTestId("exercise-timer")).toHaveCount(0);
    const plank = page.locator(".plan-ex", { hasText: "Forearm plank" });
    await expect(plank.locator(".frame-count")).toHaveText("Step 1 of 3");
    await expect(plank.getByTestId("timer-display")).toHaveText("0:45");
    await expect(page.locator(".plan-ex", { hasText: "Weighted crunch" }).locator(".frame-count")).toHaveText("Step 1 of 3");
    await expect(page.locator(".plan-ex", { hasText: "Goblet squat, pause" })).toContainText("3 sets");
    await expect(page.getByTestId("plan-disclaimer")).toHaveCount(0);
  });

  test("steps through the kettlebell swing on the level 2 plan", async ({ page }) => {
    await page.goto("/Fittrack/");
    await page.getByRole("tab", { name: "Workouts" }).click();
    await page.getByRole("button", { name: "Home plans" }).click();
    await page.getByRole("button", { name: "Level 2", exact: true }).click();
    await page.getByRole("button", { name: "Open Level 2 strength" }).click();
    const swing = page.locator(".plan-ex", { hasText: "Kettlebell swing" });
    await expect(swing.locator(".frame-count")).toHaveText("Step 1 of 4");
    await expect(swing.locator(".frame-cue")).toContainText("Hike the bell");
    await expect(swing.locator("img")).toHaveAttribute("loading", "lazy");
    await expect(swing.locator("source")).toHaveAttribute("srcset", /kb-swing-1\.webp/);
    await swing.locator(".frame-nav").getByRole("button", { name: "Next step" }).click();
    await expect(swing.locator(".frame-count")).toHaveText("Step 2 of 4");
    await expect(swing.locator("img")).toHaveAttribute("src", /kb-swing-2\.jpg/);
    await swing.locator(".frame-dot").nth(3).click();
    await expect(swing.locator(".frame-count")).toHaveText("Step 4 of 4");
    await expect(page.locator(".plan-ex", { hasText: "Dumbbell step-up" }).locator(".frame-count")).toHaveText("Step 1 of 3");
    await expect(page.locator(".plan-ex", { hasText: "Seated dumbbell raise" }).locator(".frame-count")).toHaveText("Step 1 of 3");
    await expect(page.locator(".plan-ex", { hasText: "Single-arm dumbbell bench press" }).locator(".frame-count")).toHaveText(
      "Step 1 of 3"
    );
  });

  test("scores a packaged food from its ingredient list", async ({ page }) => {
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByTestId("manual-toggle").click();
    await page.locator("#food-name").fill("Packaged bar");
    await page.locator("#food-cal").fill("200");
    await page.locator("#food-pro").fill("5");
    await page.locator("#food-ingredients").fill("oats, sugar, soybean oil, sucralose, red 40, natural flavor, salt, soy lecithin");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.getByRole("button", { name: "Edit Packaged bar" }).click();
    await page.getByRole("button", { name: /Grade .+ for Packaged bar/ }).click();
    const explain = page.getByTestId("grade-explain");
    await expect(explain).toContainText("seed oil");
    await expect(explain).toContainText("additives");
    await expect(explain).toContainText("added sugars");
    await expect(explain).toContainText("Ingredient list has");
  });

  test("shows the backup reminder and round-trips a file", async ({ page }) => {
    await page.goto("/Fittrack/");
    await page.getByRole("tab", { name: "Settings" }).click();
    await expect(page.getByTestId("backup-status")).toContainText("Last backup: never");
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export backup" }).click();
    const download = await downloadPromise;
    await expect(page.getByTestId("backup-status")).toContainText("Last backup:");
    await expect(page.getByTestId("backup-status")).not.toContainText("never");
    const tmp = path.join(SCREEN_DIR, "..", "test-results", "backup-round.json");
    await download.saveAs(tmp);
    const exported = JSON.parse(fs.readFileSync(tmp, "utf8"));
    exported.settings.calorieGoal = 1999;
    const importPath = path.join(SCREEN_DIR, "..", "test-results", "backup-round-in.json");
    fs.writeFileSync(importPath, JSON.stringify(exported));
    page.once("dialog", (dialog) => dialog.accept());
    await page.locator("#import-file").setInputFiles(importPath);
    await expect(page.locator("#goal-cal")).toHaveValue("1999");
  });

  test("searches club foods first, then mocked USDA and Open Food Facts", async ({ page }) => {
    await page.route("**/api.nal.usda.gov/**", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          foods: [
            {
              fdcId: 173944,
              description: "Banana chips, branded test",
              dataType: "SR Legacy",
              foodNutrients: [
                { nutrientName: "Energy", unitName: "KCAL", value: 89 },
                { nutrientName: "Protein", unitName: "G", value: 1.09 },
                { nutrientName: "Total lipid (fat)", unitName: "G", value: 0.33 },
              ],
              servingSize: 100,
              servingSizeUnit: "g",
            },
          ],
        }),
      });
    });
    await page.route("**/world.openfoodfacts.org/**", async (route) => {
      const url = route.request().url();
      if (url.includes("/product/")) {
        await route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({
            status: 1,
            product: {
              code: "850064303056",
              product_name: "Chocolate Chip Cookie Dough",
              brands: "David",
              serving_size: "1 bar (62 g)",
              serving_quantity: 62,
              ingredients_text: "milk protein isolate, collagen, whey protein concentrate, sucralose",
              nutriments: { "energy-kcal_serving": 150, proteins_serving: 28, fat_serving: 2 },
            },
          }),
        });
        return;
      }
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          products: [
            {
              code: "850064303056",
              product_name: "Chocolate Chip Cookie Dough",
              brands: "David",
              serving_size: "1 bar (62 g)",
              serving_quantity: 62,
              ingredients_text: "milk protein isolate, collagen, sucralose",
              nutriments: { "energy-kcal_serving": 150, proteins_serving: 28 },
            },
          ],
        }),
      });
    });

    await page.goto("/Fittrack/");
    await page.getByRole("tab", { name: "Settings" }).click();
    await expect(page.getByTestId("usda-key-card")).toContainText("api.data.gov/signup");
    await page.locator("#usda-key").fill("TEST_KEY");

    await page.getByRole("tab", { name: "Today" }).click();
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByTestId("search-filters").click();
    await page.locator("#food-store").selectOption("costco");
    await page.locator("#food-search").fill("david blueberry");
    const club = page.getByTestId("search-results");
    await expect(club).toContainText("David Protein Bar, Blueberry Pie");
    await expect(club).toContainText("150");
    await expect(club.getByTestId("grade-pill").first()).toBeVisible();
    await club.locator(".hit-row", { hasText: "David Protein Bar, Blueberry Pie" }).getByRole("button", { name: "Details" }).click();
    const detail = page.getByTestId("club-detail");
    await expect(detail).toContainText("28");
    await expect(detail).toContainText("maltitol");
    await expect(detail).toContainText("not listed");
    await expect(detail.getByTestId("grade-explain")).toBeVisible();
    await page.locator("#food-search").fill("rotisserie chicken");
    await expect(page.getByTestId("search-results")).toContainText("Seasoned Rotisserie Chicken");
    await page.getByTestId("search-results").locator(".hit-row", { hasText: "Seasoned Rotisserie Chicken" }).getByRole("button", { name: "Details" }).click();
    await expect(page.getByTestId("club-detail")).toContainText("sodium phosphate");
    await page.locator("#food-store").selectOption("sams");
    await expect(page.getByTestId("search-results")).toContainText("Member");
    await page.locator("#food-store").selectOption("");
    await page.locator("#food-search").fill("banana");
    await expect(page.getByTestId("usda-live-results")).toContainText("Banana chips, branded test");
    await expect(page.getByTestId("usda-live-results")).toContainText("USDA");
    await page.getByTestId("barcode-toggle").click();
    await page.locator("#food-barcode").fill("850064303056");
    await page.getByRole("button", { name: "Look up" }).click();
    await expect(page.locator("#food-name")).toHaveValue(/David/);
    await expect(page.locator("#food-cal")).toHaveValue("150");
  });

  test("normalizes UPC-A and EAN-13 codes", async ({ page }) => {
    await page.goto("/Fittrack/");
    const result = await page.evaluate(() => {
      const api = window.FitTrackBarcode;
      return {
        fromEan: api.variants("0078742118192"),
        fromUpc: api.variants("078742118192"),
        fromGtin: api.variants("00029000002159"),
        eggBeaters: api.variants("029000002159"),
        tooShort: api.variants("12345"),
      };
    });
    expect(result.fromEan).toContain("078742118192");
    expect(result.fromUpc).toContain("0078742118192");
    expect(result.fromUpc).toContain("00078742118192");
    expect(result.fromGtin).toContain("029000002159");
    expect(result.eggBeaters).toContain("00029000002159");
    expect(result.tooShort).toEqual([]);
  });

  test("asks USDA for the 14-digit code when the shorter form misses", async ({ page }) => {
    const queries = [];
    await page.route("**/world.openfoodfacts.org/**", async (route) => {
      await route.fulfill({ contentType: "application/json", body: JSON.stringify({ status: 0 }) });
    });
    await page.route("**/api.nal.usda.gov/**", async (route) => {
      const url = new URL(route.request().url());
      const query = url.searchParams.get("query") || "";
      queries.push(query);
      const hit =
        query === "00011111111117"
          ? {
              fdcId: 1,
              description: "Plain Egg Whites",
              brandName: "Store Brand",
              gtinUpc: "00011111111117",
              servingSize: 46,
              servingSizeUnit: "g",
              householdServingFullText: "3 Tbsp",
              labelNutrients: { calories: { value: 25 }, protein: { value: 5 } },
            }
          : null;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ foods: hit ? [hit] : [] }),
      });
    });
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByTestId("barcode-toggle").click();
    await page.locator("#food-barcode").fill("011111111117");
    await page.getByRole("button", { name: "Look up" }).click();
    await expect(page.locator("#food-name")).toHaveValue("Store Brand Plain Egg Whites");
    await expect(page.locator("#food-cal")).toHaveValue("25");
    expect(queries).toContain("00011111111117");
  });

  test("reads a barcode photo and resolves Great Value egg whites", async ({ page }) => {
    await page.addInitScript(() => {
      window.FitTrackDecodeImage = async () => "0078742118192";
    });
    await page.route("**/world.openfoodfacts.org/**", async (route) => {
      await route.fulfill({ contentType: "application/json", body: JSON.stringify({ status: 0 }) });
    });
    await page.route("**/api.nal.usda.gov/**", async (route) => {
      await route.fulfill({ contentType: "application/json", body: JSON.stringify({ foods: [] }) });
    });
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.locator("#barcode-photo").setInputFiles({
      name: "barcode.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
        "base64"
      ),
    });
    await expect(page.locator("#food-name")).toHaveValue(/Great Value/);
    await expect(page.locator("#food-cal")).toHaveValue("25");
    await expect(page.getByTestId("barcode-status")).toContainText("saved on this device");
    await expect(page.getByTestId("barcode-debug")).toContainText("0078742118192");

    await page.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const err = new Error("denied");
        err.name = "NotAllowedError";
        throw err;
      };
    });
    await page.getByRole("button", { name: "Scan barcode" }).click();
    await expect(page.getByTestId("scan-status")).toContainText("permission was denied");
  });

  test("shows today's Return to Strength session and keeps the done check", async ({ page }) => {
    // Week 1 Tuesday is the session this test checks on the Today card.
    await page.clock.install({ time: new Date("2026-12-15T18:00:00Z") });
    await page.goto("/Fittrack/");
    const plan = page.getByTestId("return-plan");
    await expect(plan).toContainText("Week 1");
    await expect(plan).toContainText("Recumbent bike");
    await expect(plan).toContainText("Half-kneeling hip flexor stretch");
    await expect(plan).toContainText("Figure-4 stretch");
    await expect(page.getByTestId("protein-left")).toContainText(/protein still left today/);
    await expect(page.getByTestId("macro-totals")).toContainText("Carbs");
    await plan.locator('[data-act="plan-done"]').check();
    await page.reload();
    await expect(page.getByTestId("return-plan").locator('[data-act="plan-done"]')).toBeChecked();

    await page.getByRole("tab", { name: "Workouts" }).click();
    await page.getByTestId("open-return").click();
    await expect(page.getByRole("button", { name: /Mon · Strength A/ }).first()).toBeVisible();
    await expect(page.locator("body")).toContainText("Christmas Day");
    await page.getByRole("button", { name: /2026-12-14/ }).click();
    await expect(page.getByTestId("return-day")).toContainText("Monday · Strength A · Lower body");
    await expect(page.locator(".plan-ex").first()).toContainText("Goblet squat");
    await expect(page.locator(".plan-ex").first()).toContainText("2 × 8");
    await expect(page.locator(".plan-ex").first()).toContainText("RPE 5, heels down");
    await page.getByRole("button", { name: "Back to the plan" }).click();
    await page.getByRole("button", { name: /2026-12-15/ }).click();
    const bike = page.locator(".plan-ex", { hasText: "Recumbent bike" });
    await expect(bike.getByTestId("exercise-timer")).toContainText("20:00");
  });

  test("saves an unknown barcode and finds every form of that code", async ({ page }) => {
    await page.route("**/world.openfoodfacts.org/**", async (route) => {
      await route.fulfill({ contentType: "application/json", body: JSON.stringify({ status: 0 }) });
    });
    await page.route("**/api.nal.usda.gov/**", async (route) => {
      await route.fulfill({ contentType: "application/json", body: JSON.stringify({ foods: [] }) });
    });
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByTestId("barcode-toggle").click();
    await page.locator("#food-barcode").fill("011111111117");
    await page.getByRole("button", { name: "Look up" }).click();
    await expect(page.getByTestId("add-from-label")).toBeVisible();
    await page.getByTestId("add-from-label").click();
    await page.locator('form#label-form input[name="name"]').fill("Corner store egg whites");
    await page.locator('form#label-form input[name="serving"]').fill("3 Tbsp (46 g)");
    await page.locator('form#label-form input[name="calories"]').fill("50");
    await page.locator('form#label-form input[name="protein"]').fill("6");
    await page.locator('form#label-form input[name="carb"]').fill("1");
    await page.locator('form#label-form input[name="fat"]').fill("0");
    await page.locator('form#label-form input[name="fiber"]').fill("0");
    await page.locator('form#label-form textarea[name="ingredients"]').fill("egg whites");
    await page.getByRole("button", { name: "Save label" }).click();
    await expect(page.locator("#food-name")).toHaveValue("Corner store egg whites");
    await expect(page.locator("#food-cal")).toHaveValue("50");
    await page.getByRole("button", { name: "Cancel" }).click();

    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByTestId("barcode-toggle").click();
    await page.locator("#food-barcode").fill("00011111111117");
    await page.getByRole("button", { name: "Look up" }).click();
    await expect(page.locator("#food-name")).toHaveValue("Corner store egg whites");
    await expect(page.getByTestId("barcode-status")).toContainText("saved on this device");
    await page.getByRole("button", { name: "Cancel" }).click();

    await page.getByRole("tab", { name: "Settings" }).click();
    await expect(page.getByTestId("label-foods")).toContainText("Corner store egg whites");
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Delete Corner store egg whites" }).click();
    await expect(page.getByTestId("label-foods")).toHaveCount(0);
  });

  test("copies yesterday and repeats one meal onto today", async ({ page }) => {
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "Previous day" }).click();
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByTestId("manual-toggle").click();
    await page.locator("#food-name").fill("Yesterday oats");
    await page.locator("#food-cal").fill("180");
    await page.locator("#food-pro").fill("6");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.getByRole("button", { name: "Next day" }).click();
    await page.getByTestId("copy-yesterday").click();
    await expect(page.getByTestId("food-list")).toContainText("Yesterday oats");
    await page.getByRole("button", { name: "Repeat" }).click();
    await expect(page.getByTestId("food-list").locator(".food-row")).toHaveCount(2);
  });

  test("estimates targets only after they are saved, and hints the next rep", async ({ page }) => {
    const today = dateKey();
    const days = {};
    const weights = {};
    const workouts = [
      {
        id: "w-easy",
        date: addDays(today, -2),
        rpe: "right",
        notes: "Strength",
        createdAt: 1,
        updatedAt: 1,
        exercises: [
          {
            id: "ex-goblet",
            name: "Goblet squat",
            target: "3 × 6–8",
            sets: [{ id: "set-goblet", reps: 6, weight: 25 }],
          },
        ],
      },
    ];
    for (let i = 20; i >= 0; i--) {
      const key = addDays(today, -i);
      days[key] = { foods: [{ id: "f" + i, name: "Oats", calories: 2000 + i, protein: 140, createdAt: 1 }] };
      weights[key] = { lb: 190 - (20 - i) * 0.2, note: "", updatedAt: 1 };
    }
    await page.addInitScript((payload) => localStorage.setItem("fittrack-v1", JSON.stringify(payload)), {
      version: 1,
      settings: { calorieGoal: 2200, proteinGoal: 160 },
      days,
      favorites: [],
      recents: [],
      exerciseNames: ["Goblet squat"],
      workouts,
      weights,
    });
    await page.goto("/Fittrack/");
    await page.getByRole("tab", { name: "Weight" }).click();
    const card = page.getByTestId("target-estimate");
    await expect(card).toContainText("Estimate only");
    await expect(page.locator("#goal-cal")).toHaveCount(0);
    const suggested = Number(await page.locator("#est-cal").inputValue());
    await page.locator("#est-cal").fill(String(suggested + 30));
    await page.getByRole("button", { name: "Save these targets" }).click();
    await page.getByRole("tab", { name: "Settings" }).click();
    await expect(page.locator("#goal-cal")).toHaveValue(String(suggested + 30));

    await page.getByRole("tab", { name: "Workouts" }).click();
    await page.getByRole("button", { name: "Start workout" }).click();
    await page.locator("#start-wo-form").getByRole("button", { name: "Start" }).click();
    await page.getByRole("button", { name: "+ Add exercise" }).click();
    await page.locator("#ex-name").fill("Goblet squat");
    await page.locator("#ex-form").getByRole("button", { name: "Add" }).click();
    await expect(page.getByTestId("overload-hint")).toContainText("Estimate");
    await expect(page.getByTestId("overload-hint")).toContainText("7 reps");
    await expect(page.getByTestId("pr-line")).toContainText("25");
    await page.getByRole("button", { name: "+ Add set" }).click();
    await expect(page.getByTestId("rest-timer").getByRole("button", { name: "Pause" })).toBeVisible();
  });

  test("restores a daily snapshot and exports a CSV", async ({ page }) => {
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByTestId("manual-toggle").click();
    await page.locator("#food-name").fill("Snapshot oats");
    await page.locator("#food-cal").fill("150");
    await page.locator("#food-pro").fill("5");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.getByRole("tab", { name: "Settings" }).click();
    await expect(page.getByTestId("snapshot-list")).toContainText("Daily snapshot", { timeout: 8000 });
    await page.getByRole("tab", { name: "Today" }).click();
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Delete Snapshot oats" }).click();
    await expect(page.getByTestId("food-empty")).toBeVisible();
    await page.getByRole("tab", { name: "Settings" }).click();
    await expect(page.getByTestId("snapshot-list")).toContainText("Before a later save");
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Restore" }).first().click();
    await page.getByRole("tab", { name: "Today" }).click();
    await expect(page.getByTestId("food-list")).toContainText("Snapshot oats");

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("tab", { name: "Settings" }).click();
    await page.getByTestId("export-csv").click();
    const download = await downloadPromise;
    const tmp = path.join(SCREEN_DIR, "..", "test-results", "log.csv");
    fs.mkdirSync(path.dirname(tmp), { recursive: true });
    await download.saveAs(tmp);
    const csv = fs.readFileSync(tmp, "utf8");
    expect(csv).toContain("Snapshot oats");
    expect(csv).toContain("kind,date,name");
  });

  test("finds the Costco Gold Standard whey bag offline from the label UPC", async ({ page }) => {
    await page.route("**/world.openfoodfacts.org/**", async (route) => {
      await route.fulfill({ contentType: "application/json", body: JSON.stringify({ status: 0 }) });
    });
    await page.route("**/api.nal.usda.gov/**", async (route) => {
      await route.fulfill({ contentType: "application/json", body: JSON.stringify({ foods: [] }) });
    });
    await page.goto("/Fittrack/");
    await page.evaluate(() => {
      Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
    });
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByTestId("barcode-toggle").click();
    await page.locator("#food-barcode").fill("748927059113");
    await page.getByRole("button", { name: "Look up" }).click();
    await expect(page.locator("#food-name")).toHaveValue(/Extreme Milk Chocolate/);
    await expect(page.locator("#food-cal")).toHaveValue("120");
    await expect(page.locator("#food-pro")).toHaveValue("24");
    await expect(page.getByTestId("barcode-status")).toContainText("saved on this device");
    await expect(page.locator("#food-ingredients")).toHaveValue(/Whey Protein Isolate/);

    await page.locator("#food-barcode").fill("0748927059113");
    await page.getByRole("button", { name: "Look up" }).click();
    await expect(page.locator("#food-name")).toHaveValue(/Extreme Milk Chocolate/);
    await expect(page.locator("#food-cal")).toHaveValue("120");

    await page.locator("#food-barcode").fill("00748927059113");
    await page.getByRole("button", { name: "Look up" }).click();
    await expect(page.locator("#food-name")).toHaveValue(/Extreme Milk Chocolate/);
    await expect(page.locator("#food-pro")).toHaveValue("24");
  });

  test("finds Michelob Ultra and recalculates an old fashioned", async ({ page }) => {
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByTestId("drinks-filter").click();
    await expect(page.getByTestId("search-results")).toContainText("Michelob Ultra");
    await expect(page.getByTestId("search-results")).toContainText("95");
    await page.locator("#food-search").fill("ultra");
    await expect(page.getByTestId("search-results").locator(".food-hit").first()).toContainText("Michelob Ultra");
    await page.locator("#food-search").fill("miller lite");
    await expect(page.getByTestId("search-results")).toContainText("Miller Lite");
    await page.locator("#food-search").fill("old fashioned");
    await expect(page.getByTestId("search-results").locator(".food-hit").first()).toContainText("My Old Fashioned");
    await page.getByTestId("search-results").locator(".food-hit").first().click();
    await expect(page.locator("#food-cal")).toHaveValue("209");
    await expect(page.getByTestId("drink-breakdown")).toContainText("calculated from your recipe");
    await expect(page.getByTestId("drink-breakdown")).toContainText("9.5 g sugar");
    await expect(page.getByTestId("drink-breakdown")).toContainText("90 proof");
    await page.getByRole("button", { name: "Fresh" }).click();
    await expect(page.locator("#food-cal")).toHaveValue("203");
    await page.getByRole("button", { name: "Jarred" }).click();
    await expect(page.locator("#food-cal")).toHaveValue("209");
    await page.getByTestId("save-recipe").click();
    await expect(page.getByTestId("search-results")).toContainText("My Old Fashioned");
    await expect(page.getByTestId("search-results")).toContainText("209");
    await page.locator("#food-search").fill("buffalo trace");
    await expect(page.getByTestId("search-results").locator(".food-hit").first()).toContainText("My Old Fashioned");
    await page.locator("#food-search").fill("bar-style");
    await page.getByTestId("search-results").locator(".food-hit", { hasText: "Bar-style" }).click();
    await expect(page.locator("#food-cal")).toHaveValue("269");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByTestId("drinks-today")).toHaveCount(0);
    await expect(page.getByTestId("food-list")).toContainText("Bar-style Old Fashioned");
    await expect(page.getByTestId("food-list")).toContainText("269 cal");
    await expect(page.getByTestId("quick-add")).toContainText("My Old Fashioned");
  });

  test("matches typos, plurals, and restaurant punctuation in one list", async ({ page }) => {
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.locator("#food-search").fill("egg whites");
    await expect(page.getByTestId("search-results")).toContainText(/white/i);
    await page.locator("#food-search").fill("chiken");
    await expect(page.getByTestId("search-results")).toContainText(/chicken/i);
    await page.locator("#food-search").fill("culvers");
    await expect(page.getByTestId("search-results")).toContainText("Culver's");
    await page.locator("#food-search").fill("braums");
    await expect(page.getByTestId("search-results")).toContainText("Braum's");
    await page.locator("#food-search").fill("egg");
    await expect(page.getByTestId("search-results")).not.toContainText(/eggnog/i);
  });

  test("opens the portion sheet in view and adds egg whites in ounces", async ({ page }) => {
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.locator("#food-search").fill("scrambled egg");
    await page.getByTestId("search-results").getByRole("button", { name: /Egg omelet or scrambled egg, no added fat/ }).click();
    const portion = page.getByTestId("portion-panel");
    await expect(portion).toBeVisible();
    const box = await portion.boundingBox();
    expect(box.y).toBeLessThan(700);
    await page.locator("#food-unit").selectOption("oz");
    await expect(page.locator("#food-cal")).not.toHaveValue("");
    await page.locator("#food-unit").selectOption("g");
    await page.locator("#food-servings").fill("100");
    await expect(page.locator("#food-cal")).not.toHaveValue("");
    await page.getByTestId("add-in").click();
    await page.locator("#food-search").fill("egg white raw");
    await page.getByTestId("search-results").getByRole("button", { name: /white only, raw/i }).click();
    await page.locator("#food-unit").selectOption("oz");
    await page.locator("#food-servings").fill("3");
    await expect(page.getByTestId("addin-total")).toContainText("cal");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByTestId("food-list")).toContainText(/egg/i);
  });

  test("recalculates a bacon cheeseburger from single to double", async ({ page }) => {
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.locator("#food-search").fill("bacon cheeseburger");
    await page.getByTestId("search-results").getByRole("button", { name: /Bacon cheeseburger/ }).click();
    await expect(page.getByTestId("template-panel")).toContainText("Estimated from USDA components");
    const single = Number(await page.locator("#food-cal").inputValue());
    await page.getByRole("button", { name: "Double" }).click();
    const doubled = Number(await page.locator("#food-cal").inputValue());
    expect(doubled).toBeGreaterThan(single);
    await expect(page.locator("#food-pro")).not.toHaveValue("0");
  });

  test("edits food and workouts on a past day without changing today", async ({ page }) => {
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByTestId("manual-toggle").click();
    await page.locator("#food-name").fill("Today oats");
    await page.locator("#food-cal").fill("180");
    await page.locator("#food-pro").fill("6");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.getByRole("button", { name: "Previous day" }).click();
    await expect(page.getByTestId("date-title")).toHaveText("Yesterday");
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.getByTestId("manual-toggle").click();
    await page.locator("#food-name").fill("Past eggs");
    await page.locator("#food-cal").fill("140");
    await page.locator("#food-pro").fill("12");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByTestId("food-list")).toContainText("Past eggs");
    await page.getByRole("button", { name: "Edit Past eggs" }).click();
    await page.locator("#food-cal").fill("150");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByTestId("food-list")).toContainText("150 cal");
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Delete Past eggs" }).click();
    await expect(page.getByTestId("food-empty")).toBeVisible();
    await page.getByRole("button", { name: "Add workout" }).click();
    await expect(page.getByRole("button", { name: "+ Add exercise" })).toBeVisible();
    await page.getByRole("tab", { name: "Today" }).click();
    await expect(page.getByTestId("day-workouts")).toContainText("Workout");
    await page.getByTestId("day-workouts").getByRole("button", { name: /Workout/ }).click();
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Delete workout" }).click();
    await page.getByRole("tab", { name: "Today" }).click();
    await expect(page.getByTestId("day-workouts")).toContainText("No workout");
    await page.getByRole("button", { name: "Today", exact: true }).last().click();
    await expect(page.getByTestId("date-title")).toHaveText("Today");
    await expect(page.getByTestId("food-list")).toContainText("Today oats");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("fittrack-v1")));
    expect(saved.days).toBeTruthy();
  });

  test("finds Bricktown and local estimates and drops Panera and Chipotle", async ({ page }) => {
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "+ Add food" }).click();
    await page.locator("#food-search").fill("bricktown burger");
    await expect(page.getByTestId("search-results")).toContainText("Bricktown Brewery");
    await expect(page.getByTestId("search-results")).toContainText("870");
    await page.locator("#food-search").fill("fried catfish");
    await expect(page.getByTestId("search-results")).toContainText("Flat Creek");
    await expect(page.getByTestId("search-results")).toContainText("Estimate");
    await page.locator("#food-search").fill("12 oz ribeye");
    await expect(page.getByTestId("search-results")).toContainText("Big Whiskey");
    await page.locator("#food-search").fill("reuben");
    await expect(page.getByTestId("search-results")).toContainText("Cafe B-29");
    await page.locator("#food-search").fill("social fries");
    await expect(page.getByTestId("search-results")).toContainText("Social BTB");
    await page.getByTestId("search-filters").click();
    await expect(page.locator("#food-place")).not.toContainText("Panera");
    await expect(page.locator("#food-place")).not.toContainText("Chipotle");
  });

  test("starts a previous day's Return to Strength session on that date", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-19T18:00:00Z") });
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "Previous day" }).click();
    await expect(page.getByTestId("date-title")).toHaveText("Yesterday");
    await expect(page.getByTestId("return-session")).toContainText("Friday · Strength C");
    await page.getByRole("button", { name: "Start this session" }).click();
    await expect(page.getByRole("heading", { name: "Workout" })).toBeVisible();
    await expect(page.locator("#wo-date")).toHaveValue("2026-12-18");
    await expect(page.getByTestId("exercise-list")).toContainText("Goblet squat");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("fittrack-v1")));
    expect(saved.workouts).toHaveLength(1);
    expect(saved.workouts[0].date).toBe("2026-12-18");
  });

  test("does a missed previous-day workout today without changing the past date", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-19T18:00:00Z") });
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "Previous day" }).click();
    await page.getByTestId("do-today").click();
    await expect(page.getByRole("heading", { name: "Workout" })).toBeVisible();
    await expect(page.locator("#wo-date")).toHaveValue("2026-12-19");
    await expect(page.locator("#wo-notes")).toHaveValue(/Friday · Strength C/);
    await expect(page.getByTestId("exercise-list")).toContainText("Romanian deadlift");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("fittrack-v1")));
    expect(saved.workouts).toHaveLength(1);
    expect(saved.workouts[0].date).toBe("2026-12-19");
    expect(saved.workouts[0].caughtUpFrom).toBe("2026-12-18");
    expect(saved.days["2026-12-18"]).toBeFalsy();
  });

  test("offers today's missed-workout shortcut and starts that session today", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-19T18:00:00Z") });
    await page.goto("/Fittrack/");
    const shortcut = page.getByTestId("missed-workout");
    await expect(shortcut).toContainText("Missed Fri · Strength C · Full body? Do it today");
    await shortcut.click();
    await expect(page.getByRole("heading", { name: "Workout" })).toBeVisible();
    await expect(page.locator("#wo-date")).toHaveValue("2026-12-19");
    await expect(page.getByTestId("exercise-list")).toContainText("Goblet squat");
    await page.getByRole("tab", { name: "Today" }).click();
    await expect(page.getByTestId("date-title")).toHaveText("Today");
    await expect(page.getByTestId("missed-workout")).toHaveCount(0);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("fittrack-v1")));
    expect(saved.workouts[0].date).toBe("2026-12-19");
    expect(saved.workouts[0].caughtUpFrom).toBe("2026-12-18");
  });

  test("keeps workout inputs blank and the layout stable while typing", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-19T18:00:00Z") });
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "Previous day" }).click();
    await page.getByRole("button", { name: "Start this session" }).click();
    const firstExercise = page.locator(".ex-card").first();
    await expect(firstExercise).toBeVisible();
    const box = await firstExercise.boundingBox();
    expect(box.y).toBeLessThan(280);
    await expect(page.locator('input[data-act="set-weight"]').first()).toHaveValue("");
    await expect(page.getByRole("button", { name: "Show demo" }).first()).toBeVisible();
    await expect(page.locator(".ex-card").first().locator("[data-testid='exercise-demo']")).toBeHidden();
    const weight = page.locator('input[data-act="set-weight"]').first();
    await weight.click();
    await expect(page.locator("body")).toHaveClass(/keyboard-open/);
    await weight.fill("35");
    await expect(weight).toHaveValue("35");
    await weight.blur();
    await expect(page.locator("body")).not.toHaveClass(/keyboard-open/);
    await expect(page.locator("#app")).toBeVisible();
  });

  test("resumes an unfinished workout from Today and Workouts", async ({ page }) => {
    await page.goto("/Fittrack/");
    await page.getByRole("tab", { name: "Workouts" }).click();
    await page.getByRole("button", { name: "Start workout" }).click();
    await page.locator("#start-wo-form").getByRole("button", { name: "Start" }).click();
    await page.getByRole("button", { name: "+ Add exercise" }).click();
    await page.locator("#ex-name").fill("Bench press");
    await page.locator("#ex-form").getByRole("button", { name: "Add" }).click();
    await page.locator('input[data-act="set-weight"]').first().fill("95");
    await page.locator('input[data-act="set-weight"]').first().blur();
    await page.getByRole("button", { name: "Back to workouts" }).click();
    await expect(page.getByTestId("resume-banner")).toBeVisible();
    await expect(page.getByTestId("workout-list")).toContainText("In progress");
    await page.getByRole("tab", { name: "Today" }).click();
    await expect(page.getByTestId("resume-banner")).toBeVisible();
    await page.getByTestId("resume-banner").getByRole("button", { name: "Resume" }).click();
    await expect(page.locator('input[data-act="set-weight"]').first()).toHaveValue("95");
    const active = await page.evaluate(() => localStorage.getItem("fittrack-active-workout"));
    expect(active).toBeTruthy();
  });

  test("finishes a workout and treats legacy workouts as completed", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-18T18:00:00Z") });
    await page.goto("/Fittrack/");
    await page.getByRole("button", { name: "Start this session" }).click();
    await page.getByTestId("finish-workout").click();
    await expect(page.getByTestId("date-title")).toHaveText("Today");
    await expect(page.getByTestId("resume-banner")).toHaveCount(0);
    await expect(page.getByTestId("return-plan")).toContainText("Done for this date");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("fittrack-v1")));
    expect(saved.workouts[0].completed).toBe(true);
    expect(saved.workouts[0].completedAt).toBeTruthy();

    await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem("fittrack-v1"));
      data.workouts = [{ id: "legacy-wo", date: "2026-12-17", notes: "Legacy session", exercises: [], createdAt: 1, updatedAt: 1 }];
      localStorage.setItem("fittrack-v1", JSON.stringify(data));
      localStorage.removeItem("fittrack-active-workout");
    });
    await page.reload();
    await page.getByRole("tab", { name: "Workouts" }).click();
    await expect(page.getByTestId("workout-list")).toContainText("Legacy session");
    await expect(page.getByTestId("workout-list")).not.toContainText("In progress");
    await expect(page.getByTestId("resume-banner")).toHaveCount(0);
  });
});
