import { expect, type JSHandle, type Locator, type Page } from "@playwright/test";
import { test } from "./hydration";
import { seed } from "../lib/seed";
import { arrangePublicRooms } from "../lib/portfolio-presentation";
import { publicSnapshot } from "../lib/publication";

const rooms = arrangePublicRooms(publicSnapshot(seed));

const transitionTimeout = 5_000;
type RoomTransition = { room: string | null; phase: string | null };

function roomTitle(slug: string) {
  const room = rooms.find(room => room.slug === slug);
  if (!room) throw new Error(`No seeded room for #${slug}`);
  return room.title;
}

async function checkPortfolioBrand(page: Page) {
  await expect(page).toHaveTitle(/\S/);
  await expect(page).not.toHaveTitle(/\bdimension\b/i);
  await expect(page.locator("body")).not.toContainText(/\bdimension\b/i, { useInnerText: true });
  await expect(page.getByRole("link", { name: /\bdimension\b/i })).toHaveCount(0);
}

async function requireWebGL(page: Page) {
  const supported = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  });
  test.skip(!supported, "This browser cannot initialize WebGL 2");
}

async function openMotionExhibition(page: Page, reducedMotion: "reduce" | "no-preference" = "no-preference") {
  await page.emulateMedia({ reducedMotion });
  await page.addInitScript(() => localStorage.setItem("dimension-gallery", "light"));
  await page.goto("/");
  await requireWebGL(page);
  const exhibition = page.getByRole("region", { name: "3D exhibition", exact: true });
  await expect(exhibition).toHaveAttribute("data-scene", "ready", { timeout: 15_000 });
  await expect(exhibition).toHaveAttribute("data-room", rooms[0].slug);
  await expect(exhibition).toHaveAttribute("data-transition", "idle");
  await expect(exhibition.locator(".gallery-viewport")).toHaveAttribute("data-rendered-room", rooms[0].slug);
  return exhibition;
}

function observeRoomTransitions(exhibition: Locator) {
  return exhibition.evaluateHandle(element => {
    const history: RoomTransition[] = [];
    const observer = new MutationObserver(() => {
      history.push({ room: element.getAttribute("data-room"), phase: element.getAttribute("data-transition") });
    });
    observer.observe(element, { attributeFilter: ["data-room", "data-transition"] });
    return history;
  });
}

async function expectFinishedTransition(history: JSHandle<RoomTransition[]>, offset: number, destination: string) {
  await expect.poll(async () => {
    const phases = (await history.jsonValue()).slice(offset)
      .filter(entry => entry.room === destination).map(entry => entry.phase);
    const moving = phases.indexOf("moving");
    return moving >= 0 && phases.includes("idle", moving + 1);
  }, { timeout: transitionTimeout, message: `The camera reaches and settles in ${destination}` }).toBe(true);
}

