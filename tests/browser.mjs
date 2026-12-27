import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:"chrome"}) });
async function checkPrivacy(page) {
  const keys = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]);
  assert.deepEqual(keys.filter(key => /^(walletwins|sb-)/.test(key)), []);
  assert.deepEqual(await page.evaluate(() => caches.keys()), []);
}
const errors = [];
try {
  for (const width of [1920, 1440, 768, 390, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: width === 390 ? "reduce" : "no-preference",
      baseURL: "http://127.0.0.1:5173",
    });
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(15000);
    const capture = async name => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(750);
      await page.screenshot({ path: "previews/" + width + "-" + name + ".png", fullPage: true });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(overflow <= 1, name + " has horizontal overflow: " + overflow);
      console.log(width, name, "OK");
    };
    const home = await page.goto("/");
    assert.match(home.headers()["cache-control"] ?? "", /no-store/);
    const config = await page.request.get("/api/auth/config");
    assert.match(config.headers()["cache-control"] ?? "", /no-store/);
    await page.getByTestId("text-hero-heading").waitFor();
    await page.getByTestId("button-sign-in").click();
    await page.waitForURL("**/login");
    await page.goto("/");
    await page.getByTestId("text-hero-heading").waitFor();
    await page.evaluate(() => Promise.all([document.fonts.load("700 16px Manrope"), document.fonts.load("italic 32px Instrument")]));
    await capture("home");
    await page.getByRole("button", {name:"Travel"}).click();
    await page.getByText("$6.50 more", { exact:false }).waitFor();
    await page.getByTestId("button-theme-toggle").click();
    await page.locator("html.dark").waitFor();
    await page.goto("/dashboard");
    await page.waitForURL("**/login");
    await page.getByLabel("Email").waitFor();
    await page.getByLabel("Password",{exact:true}).fill("visibility-check");
    await page.getByRole("button",{name:"Show password",exact:true}).click();
    assert.equal(await page.getByLabel("Password",{exact:true}).getAttribute("type"),"text");
    await page.getByRole("button",{name:"Hide password",exact:true}).click();
    assert.equal(await page.getByLabel("Password",{exact:true}).getAttribute("type"),"password");
    await capture("login");
    await page.getByLabel("Email").fill("test@example.com");
    await page.getByLabel("Password",{exact:true}).fill("fixture-password");
    await page.getByRole("button", {name:"Sign in",exact:true}).click();
    await page.waitForURL("**/onboard");
    await checkPrivacy(page);
    await page.reload();
    await page.waitForURL("**/login");
    await page.getByLabel("Email",{exact:true}).fill("test@example.com");
    await page.getByLabel("Password",{exact:true}).fill("fixture-password");
    await page.getByRole("button", {name:"Sign in",exact:true}).click();
    await page.waitForURL("**/onboard");
    await page.getByTestId("dropzone-statement").waitFor();
    await capture("upload");
    await page.getByTestId("input-statement-file").setInputFiles({
      name: "sample.csv", mimeType: "text/csv",
      buffer: Buffer.from("Date,Description,Amount\n01/02/2026,Whole Foods,140\n01/03/2026,Delta,290\n01/04/2026,Starbucks,6.75\n01/05/2026,Starbucks Refund,-2.00\n01/06/2026,Unknown Shop Refund,-3.00"),
    });
    await page.getByTestId("input-card-name").fill("Everyday " + width);
    await page.getByTestId("review-privacy").getByText(/saved to your account/).waitFor();
    await checkPrivacy(page);
    await capture("review");
    await page.getByTestId("refund-help").waitFor();
    await page.getByRole("checkbox").check();
    await page.getByTestId("button-submit-import").click();
    await page.waitForURL("**/dashboard");
    await page.getByRole("tablist",{name:"Dashboard views"}).waitFor();
    assert.deepEqual(await page.getByRole("tablist",{name:"Dashboard views"}).getByRole("tab").allTextContents(),["Overview","Rewards","Manage"]);
    await page.getByTestId("pending-refunds").waitFor();
    await page.getByRole("tab",{name:"Rewards",exact:true}).click();
    const comparison=page.getByTestId("purchase-breakdown");
    await comparison.waitFor();
    const original=await comparison.getAttribute("data-color");
    await page.getByRole("button",{name:"Randomize colors"}).click();
    assert.notEqual(await comparison.getAttribute("data-color"),original);
    await page.getByRole("button",{name:"Reset colors"}).click();
    assert.equal(await comparison.getAttribute("data-color"),original);
    for(const label of ["Estimated rewards","Imported spend","Potential improvement"]) {
      await page.locator("button.metric").filter({hasText:label}).click();
      await comparison.waitFor();
    }
    await page.getByRole("tab",{name:"Overview"}).click();
    await page.getByRole("combobox",{name:"Category",exact:true}).selectOption("Travel");
    assert.equal(await page.getByTestId("savings-chart").count(),0);
    await page.getByRole("button",{name:"Optimize",exact:true}).click();
    await page.getByTestId("savings-chart").waitFor();
    assert.equal(await page.getByTestId("category-advice").count(),0);
    await page.getByRole("button",{name:"See more",exact:true}).click();
    await page.getByTestId("category-advice").getByText(/fare bundles/).waitFor();
    const travelAdvice = await page.getByTestId("category-advice").innerText();
    await page.getByRole("combobox",{name:"Category",exact:true}).selectOption("Dining");
    assert.equal(await page.getByTestId("savings-chart").count(),0);
    await page.getByRole("button",{name:"Optimize",exact:true}).click();
    await page.getByTestId("savings-chart").waitFor();
    assert.equal(await page.getByTestId("category-advice").count(),0);
    await page.getByRole("button",{name:"See more",exact:true}).click();
    await page.getByTestId("category-advice").getByText(/drink from home/).waitFor();
    assert.notEqual(await page.getByTestId("category-advice").innerText(), travelAdvice);
    const bounds=await page.locator(".dashboard-workspace").boundingBox();
    assert.ok(bounds && bounds.width>=width-2,"Dashboard must use the viewport width");
    const brand=await page.locator(".mast-app .brand").boundingBox();
    assert.ok(brand && brand.x<=Math.max(49,width*.023),"Navigation must start at the page gutter");
    if(width>1100) {
      const header=page.locator(".mast-app");
      const account=await header.locator(".mast-account").boundingBox();
      const links=await header.locator(".work-nav a").all();
      const boxes=await Promise.all(links.map(link=>link.boundingBox()));
      const centers=boxes.map(b=>b.x+b.width/2);
      assert.ok(Math.abs((centers[1]-centers[0])-(centers[2]-centers[1]))<2,"Navigation must be evenly distributed");
      assert.ok(account && width-account.x-account.width<=50,"Session controls must reach the right gutter");
    }
    const overview = page.getByTestId("category-overview");
    const cardWidth = await overview.evaluate(el => el.clientWidth);
    const chartWidth = await page.getByTestId("savings-chart").evaluate(el => el.offsetWidth);
    assert.ok(chartWidth >= cardWidth - 80, "Savings chart should span the card inside its padding");
    await page.getByRole("button",{name:"Hide chart"}).waitFor();
    const [selector,toggle] = await overview.evaluate(el => [el.querySelector("select"),el.querySelector("button")].map(node=>node.getBoundingClientRect().toJSON()));
    if (width >= 768) {
      assert.ok(selector.x + selector.width < toggle.x && Math.abs(selector.y-toggle.y)<40);
    } else {
      assert.ok(toggle.y > selector.y + selector.height);
    }
    await checkPrivacy(page);
    await capture("dashboard");
    await page.getByRole("tab",{name:"Rewards",exact:true}).click();
    await page.getByLabel("Reward category").selectOption("Dining");
    const chart=page.getByTestId("comparison-chart");
    const beforeMerchantEdit=await chart.innerText();
    assert.ok(!beforeMerchantEdit.includes("Missed at merchant"));
    await page.getByLabel("Merchant 1 extra for Starbucks",{exact:true}).first().fill("2.25");
    await page.getByTestId("purchase-breakdown").getByText("$2.25",{exact:true}).first().waitFor();
    assert.equal(await chart.innerText(),beforeMerchantEdit);
    await capture("compare");
    await page.getByText("More reward tools",{exact:true}).click();
    if(width===1440){
      await page.route("https://api.zippopotam.us/**", route=>route.fulfill({json:{places:[{"place name":"Test","latitude":"33.1","longitude":"-96.7"}]}}));
      await page.route("https://overpass.openstreetmap.fr/**",route=>route.fulfill({json:{elements:[
        {type:"node",id:1,lat:33.101,lon:-96.701,tags:{name:"One"}},
        {type:"way",id:2,center:{lat:33.102,lon:-96.702},tags:{name:"Two"}}
      ]}}));
      await page.getByLabel("City or ZIP code").fill("75070");
      await page.getByRole("button",{name:"Find nearby places"}).click();
      for(const [name,pin] of [["One","33.101,-96.701"],["Two","33.102,-96.702"]]){
        const link=page.getByRole("link",{name:"Open "+name+" in Google Maps"});
        assert.equal(await link.getAttribute("href"),"https://maps.google.com/?q="+pin);
        assert.equal(await link.getAttribute("target"),"_blank");
      }
    }
    await page.getByPlaceholder("Example: 12 oz latte").fill("Latte");
    for(const [i,name,price] of [[1,"River Coffee","6.50"],[2,"Oak Cafe","4.25"]]){
      await page.getByLabel("Place "+i,{exact:true}).fill(name);
      await page.getByLabel("Price "+i,{exact:true}).fill(price);
    }
    await page.getByText(/2.25 difference/).waitFor();
    await capture("nearby");
    await page.getByText("More reward tools",{exact:true}).click();
    await capture("rewards");
    if(width===1440){
      const shot=await page.getByRole("tabpanel").locator("section").first().screenshot({type:"jpeg",quality:74});
      for(const part of shot.toString("base64").match(/.{1,2500}/g)) console.log("DEMO_IMG "+part);
    }
    await page.getByRole("link", { name:"Statements", exact:true }).click();
    await page.getByText("Spending by card", {exact:true}).waitFor();
    await page.getByTestId("button-category-travel").first().click();
    await page.getByText("Delta", { exact:true }).first().waitFor();
    await capture("statements");
    await page.getByRole("button", {name:"Sign Out"}).click();
    await page.getByTestId("button-sign-in").waitFor();
    await page.close();
  }
  const guest = await browser.newPage({baseURL:"http://127.0.0.1:5173"});
  const financial = [];
  guest.on("request", req => { if (/\/api\/(ledger|cards|categories|transactions|statements|dashboard)/.test(req.url())) financial.push(req.url()); });
  await guest.goto("/login");
  await guest.getByRole("button",{name:"Continue without signing in"}).click();
  await guest.waitForURL("**/onboard");
  await guest.getByTestId("input-statement-file").setInputFiles({
    name:"guest.csv",mimeType:"text/csv",buffer:Buffer.from("Date,Description,Amount\n01/01/2026,Starbucks,10")
  });
  await guest.getByTestId("input-card-name").fill("Guest only");
  await guest.getByTestId("review-privacy").getByText(/Guest imports disappear/).waitFor();
  await guest.getByLabel("Merchant row 1",{exact:true}).fill("Starbucks Guest");
  const category=guest.getByRole("combobox",{name:"Category for Starbucks Guest",exact:true});
  const textSize=await category.locator(":scope > span").first().evaluate(el=>({
    height:el.getBoundingClientRect().height,line:parseFloat(getComputedStyle(el).lineHeight),
  }));
  assert.ok(textSize.height>=textSize.line,"Category text must have room for descenders");
  await guest.getByRole("checkbox").check();
  await guest.getByTestId("button-submit-import").click();
  await guest.waitForURL("**/dashboard");
  await guest.getByTestId("category-total").filter({hasText:"$10.00"}).waitFor();
  await guest.getByRole("button",{name:"Optimize",exact:true}).click();
  await guest.getByTestId("savings-chart").getByText("$9.00",{exact:true}).waitFor();
  await guest.getByRole("button",{name:"15%",exact:true}).click();
  await guest.getByTestId("savings-chart").getByText("$1.50",{exact:true}).waitFor();
  await guest.getByRole("tab",{name:"Rewards",exact:true}).click();
  await guest.getByText("Starbucks Guest",{exact:true}).first().waitFor();
  await checkPrivacy(guest);
  await guest.getByRole("link",{name:"Statements",exact:true}).click();
  await guest.getByText("Guest only",{exact:true}).first().waitFor();
  await guest.getByRole("link",{name:"Dashboard",exact:true}).click();
  await guest.getByRole("tab",{name:"Rewards",exact:true}).click();
  await guest.getByText("More reward tools",{exact:true}).click();
  await guest.getByRole("button",{name:/Starbucks.*Optional coffee/}).click();
  await guest.getByRole("button",{name:"Necessary purchase",exact:true}).click();
  await guest.getByText("No tips remain in this view.",{exact:false}).waitFor();
  await guest.getByRole("button",{name:"Show hidden tips"}).click();
  await guest.getByRole("button",{name:"Reset feedback",exact:true}).click();
  await guest.getByRole("tab",{name:"Manage",exact:true}).click();
  await guest.getByText("Edit saved transactions",{exact:true}).click();
  const editor=guest.getByTestId("ledger-manager").locator("form").filter({has:guest.getByRole("button",{name:"Save transaction",exact:true})}).first();
  await editor.getByLabel("Merchant",{exact:true}).fill("Edited guest coffee");
  await editor.getByLabel("Amount USD",{exact:true}).fill("20");
  await editor.getByRole("button",{name:"Save transaction",exact:true}).click();
  await guest.getByText("Changes saved.",{exact:true}).waitFor();
  guest.on("dialog",dialog=>dialog.accept());
  await guest.getByRole("button",{name:"Delete import",exact:true}).click();
  await guest.getByRole("button",{name:"Undo deletion",exact:true}).click();
  await guest.getByRole("button",{name:"Delete import",exact:true}).waitFor();
  await guest.getByRole("tab",{name:"Rewards",exact:true}).click();
  const download=guest.waitForEvent("download");
  await guest.getByRole("button",{name:"Export CSV",exact:true}).click();
  assert.equal((await download).suggestedFilename(),"Pocket-Perks-transactions.csv");
  await guest.getByRole("button",{name:"End guest session"}).click();
  assert.equal(await guest.evaluate(()=>sessionStorage.getItem("walletwins.guest-data")),null);
  await guest.goto("/login");
  await guest.getByRole("button",{name:"Continue without signing in"}).click();
  await guest.waitForURL("**/onboard");
  await guest.reload();
  await guest.waitForURL("**/login");
  await checkPrivacy(guest);
  assert.deepEqual(financial,[]);
  await guest.close();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
