import { useEffect, useRef, useState, type ReactNode } from "react";
import { areas, days, exercises, exIn, machineOf, machines, say, type Area, type Day, type Machine } from "./data.ts";
import { Player, Thumb } from "./Player.tsx";
import { loadScanner, scan, shrink, type Guess } from "./scan.ts";
import { NATIVE } from "./platform.ts";
import { backup, remove, restore, save, setGymName, useFailed, useGymName, useMine, useReady, type Saved } from "./store.ts";

const go = (h: string) => { location.hash = h; };
function useRoute() {
  const [h, set] = useState(location.hash.slice(2));
  useEffect(() => { const f = () => { set(location.hash.slice(2)); scrollTo(0, 0); }; addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  return h.split("/");
}
const ICON: Record<string, ReactNode> = {
  gym: <path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6" />,
  scan: <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8.5 12a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0" />,
  machines: <path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12" />,
  days: <path d="M5 5h14v15H5zM5 10h14M9 3v4M15 3v4" />,
};
const Icon = ({ n }: { n: string }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{ICON[n]}</svg>;

export function App() {
  const [page, arg, sub] = useRoute();
  const tab = page === "days" || page === "day" ? "days" : page === "scan" ? "scan" : page === "machines" || page === "m" ? "machines" : "gym", area = areas.find((a) => a === arg) ?? "All";
  const m = page === "m" ? machines.find((x) => x.id === arg) : undefined, d = page === "day" ? days.find((x) => x.id === arg) : undefined;
  return (
    <>
      <main key={m || d ? page + arg : tab}>{m ? <MachinePage m={m} ex={sub} /> : d ? <DayPage d={d} /> : tab === "scan" ? <Scan /> : tab === "days" ? <Days /> : tab === "gym" ? <MyGym area={area} /> : <Library area={area} />}</main>
      <nav className="tabs" aria-label="Main">
        {([["gym", "My gym"], ["machines", "Machines"], ["scan", "Scan"], ["days", "Workouts"]] as const).map(([id, label]) => (
          <a key={id} href={"#/" + id} aria-current={tab === id ? "page" : undefined}><Icon n={id} />{label}</a>))}
      </nav>
    </>
  );
}

type Filter = Area | "All";
const matches = (m: Machine, a: Filter) => a === "All" || exIn(m, a).length > 0;
const drop = (m: Machine, saved?: Saved) => { if (!saved?.photo || confirm(`Remove ${m.name} and its photo from My gym?`)) remove(m.id); };

/** One machine. Inside a category it shows, and opens, the exercise for that category. */
function Row({ m, area, photo, right }: { m: Machine; area: Filter; photo?: string; right?: ReactNode }) {
  const ex = area === "All" ? m.ex : exIn(m, area);
  return <li className="line"><a className="row" href={`#/m/${m.id}/${ex[0]}`}>{photo ? <span className="thumb"><img className="photo" src={photo} alt="" /></span> : <Thumb id={ex[0]} />}
    <span className="txt"><b>{m.name}</b><small>{m.ex.length > 1 ? ex.map((e) => exercises[e].name).join(", ") : say(exercises[ex[0]].main)}</small></span></a>{right}</li>;
}
function Chips({ to, area, count }: { to: string; area: Filter; count: (a: Filter) => number }) {
  return <div className="chips" role="group" aria-label="Body area">{(["All", ...areas] as const).map((a) => <button key={a} aria-pressed={a === area} className={count(a) ? "" : "zero"} onClick={() => location.replace(`#/${to}/${a}`)}>{a} <span className="n">{count(a)}</span></button>)}</div>;
}

function MyGym({ area }: { area: Filter }) {
  const mine = useMine(), ready = useReady(), name = useGymName(), [edit, setEdit] = useState(false);
  const all = mine.flatMap((s) => { const m = machines.find((k) => k.id === s.id); return m ? [{ s, m }] : []; });
  const list = (a: Filter) => <ul className="list">{all.filter((x) => (area === "All" ? x.m.area === a : matches(x.m, a))).map((x) => <Row key={x.m.id} m={x.m} area={area} photo={x.s.photo} />)}</ul>;
  return <>
    {useFailed() && <p className="fix" role="alert">Your saved gym couldn't be opened. Nothing was deleted. Close the app and open it again.</p>}
    <header className="top">{edit
      ? <form className="name" onSubmit={(e) => { e.preventDefault(); setGymName(String(new FormData(e.currentTarget).get("n"))); setEdit(false); }}><input name="n" defaultValue={name} maxLength={40} autoFocus aria-label="Gym name" placeholder="Your gym's name" /><button className="main">Save</button></form>
      : <div className="name"><h1>{name || "My gym"}</h1><button onClick={() => setEdit(true)}>{name ? "Rename" : "Name it"}</button></div>}</header>
    {all.length > 0 && <Chips to="gym" area={area} count={(a) => all.filter((x) => matches(x.m, a)).length} />}
    {!ready ? null : !all.length ? <div className="empty"><p>Add the machines your gym has. Scan them one by one, or pick them from the list.</p></div>
      : area !== "All" ? (all.some((x) => matches(x.m, area)) ? list(area) : <div className="empty"><p>No {area.toLowerCase()} machines in your gym yet.</p></div>)
      : areas.filter((a) => all.some((x) => x.m.area === a)).map((a) => <section key={a} aria-label={a}><h2>{a}</h2>{list(a)}</section>)}
    {ready && <div className="btns"><button className="main" onClick={() => go("/scan")}><Icon n="scan" />Scan a machine</button><button onClick={() => go("/machines/" + area)}>{area === "All" ? "Pick from list" : `Add ${area.toLowerCase()}`}</button></div>}
    <Backup />
  </>;
}

function Library({ area }: { area: Filter }) {
  const mine = useMine(), [q, setQ] = useState(""), s = q.trim().toLowerCase();
  const list = machines.filter((m) => matches(m, area) && (!s || [m.name, m.aka, m.area, ...m.ex.flatMap((e) => [exercises[e].name, say(exercises[e].main)])].join(" ").toLowerCase().includes(s)));
  return <>
    <header className="top"><h1>All machines</h1><p>Tap Add on every machine your gym has. Tap a picture to learn how to use it.</p></header>
    <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or muscle" aria-label="Search machines" />
    <Chips to="machines" area={area} count={(a) => machines.filter((m) => matches(m, a)).length} />
    {list.length ? <ul className="list">{list.map((m) => { const saved = mine.find((x) => x.id === m.id); return <Row key={m.id} m={m} area={area} right={
      <button className="add" aria-pressed={!!saved} aria-label={saved ? `Remove ${m.name} from My gym` : `Add ${m.name} to My gym`} onClick={() => (saved ? drop(m, saved) : save(m.id))}>{saved ? "✓ Added" : "Add"}</button>} />; })}</ul>
      : <p className="none">Nothing matches{area !== "All" && ` in ${area}`}. Try a muscle, like “chest” or “thigh”.</p>}
  </>;
}

function Backup() {
  const [msg, set] = useState(""), file = useRef<HTMLInputElement>(null), mine = useMine();
  const out = () => backup().catch(() => set("The backup couldn't be made. Please try again."));
  return <section className="backup" aria-labelledby="bk"><h2 id="bk">Your data</h2>
    <p>{NATIVE ? "Your machines and photos are saved inside this app, on this phone. Deleting the app deletes them, so keep a backup file." : "Your machines and photos are saved only on this phone. Clearing browser data deletes them, so keep a backup file."}</p>
    <div className="btns"><button onClick={out} disabled={!mine.length}>Save backup</button><button onClick={() => file.current!.click()}>Load backup</button></div>
    <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { const n = await restore(f, (id) => machines.some((m) => m.id === id)); set(`Loaded ${n} machine${n === 1 ? "" : "s"}.`); } catch { set("That file isn't a Gym Guide backup. Choose the file named gym-guide-backup.json."); } }} />
    <p role="status">{msg}</p></section>;
}

function MachinePage({ m, ex }: { m: Machine; ex?: string }) {
  const id = ex && m.ex.includes(ex) ? ex : m.ex[0], e = exercises[id], saved = useMine().find((s) => s.id === m.id);
  return <article>
    <header className="top"><button className="back" onClick={() => (history.length > 1 ? history.back() : go("/machines"))}>‹ Back</button><h1>{m.name}</h1><p>{m.what}</p></header>
    {m.ex.length > 1 && <div className="chips" role="group" aria-label="Exercises on this machine">{m.ex.map((x) => <button key={x} aria-pressed={x === id} onClick={() => location.replace(`#/m/${m.id}/${x}`)}>{exercises[x].name}</button>)}</div>}
    <Player key={id} id={id} />
    <h2>{e.name}</h2>
    <dl className="facts"><div><dt>Do</dt><dd>{e.sets}</dd></div><div><dt>Works</dt><dd>{say(e.main)}</dd></div><div className="wide"><dt>Starting weight</dt><dd>{e.start}</dd></div></dl>
    <h3>Before you start</h3><ul className="plain">{m.setup.map((s) => <li key={s}>{s}</li>)}</ul>
    <h3>How to do it</h3><ol>{e.steps.map((s) => <li key={s}>{s}</li>)}</ol>
    <h3>Avoid</h3><ul className="plain">{[e.wrong, ...e.avoid].map((s) => <li key={s}>{s}</li>)}</ul>
    <p className="safety"><b>Stay safe.</b> {m.safety} Stop if you feel sharp pain.</p>
    {saved?.photo && <figure><img src={saved.photo} alt={`Your photo of the ${m.name}`} /><figcaption>Your photo</figcaption></figure>}
    {saved ? <button className="ghost" onClick={() => drop(m, saved)}>Remove from my gym</button>
      : <button className="main" onClick={() => save(m.id)}>Add to my gym</button>}
  </article>;
}

type State = { k: "idle" } | { k: "busy"; photo: string; part?: number } | { k: "done"; photo: string; guesses: Guess[]; ok: boolean } | { k: "error"; photo?: string; msg: string };
function Scan() {
  const [st, set] = useState<State>({ k: "idle" }), [more, setMore] = useState(false), alive = useRef(true), run = useRef(0);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  async function take(f?: File | null) {
    if (!f) return; const me = ++run.current, put = (s: State) => { if (alive.current && me === run.current) set(s); }; setMore(false);
    let photo = "";
    try { photo = await shrink(f); } catch { return put({ k: "error", msg: "This photo can't be opened. Try a JPG or PNG." }); }
    put({ k: "busy", photo });
    try { await loadScanner((part) => put({ k: "busy", photo, part })); put({ k: "busy", photo }); const r = await scan(photo); put({ k: "done", photo, guesses: r.guesses.slice(0, 3), ok: r.isMachine }); }
    catch (e) { console.error(e); put({ k: "error", photo, msg: "The scanner couldn't load. Check your internet and try again, or pick the machine from the list." }); }
  }
  const pick = async (id: string) => { const photo = "photo" in st ? st.photo : undefined; try { await save(id, photo ? { photo } : {}); } catch { /* still open the guide */ } go("/m/" + id); };
  const photo = "photo" in st ? st.photo : undefined;
  return <>
    <header className="top"><h1>{st.k === "done" && st.ok ? "Which one is it?" : "Scan a machine"}</h1>{st.k === "idle" && <p>Stand back so the whole machine is in the photo. The photo stays on your phone.</p>}</header>
    <div className={"shot" + (photo ? "" : " blank")}>{photo ? <img src={photo} alt="Your photo" /> : <Icon n="scan" />}{st.k === "busy" && <i className="beam" />}</div>
    <div role="status">
      {st.k === "busy" && (st.part !== undefined && st.part < 1 ? <><p>Getting the scanner ready, {NATIVE ? "" : "first time only: "}{Math.round(st.part * 100)}%</p><progress value={st.part} /></> : <p>Looking at your photo…</p>)}
      {st.k === "error" && <p className="fix">{st.msg}</p>}
      {st.k === "done" && !st.ok && <p className="fix">This doesn't look like a gym machine. Try again with the whole machine in view, or pick it from the list.</p>}
    </div>
    {st.k === "done" && st.ok && <><p>Tap the matching picture. It will be saved in My gym.</p><ul className="list">{st.guesses.map((g, i) => <Pick key={g.id} id={g.id} pick={pick} tag={i === 0 && g.score > 0.5 ? "Best match" : undefined} />)}</ul></>}
    <div className="btns">
      <label className={"btn" + (st.k === "done" && st.ok ? "" : " main")}><input type="file" accept="image/*" capture="environment" onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />{photo ? "Take another photo" : "Take a photo"}</label>
      <label className="btn"><input type="file" accept="image/*" onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />Choose from gallery</label>
    </div>
    {photo && st.k !== "busy" && (more ? <ul className="list">{machines.map((m) => <Pick key={m.id} id={m.id} pick={pick} />)}</ul> : <button className="ghost" onClick={() => setMore(true)}>None of these: show all machines</button>)}
  </>;
}
function Pick({ id, pick, tag }: { id: string; pick: (id: string) => void; tag?: string }) {
  const m = machines.find((x) => x.id === id)!;
  return <li><button className="row" onClick={() => pick(id)}><Thumb id={m.ex[0]} /><span className="txt"><b>{m.name}</b><small>{m.what}</small></span>{tag && <span className="tag">{tag}</span>}</button></li>;
}

function Days() {
  return <><header className="top"><h1>Workout days</h1><p>Pick a day. We use the machines you saved in My gym first.</p></header>
    <ul className="list">{days.map((d) => <li key={d.id}><a className="row" href={"#/day/" + d.id}><Thumb id={d.slots[1].options[0]} /><span className="txt"><b>{d.name}</b><small>{d.note}</small></span></a></li>)}</ul></>;
}
function DayPage({ d }: { d: Day }) {
  const mine = new Set(useMine().map((s) => s.id)), used = new Set<string>();
  const plan = d.slots.map((s) => { const free = s.options.filter((o) => !used.has(o)), id = free.find((o) => mine.has(machineOf(o).id)) ?? free[0] ?? s.options[0]; used.add(id); return { ...s, id, have: mine.has(machineOf(id).id) }; });
  return <><header className="top"><button className="back" onClick={() => (history.length > 1 ? history.back() : go("/days"))}>‹ Back</button><h1>{d.name}</h1><p>{d.note}</p></header>
    <ol className="list plan">{plan.map((p) => <li key={p.id}><a className="row" href={`#/m/${machineOf(p.id).id}/${p.id}`}><Thumb id={p.id} /><span className="txt"><em>{p.why}</em><b>{exercises[p.id].name}</b><small>{[p.why.startsWith("Warm") ? "" : exercises[p.id].sets, p.have ? "" : "not in My gym yet"].filter(Boolean).join(" · ")}</small></span></a></li>)}</ol>
    <p className="safety"><b>Rest 1–2 minutes</b> between sets. Leave at least one day before you train the same muscles again.</p></>;
}