async function swipeRoom(page: Page, direction = 1, target = ".scene") {
  const box = await page.locator(target).boundingBox();
  if (!box) throw new Error("The swipe surface is missing");
  const touch = await page.context().newCDPSession(page);
  try {
    for (const position of [.25, .1, -.1, -.25]) {
      await touch.send("Input.dispatchTouchEvent", {
        type: position === .25 ? "touchStart" : "touchMove",
        touchPoints: [{ x: box.x + box.width * (.5 + direction * position), y: box.y + box.height / 2 }]
      });
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } finally {
    await touch.detach();
  }
}

async function advanceRoom(page: Page) {
  if (page.viewportSize()!.width <= 767) await swipeRoom(page);
  else await page.getByRole("button", { name: "Next room", exact: true }).click();
}

test("homepage leads to a project case study",async({page})=>{
  await page.goto("/");
  await expect(page.getByRole("heading",{name:/Ideas deserve to exist/})).toBeVisible();
  await checkPortfolioBrand(page);
  await page.getByRole("link",{name:"View portfolio",exact:true}).click();
  await page.getByRole("searchbox",{name:"Search projects"}).fill("MQTT");
  await expect(page.getByRole("heading",{name:"Evenjo"})).toHaveCount(0);
  await page.getByRole("link",{name:/POLAR TWIN/}).click();
  await expect(page.getByRole("heading",{name:"POLAR TWIN"})).toBeVisible();
  await checkPortfolioBrand(page);
  await expect(page.getByText("Proposed: 3D station visualization and MQTT telemetry")).toBeVisible();
});
test("exhibition directory and deep linking work without motion",async({page},info)=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/#product");
  await expect(page.getByRole("heading",{name:roomTitle("product"),exact:true})).toBeVisible();
  await expect(page.locator(".exhibit-description")).toContainText("Evenjo brings the experience into one place");
  await advanceRoom(page);
  await expect(page).toHaveURL(/#intelligence$/);
  await expect(page.getByRole("heading",{name:roomTitle("intelligence"),exact:true})).toBeVisible();
  const mobile=info.project.name==="mobile";
  if(mobile)await page.getByLabel("Open menu").click();
  await page.getByRole("navigation",{name:mobile?"Mobile":"Main",exact:true}).getByRole("link",{name:"Projects",exact:true}).click();
  await expect(page).toHaveURL(/\/work$/);
});
test("drafts and Studio are unavailable to anonymous visitors",async({page,request})=>{
  await page.goto("/admin/projects");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await checkPortfolioBrand(page);
  expect((await request.get("/work/ipl-prediction")).status()).toBe(404);
  expect((await request.post("/api/contact",{data:{name:"Test"}})).status()).toBe(400);
});
test("published conventional routes load in the browser",async({page,request})=>{
  for(const route of ["work","about","skills","experience","education","achievements","lab","resume","contact","privacy"]){
    const response=await page.goto(`/${route}`);
    expect(response?.status(),route).toBe(200);
    await expect(page.getByRole("heading",{level:1})).toBeVisible();
    await checkPortfolioBrand(page);
  }
  for(const route of ["robots.txt","sitemap.xml"]){
    expect((await request.get(`/${route}`)).status(),route).toBe(200);
  }
});

test("Experience renders each role on the server and honors reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    document.addEventListener("animationstart", event => {
      if (event.target instanceof Element && event.target.closest('ol[aria-label="Work experience"]')) {
        performance.mark("experience-animation");
      }
    });
  });
  const response = await page.goto("/experience");
  if (!response) throw new Error("Missing Experience response");
  const companies = seed.experience.map(item => item.title);
  const initialHeadings = await page.evaluate(html => {
    const document = new DOMParser().parseFromString(html, "text/html");
    return Array.from(document.querySelectorAll('ol[aria-label="Work experience"] article h2'), element => element.textContent?.trim());
  }, await response.text());
  expect(initialHeadings).toEqual(companies);

  const timeline = page.getByRole("list", { name: "Work experience" });
  const entries = timeline.getByRole("listitem");
  await expect(timeline).toHaveAttribute("data-motion", "enabled");
  await expect(timeline.getByRole("heading", { level: 2 })).toHaveText(companies);
  for (const [index, item] of seed.experience.entries()) {
    const entry = entries.nth(index);
    await entry.scrollIntoViewIfNeeded();
    await expect(entry).toHaveAttribute("data-revealed", "true");
    await expect(entry).toContainText(item.description);
    if (item.link) await expect(entry.getByRole("link")).toHaveAttribute("href", item.link);
  }
  await expect.poll(() => page.evaluate(() => performance.getEntriesByName("experience-animation").length)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(entries.first()).toHaveAttribute("data-revealed", "true");
  await expect(timeline.getByRole("heading", { level: 2 })).toHaveText(companies);
  expect(await timeline.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  expect(await page.evaluate(() => performance.getEntriesByName("experience-animation").length)).toBe(0);
});

