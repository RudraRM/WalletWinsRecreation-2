const { app, BrowserWindow, dialog, session, shell } = require("electron");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const config = require("./generated/public.json");
const smoke = process.argv.includes("--desktop-smoke");
let win, backend, server, browser, quitting = false;

async function shutdown(code = 0) {
  if (quitting) return;
  quitting = true;
  if (win && !win.isDestroyed()) win.destroy();
  try {
    if (server) {
      await new Promise(resolve => server.close(resolve));
      await backend.closeDatabase();
    }
    await browser?.clearStorageData();
  } catch (error) {
    console.error(error);
    code = 1;
  } finally {
    app.exit(code);
  }
}

async function launch() {
  const token = randomUUID();
  const runtime = app.isPackaged ? path.join(process.resourcesPath, "runtime") : path.join(__dirname,"../dist");
  delete process.env.DATABASE_URL;
  Object.assign(process.env, {
    POCKET_PERKS_DESKTOP_TOKEN: token,
    POCKET_PERKS_DATA_DIR: path.join(app.getPath("userData"),"accounts"),
    SUPABASE_URL: config.url || "",
    SUPABASE_PUBLISHABLE_KEY: config.key || "",
    HOST: "127.0.0.1", PORT: "0", NODE_ENV: "production"
  });
  backend = require(path.join(runtime, "index.cjs"));
  server = await backend.startServer();
  const origin = "http://127.0.0.1:" + server.address().port;
  browser = session.fromPartition("temporary-" + randomUUID(), {cache:false});
  browser.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  browser.setPermissionCheckHandler(() => false);
  browser.webRequest.onBeforeSendHeaders((details, callback) => {
    const headers = details.requestHeaders;
    if (new URL(details.url).origin === origin) headers["X-Pocket-Perks"] = token;
    else delete headers["X-Pocket-Perks"];
    callback({requestHeaders: headers});
  });
  win = new BrowserWindow({
    width: 1440, height: 950, minWidth: 360, minHeight: 520,
    title: "Pocket Perks", show: false, autoHideMenuBar: true,
    backgroundColor: "#103d32", icon: path.join(__dirname, "generated/icon.png"),
    webPreferences: {session: browser, sandbox:true, contextIsolation:true, nodeIntegration:false}
  });
  win.webContents.setWindowOpenHandler(({url}) => {
    // Keep outside navigation out of the app. Only hand Maps links to the OS.
    if (URL.canParse(url)) {
      const target = new URL(url);
      const pin = target.origin === "https://maps.google.com" && target.pathname === "/"
        && /^\?q=-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(target.search);
      const area = target.origin === "https://www.google.com" && target.pathname === "/maps/search/"
        && target.searchParams.get("api") === "1" && target.searchParams.has("query")
        && [...target.searchParams.keys()].every(key=>key==="api" || key==="query");
      if ((pin || area) && !target.username && !target.password && !target.hash) {
        shell.openExternal(target.href).catch(()=>dialog.showErrorBox("Pocket Perks","Could not open Google Maps in your browser."));
      }
    }
    return {action:"deny"};
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (new URL(url).origin !== origin) event.preventDefault();
  });
  win.once("ready-to-show", () => { if (!smoke) win.show(); });
  await win.loadURL(origin + (smoke ? "/login" : "/"));
  if (smoke) {
    const response = await fetch(origin + "/api/auth/config");
    if (response.status !== 403) throw Error("Private server accepted external request");
    await win.webContents.executeJavaScript(`(async () => {
      const pause = () => new Promise(resolve => setTimeout(resolve,100));
      for (let i=0; i<150; i++) {
        const guest = Array.from(document.querySelectorAll("button")).find(b=>b.textContent.includes("Continue without signing in"));
        if (guest) guest.click();
        const input = document.querySelector('[data-testid="input-statement-file"]');
        if (input && !input.files.length) {
          const transfer = new DataTransfer();
          transfer.items.add(new File(["Date,Description,Amount\\n01/01/2026,Starbucks,10"],"sample.csv",{type:"text/csv"}));
          input.files = transfer.files;
          input.dispatchEvent(new Event("change",{bubbles:true}));
        }
        if (document.querySelector('[data-testid="review-privacy"]')) return true;
        await pause();
      }
      throw Error("Guest CSV review did not open");
    })()`);
    console.log("Desktop smoke passed");
    await shutdown();
  }
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });
  app.on("window-all-closed", () => void shutdown());
  app.on("before-quit", event => { event.preventDefault(); void shutdown(); });
  app.whenReady().then(launch).catch(error => {
    console.error(error);
    if (!smoke) dialog.showErrorBox("Pocket Perks couldn't start", error.message);
    void shutdown(1);
  });
}
