import { useEffect, useRef, useState } from "react";
import { exercises } from "./data.ts";
import { Stage } from "./figure.ts";
import { scenes } from "./scenes.ts";

const UP = 1.3, HOLD = 0.35, DOWN = 2.3, REST = 0.35, TOTAL = UP + HOLD + DOWN + REST;
const ease = (u: number) => u * u * (3 - 2 * u);

/** The looping "reel" for one exercise, with a right / wrong switch. */
export function Player({ id }: { id: string }) {
  const ex = exercises[id], sc = scenes[id];
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<Stage | null>(null);
  const [wrong, setWrong] = useState(false), [playing, setPlaying] = useState(true), [phase, setPhase] = useState(0), [broken, setBroken] = useState(false);
  const clock = useRef(0), live = useRef({ wrong, playing }); live.current = { wrong, playing };

  useEffect(() => {
    const el = canvas.current!; let s: Stage;
    try { s = stage.current = new Stage(el, true); } catch { setBroken(true); return; }
    const fit = () => { const r = el.parentElement!.getBoundingClientRect(); if (r.width && r.height) { s.size(r.width, r.height); } };
    fit(); const ro = new ResizeObserver(() => { fit(); s.draw(); }); ro.observe(el.parentElement!);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
    let raf = 0, last = performance.now(), was = -1;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (live.current.playing) clock.current += dt;
      let t: number, ph: number;
      if (sc.cyc) { const per = id === "rower" ? 2.4 : id === "bike" ? 0.95 : 1.35; t = (clock.current / per) % 1; ph = id === "rower" ? (t < 0.45 ? 0 : 1) : 0; }
      else { const c = clock.current % TOTAL; t = c < UP ? ease(c / UP) : c < UP + HOLD ? 1 : c < UP + HOLD + DOWN ? 1 - ease((c - UP - HOLD) / DOWN) : 0; ph = c < UP + HOLD ? 0 : 1; }
      if (ph !== was) { was = ph; setPhase(ph); }
      s.pose(t, live.current.wrong ? 1 : 0); s.draw();
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); s.dispose(); stage.current = null; };
  }, [id]);
  useEffect(() => { stage.current?.show(sc, ex.main, ex.help, wrong); if (!wrong || !stage.current) stage.current?.aim(); }, [id, wrong]);

  return (
    <div className={"player" + (wrong ? " is-wrong" : "")}>
      <div className="view">
        <canvas ref={canvas} role="img" aria-label={`Animation of ${ex.name}, ${wrong ? "common mistake: " + ex.wrong : "correct form"}`} />
        {broken && <p className="broken">This phone can't show the 3D animation. Follow the written steps below.</p>}
        <p className="cue">{wrong ? ex.wrong : phase ? ex.back : ex.go}</p>
        <button className="pause" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause animation" : "Play animation"}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{playing ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}</svg>
        </button>
      </div>
      <div className="switch" role="group" aria-label="Form shown">
        <button aria-pressed={!wrong} onClick={() => setWrong(false)}>Right form</button>
        <button aria-pressed={wrong} onClick={() => setWrong(true)}>Common mistake</button>
      </div>
      {wrong ? <p className="fix"><b>Fix it:</b> {ex.fix}</p>
        : <ul className="key"><li><i className="k-main" />Main muscle</li>{ex.help.length > 0 && <li><i className="k-help" />Also helps</li>}<li><i className="k-grip" />Hold here</li><li className="drag">Drag to turn</li></ul>}
    </div>
  );
}

// Small still pictures for lists: one hidden stage draws each once, then the picture is reused.
const thumbs = new Map<string, Promise<string>>();
let shared: Stage | null | undefined, queue: Promise<unknown> = Promise.resolve();
function draw(id: string) {
  let p = thumbs.get(id);
  if (!p) {
    p = queue.then(() => new Promise<string>((ok) => setTimeout(() => {
      try {
        if (shared === undefined) { shared = new Stage(document.createElement("canvas"), false); shared.size(260, 260, 1); }
        if (!shared) return ok("");
        shared.show(scenes[id], exercises[id].main, exercises[id].help, false); shared.aim(); shared.pose(scenes[id].cyc ? 0.1 : 0.6, 0); shared.draw();
        ok(shared.renderer.domElement.toDataURL("image/webp", 0.85));
      } catch { shared = null; ok(""); }
    })));
    queue = p; thumbs.set(id, p);
  }
  return p;
}
export function Thumb({ id }: { id: string }) {
  const [src, set] = useState("");
  useEffect(() => { let on = true; draw(id).then((s) => on && set(s)); return () => { on = false; }; }, [id]);
  return <span className="thumb">{src && <img src={src} alt="" />}</span>;
}