test("landing content and navigation fit the viewport",async({page},info)=>{
  await page.goto("/");
  async function checkFit(){
    const overflow=await page.evaluate(()=>({
      horizontal:document.documentElement.scrollWidth-window.innerWidth,
      vertical:document.documentElement.scrollHeight-window.innerHeight,
    }));
    expect(overflow.horizontal).toBeLessThanOrEqual(0);
    expect(overflow.vertical).toBeLessThanOrEqual(0);
    await expect(page.getByRole("link",{name:"View portfolio",exact:true})).toBeInViewport({ratio:1});
    await expect(page.getByText("Open to opportunities",{exact:true})).toBeInViewport({ratio:1});
    if (info.project.name === "mobile") {
      await expect(page.locator(".hud-controls")).toBeHidden();
      await expect(page.getByLabel("Rendering quality")).toBeHidden();
    } else await expect(page.getByRole("button",{name:"Next room",exact:true})).toBeInViewport({ratio:1});
    await expect(page.getByRole("navigation",{name:"Footer"}).getByRole("link",{name:"Studio"})).toBeInViewport({ratio:1});
    await expect(page.getByText("Live 3D exhibition",{exact:true})).toHaveCount(0);
  }
  await checkFit();
  if(info.project.name==="mobile"){
    await page.setViewportSize({width:375,height:667});
    await checkFit();
    await page.getByLabel("Open menu").click();
    await page.getByRole("navigation",{name:"Mobile"}).getByRole("link",{name:"Experience"}).click();
    await expect(page.getByRole("heading",{level:1,name:"Experience"})).toBeVisible();
  }else{
    await page.getByRole("button",{name:"Switch appearance"}).click();
    await expect(page.locator(".site")).toHaveAttribute("data-mode","light");
  }
});
test("homepage opens in 3D and quality controls keep WebGL active",async({page})=>{
  await page.goto("/");
  await requireWebGL(page);
  const quality=page.getByLabel("Rendering quality");
  const canvas=page.locator(".scene canvas");
  await expect(canvas).toBeVisible();
  await expect.poll(()=>canvas.evaluate(element=>(element as HTMLCanvasElement).getContext("webgl2")!==null)).toBe(true);
  await expect(quality.getByRole("option",{name:/static/i})).toHaveCount(0);
  if (page.viewportSize()!.width <= 767) await expect(quality).toBeHidden();
  else await quality.selectOption("light");
  await advanceRoom(page);
  await expect(page.getByRole("heading",{name:roomTitle(rooms[1].slug),exact:true})).toBeVisible();
  await expect(canvas).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading",{name:roomTitle(rooms[1].slug),exact:true})).toBeVisible();
  await expect(quality).toHaveValue("light");
  await expect(page.getByRole("region",{name:"3D exhibition",exact:true})).toHaveAttribute("data-scene","ready");
});
test("room transitions settle throughout the exhibition and wrap to the entrance", async ({ page }, info) => {
  const exhibition = await openMotionExhibition(page);
  const history = await observeRoomTransitions(exhibition);
  for (const room of [...rooms.slice(1), rooms[0]]) {
    await test.step(`Reach ${room.title}`, async () => {
      const offset = await history.evaluate(entries => entries.length);
      await advanceRoom(page);
      await expectFinishedTransition(history, offset, room.slug);
      await expect(page).toHaveURL(new RegExp(`#${room.slug}$`));
      await expect(exhibition).toHaveAttribute("data-room", room.slug);
      await expect(exhibition).toHaveAttribute("data-transition", "idle");
      await expect(exhibition.locator(".gallery-viewport")).toHaveAttribute("data-rendered-room", room.slug);
      if (room !== rooms[0]) {
        await expect(exhibition.getByRole("heading", { name: room.title, exact: true })).toBeVisible();
      }
      if (info.project.name === "mobile") {
        const [art, copy] = await Promise.all([
          exhibition.locator(".scene canvas").boundingBox(),
          exhibition.locator(".exhibit-card").boundingBox()
        ]);
        if (!art || !copy) throw new Error("The room needs a visible 3D stage and text panel.");
        expect(art.height).toBeGreaterThanOrEqual(140);
        expect(art.y + art.height).toBeLessThanOrEqual(copy.y + 1);
        await expect(exhibition.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
      }
    });
  }
  await expect(exhibition).toHaveAttribute("data-scene", "ready");
  if (info.project.name === "mobile") {
    await test.step("Swipe left and right on the 3D stage", async () => {
      for (const [direction, destination] of [[1, rooms[1]], [-1, rooms[0]]] as const) {
        const offset = await history.evaluate(entries => entries.length);
        await swipeRoom(page, direction);
        await expectFinishedTransition(history, offset, destination.slug);
        await expect(exhibition.locator(".gallery-viewport")).toHaveAttribute("data-rendered-room", destination.slug);
      }
    });
  }
});

test("rapid room navigation reaches the last selected destination", async ({ page }) => {
  const exhibition = await openMotionExhibition(page);
  const history = await observeRoomTransitions(exhibition);
  const destinations = rooms.slice(1, 4);
  // Queue follow-up clicks as intermediate rooms begin moving, regardless of browser frame rate.
  await exhibition.evaluate((element, remaining) => {
    const next = element.querySelector<HTMLButtonElement>('button[aria-label="Next room"]');
    if (!next) throw new Error("The next room button is missing");
    const observer = new MutationObserver(() => {
      if (element.getAttribute("data-transition") !== "moving" || element.getAttribute("data-room") !== remaining[0]) return;
      remaining.shift();
      if (!remaining.length) observer.disconnect();
      if (window.matchMedia("(max-width: 767px)").matches) {
        element.querySelector(".exhibit-card")?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      } else next.click();
    });
    observer.observe(element, { attributeFilter: ["data-room", "data-transition"] });
  }, destinations.slice(0, -1).map(room => room.slug));
  await advanceRoom(page);
  const last = destinations[destinations.length - 1];
  await expectFinishedTransition(history, 0, last.slug);
  await expect(exhibition).toHaveAttribute("data-room", last.slug);
  await expect(exhibition).toHaveAttribute("data-transition", "idle");
  await expect(exhibition.locator(".gallery-viewport")).toHaveAttribute("data-rendered-room", last.slug);
  await expect(exhibition.getByRole("heading", { name: last.title, exact: true })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`#${last.slug}$`));
});

