// Tries the real APK on a virtual phone: scan offline, save, restart, update, and restore from Android's backup.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
const APK = process.argv[2], PKG = "io.github.shailendraniranjan.gymguide.test", nap = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (...a) => execFileSync("adb", a, { encoding: "utf8", maxBuffer: 5e7 }).trim(), sh = (...a) => adb("shell", ...a);
mkdirSync("screens", { recursive: true });
const shot = (n) => writeFileSync(`screens/${n}.png`, execFileSync("adb", ["exec-out", "screencap", "-p"], { maxBuffer: 5e7 }));
const done = [];
// GitHub hides logs from people who aren't signed in, but shows these short notes to everyone.
const note = (kind, text) => console.log(`::${kind} title=Virtual phone::${text.slice(-3500).replace(/%/g, "%25").replace(/\r?\n/g, "%0A")}`);
function fail(what) {
  let log = ""; try { shot("failed"); log = adb("logcat", "-b", "main,system,crash", "-d", "-t", "6000").split("\n").filter((l) => /chromium|Capacitor|AndroidRuntime|Console|BackupManager|LocalTransport|gymguide|lowmemorykiller|lmkd|Fatal signal|DEBUG   :/i.test(l)).slice(-22).map((l) => l.slice(19, 260)).join("\n"); } catch (e) { log = String(e); }
  note("error", `${done.join("\n")}\nFAILED: ${what}\n${log}`); process.exit(1);
}
process.on("beforeExit", () => fail("the test stopped early"));
process.on("uncaughtException", (e) => fail(String(e?.stack ?? e).slice(0, 900))); process.on("unhandledRejection", (e) => fail(String(e?.stack ?? e).slice(0, 900)));
const must = (ok, what, more = "") => { const l = `${ok ? "OK" : "NO"} ${what} ${more}`; console.log(l); done.push(l); if (!ok) fail(what); };
let ws;
async function start() {
  let why = "page never appeared";
  ws?.close(); sh("am", "force-stop", PKG); sh("am", "start", "-W", "-n", `${PKG}/io.github.shailendraniranjan.gymguide.MainActivity`);
  for (let i = 0; i < 60; i++) { await nap(1000); try {
    const pid = sh("pidof", PKG); adb("forward", "tcp:9333", `localabstract:webview_devtools_remote_${pid}`);
    const page = (await (await fetch("http://127.0.0.1:9333/json")).json()).find((p) => p.type === "page" && p.url.startsWith("https://localhost"));
    ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, n) => { ws.onopen = r; ws.onerror = n; });
    if (await run(`return !!document.querySelector("main .btns")`)) return; } catch (e) { why = String(e).slice(0, 300); } }
  must(false, "app opens", why);
}
let id = 0;
const run = (code, limit = 25000) => new Promise((ok, no) => { const me = ++id, sock = ws, lost = () => no(new Error("the app closed or crashed during: " + code.slice(0, 120)));
  const timer = setTimeout(() => no(new Error("no answer from the app: " + code.slice(0, 120))), limit); sock.addEventListener("close", lost, { once: true }); const f = (e) => {  const m = JSON.parse(e.data); if (m.id !== me) return; clearTimeout(timer); sock.removeEventListener("close", lost); sock.removeEventListener("message", f); m.result?.exceptionDetails ? no(new Error(JSON.stringify(m.result.exceptionDetails.exception?.description))) : ok(m.result?.result?.value); };
  sock.addEventListener("message", f); sock.send(JSON.stringify({ id: me, method: "Runtime.evaluate", params: { userGesture: true, awaitPromise: true, returnByValue: true, expression: `(async()=>{const nap=(ms)=>new Promise(r=>setTimeout(r,ms));${code}})()` } })); });
const gym = () => run(`location.hash="#/gym"; await nap(1500); return {name:document.querySelector("h1").innerText, machines:[...document.querySelectorAll(".row b")].map(b=>b.innerText).sort(), photo:(document.querySelector(".row img.photo")?.src??"").length}`);
const same = (a) => a.name === "Test Gym" && a.machines.length === 2 && a.photo > 5000;

const photo = Buffer.from(await (await fetch("https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Leg_Press/0.jpg")).arrayBuffer()).toString("base64");
adb("install", "-r", APK); await start(); must(true, "app opens", sh("dumpsys", "webviewupdate").match(/Current WebView package.*/)?.[0]); shot("1-first-open");
sh("cmd", "connectivity", "airplane-mode", "enable"); await nap(3000);
must(await run(`return fetch("https://api.github.com/zen").then(()=>false,()=>true)`), "internet is off");
await run(`[...document.querySelectorAll("button")].find(b=>b.innerText==="Name it").click(); await nap(300); const i=document.querySelector("form.name input"); i.value="Test Gym"; i.form.requestSubmit(); await nap(500);
  location.hash="#/machines/Back"; await nap(800); document.querySelector('[aria-label="Add Lat Pulldown to My gym"]').click(); await nap(800)`);
const s = await run(`location.hash="#/scan"; await nap(800); const b=Uint8Array.from(atob("${photo}"),c=>c.charCodeAt(0)); const times=[]; for(let n=0;n<2;n++){const d=new DataTransfer(); d.items.add(new File([b],"a.jpg",{type:"image/jpeg"})); const i=document.querySelectorAll("input[type=file]")[1]; i.files=d.files; const t=performance.now(); i.dispatchEvent(new Event("change",{bubbles:true})); await nap(300); while(performance.now()-t<150000&&!/Which one|couldn't load|doesn't look/.test(document.querySelector("main").innerText)) await nap(100); times.push(Math.round(performance.now()-t));} return {times, top:[...document.querySelectorAll(".row b")].map(b=>b.innerText).slice(0,3), text:document.querySelector("[role=status]").innerText}`, 330000);
must(s.top[0]?.startsWith("Leg Press"), "scans with no internet", JSON.stringify(s)); await nap(1500); shot("2-scan");
await run(`document.querySelector("button.row").click(); await nap(3000)`); shot("3-guide");
must(await run(`return location.hash.includes("leg-press")&&!!document.querySelector("canvas")`), "opens the guide with its animation");
let g = await gym(); must(same(g), "saves name, machines and photo", JSON.stringify(g)); shot("4-my-gym");
await start(); g = await gym(); must(same(g), "still there after closing the app", JSON.stringify(g));
adb("install", "-r", APK); await start(); g = await gym(); must(same(g), "still there after an app update", JSON.stringify(g));
console.log(sh("run-as", PKG, "ls", "-la", "files/gym"));
await run(`location.hash="#/days"; await nap(1200)`); sh("input", "keyevent", "4"); await nap(1200);
must(await run(`return location.hash.includes("gym")`), "phone's back button goes back a screen");

// Android's own backup, using the test backup service that ships with the virtual phone
ws.close(); sh("bmgr", "enable", "true"); sh("bmgr", "transport", "com.android.localtransport/.LocalTransport"); sh("settings", "put", "secure", "backup_local_transport_parameters", "is_encrypted=true");
const b = sh("bmgr", "backupnow", PKG); must(/Package \S+ with result: Success/.test(b), "Android backup runs", b.split("\n").slice(-3).join(" | "));
adb("uninstall", PKG); adb("install", APK); await nap(4000); await start(); g = await gym(); must(same(g), "comes back from Android's backup after deleting and reinstalling", JSON.stringify(g));
note("notice", done.join("\n")); process.exit(0);