test("reduced motion skips camera travel but still opens the selected room in 3D", async ({ page }) => {
  const exhibition = await openMotionExhibition(page, "reduce");
  const history = await observeRoomTransitions(exhibition);
  const next = rooms[1];
  await advanceRoom(page);
  await expect(exhibition).toHaveAttribute("data-room", next.slug);
  await exhibition.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
  await expect(exhibition).toHaveAttribute("data-transition", "idle");
  await expect(exhibition.locator(".gallery-viewport")).toHaveAttribute("data-rendered-room", next.slug);
  await expect(exhibition.getByRole("heading", { name: next.title, exact: true })).toBeVisible();
  await expect(exhibition).toHaveAttribute("data-scene", "ready");
  expect((await history.jsonValue()).map(entry => entry.phase)).not.toContain("moving");
});

test("the public portfolio remains reachable when WebGL is unavailable",async({page})=>{
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype,"getContext",{
      value(this:HTMLCanvasElement,type:string,...args:unknown[]){
        if(type==="webgl2"||type==="webgl"||type==="experimental-webgl")return null;
        return Reflect.apply(original,this,[type,...args]);
      }
    });
  });
  await page.goto("/");
  await expect(page.getByText(/WebGL is unavailable/)).toBeVisible();
  await expect(page.locator(".scene canvas")).toHaveCount(0);
  await page.getByRole("link",{name:"View portfolio",exact:true}).click();
  await expect(page).toHaveURL(/\/work$/);
});
test("captures seeded homepage paint timings",async({page},info)=>{
  await page.addInitScript(()=>{
    const sample={lcp:null as number|null,cls:0};
    Object.assign(window,{dimensionMetrics:sample});
    new PerformanceObserver(list=>{
      const last=list.getEntries().at(-1);
      if(last)sample.lcp=last.startTime;
    }).observe({type:"largest-contentful-paint",buffered:true});
    new PerformanceObserver(list=>{
      for(const entry of list.getEntries() as (PerformanceEntry&{value:number;hadRecentInput:boolean})[]){
        if(!entry.hadRecentInput)sample.cls+=entry.value;
      }
    }).observe({type:"layout-shift",buffered:true});
  });
  await page.goto("/",{waitUntil:"networkidle"});
  await expect(page.getByRole("heading",{level:1})).toBeVisible();
  const metrics=await page.evaluate(()=>(window as unknown as {dimensionMetrics:{lcp:number|null;cls:number}}).dimensionMetrics);
  expect(metrics.lcp).not.toBeNull();
  const sample={LCP_ms:Math.round(metrics.lcp??0),CLS:metrics.cls};
  console.log(`Seeded homepage paint metrics (${info.project.name}): ${JSON.stringify(sample)}`);
  await info.attach("paint-metrics",{body:JSON.stringify(sample),contentType:"application/json"});
  await page.screenshot({path:info.outputPath("homepage.png"),animations:"disabled"});
});


test("professional overview gives recruiters direct access without WebGL", async ({page}) => {
  await page.goto("/portfolio");
  await expect(page.getByRole("heading",{name:"Ankit Kumar",level:1})).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.locator(".professional-hero img")).toHaveCount(0);
  await expect(page.locator(".professional-hero + section")).toHaveAttribute("id", "about");
  await expect(page.getByRole("navigation",{name:"Portfolio sections"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Technical capabilities",exact:true})).toBeVisible();
  await page.getByRole("link",{name:"View projects",exact:true}).click();
  await expect(page).toHaveURL(/\/work$/);
});


test("header and room directory follow the requested order", async ({ page }, info) => {
  await page.goto("/");
  const mobile = info.project.name === "mobile";
  if (mobile) await page.getByLabel("Open menu").click();
  const nav = page.getByRole("navigation", {name: mobile ? "Mobile" : "Main", exact: true});
  await expect(nav.getByRole("link").first()).toHaveText("About");
  expect((await nav.getByRole("link").allTextContents()).slice(0, 7)).toEqual(["About", "Projects", "Experience", "Skills", "Education", "Contact", "Overview"]);
  if (mobile) await page.getByLabel("Open menu").click();
  if (mobile) {
    await expect(page.locator(".directory")).toBeHidden();
    await swipeRoom(page, -1);
  } else {
    await page.getByText("Rooms", {exact:true}).click();
    const directory = page.locator(".directory");
    expect(await directory.getByRole("button").allTextContents()).toEqual(rooms.map((room, index) => `${String(index + 1).padStart(2, "0")} ${room.title}`));
    await directory.getByRole("button", {name: /Education/}).click();
  }
  await expect(page.getByRole("heading", {name:"Education", exact:true})).toBeVisible();
  await expect(page.locator(".exhibit-description")).toContainText("Sainik School Korukonda");
  await page.getByRole("link", {name:"View education", exact:true}).click();
  await expect(page).toHaveURL(/\/education$/);
});

test("education roadmap preserves records and supports reduced motion", async ({page}) => {
  await page.goto("/education");
  const roadmap = page.getByRole("list",{name:"Education and certifications"});
  const records = [...seed.education, ...seed.certifications];
  await expect(roadmap.getByRole("heading",{level:3})).toHaveText(records.map(item => item.title));
  for (const [index, record] of records.entries()) {
    const stage = roadmap.getByRole("listitem").nth(index);
    await stage.scrollIntoViewIfNeeded();
    await expect(stage).toHaveAttribute("data-revealed","true");
    await expect(stage).toContainText(record.description);
  }
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.reload();
  await expect(roadmap).toBeVisible();
  expect(await roadmap.evaluate(element => element.getAnimations({subtree:true}).length)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("Skills opens the published branches from the header and respects reduced motion", async ({page}, info) => {
  await page.emulateMedia({reducedMotion: "reduce"});
  await page.goto("/work");
  if (info.project.name === "mobile") await page.getByLabel("Open menu").click();
  await page.getByRole("link", {name: "Skills", exact: true}).click();
  await expect(page).toHaveURL(/\/skills$/);
  const tree = page.getByRole("list", {name:"Skill groups",exact:true});
  await expect(tree.getByRole("heading")).toHaveText(seed.skills.map(item => item.title));
  for (const item of seed.skills) {
    const leaves = tree.getByRole("list", {name:item.title,exact:true});
    await expect(leaves.getByRole("listitem")).toHaveText(item.description.split(",").map(label => label.trim()));
    if (item.subtitle) await expect(tree).toContainText(item.subtitle);
  }
  expect(await tree.evaluate(node => node.getAnimations({subtree:true}).length)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("project cards filter by tool, recover from no matches and open the full case study", async ({page}) => {
  await page.goto("/work");
  const search = page.getByRole("searchbox", {name:"Search projects"});
  await search.fill("Express.js");
  const list = page.getByRole("list", {name:"Projects", exact:true});
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(list.getByRole("heading", {name:"Evenjo"})).toBeVisible();
  await search.fill("no-matches-for-this-query");
  await page.getByRole("button", {name:"Clear filters"}).click();
  await expect(list.getByRole("listitem")).toHaveCount(seed.projects.filter(project => project.visible).length);
  await page.getByRole("combobox", {name:"Category"}).selectOption({label:"Product engineering"});
  await list.getByRole("link", {name:/Evenjo/}).click();
  await expect(page).toHaveURL(/\/work\/evenjo$/);
  await expect(page.getByRole("main")).toContainText(seed.projects[0].description);
});

test("skill branches and projects animate on entry with motion enabled", async ({page}) => {
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.addInitScript(() => document.addEventListener("animationstart", event => {
    if (event.target instanceof Element && event.target.closest("main [data-reveal]")) {
      performance.mark("entry-animation");
    }
  }));
  for (const route of ["/skills", "/work"]) {
    await page.goto(route);
    await expect(page.locator("main [data-reveal]").first()).toHaveAttribute("data-shown", "true");
    await expect.poll(() => page.evaluate(() => performance.getEntriesByName("entry-animation").length)).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test("phone room descriptions collapse only on overflow and reset after swiping", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/#product");
  const text = page.locator(".exhibit-description");
  const toggle = page.locator(".room-more");
  await expect(toggle).toHaveAccessibleName("Read more");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(await text.evaluate(p => p.clientHeight / parseFloat(getComputedStyle(p).lineHeight))).toBe(3);
  await toggle.click();
  await expect(toggle).toHaveAccessibleName("Read less");
  expect(await text.evaluate(p => p.scrollHeight <= p.clientHeight + 1)).toBe(true);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await swipeRoom(page, 1, ".exhibit-description");
  await expect(page).toHaveURL(/#intelligence$/);
  await swipeRoom(page, -1);
  await expect(page).toHaveURL(/#product$/);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(toggle).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Next room" })).toBeVisible();
  await expect(page.getByLabel("Rendering quality")).toBeVisible();
  expect(await text.evaluate(p => p.scrollHeight <= p.clientHeight + 1)).toBe(true);
});
