// The user's gym lives only on their phone. Nothing is sent anywhere.
import { useSyncExternalStore } from "react";
import { NATIVE } from "./platform.ts";
export interface Saved { id: string; photo?: string; added: number; note?: string }
export interface Saver { load(): Promise<{ name: string; machines: Saved[] }>; put(m: Saved): Promise<void>; del(id: string): Promise<void>; name(n: string): Promise<void> }
let mine: Saved[] = [], gym = "", ready = false, failed = false;
const subs = new Set<() => void>(), changed = () => subs.forEach((f) => f()), sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const saver: Promise<Saver> = (NATIVE ? import("./saveApp.ts") : import("./saveWeb.ts")).then((m) => m.saver);
const loaded = saver.then((s) => s.load()).then((r) => { mine = r.machines.sort((a, b) => b.added - a.added); gym = r.name; }).catch((e) => { console.error(e); failed = true; }).finally(() => { ready = true; changed(); });
// If the saved gym couldn't be read, never write over it.
const open = async () => { await loaded; if (failed) throw new Error("saved gym could not be read"); return saver; };

export async function save(id: string, patch: Partial<Saved> = {}) {
  const s = await open(), old = mine.find((m) => m.id === id), next: Saved = { id, added: Date.now(), ...old, ...patch };
  await s.put(next);
  mine = [next, ...mine.filter((m) => m.id !== id)].sort((a, b) => b.added - a.added); changed();
}
export async function remove(id: string) { await (await open()).del(id); mine = mine.filter((m) => m.id !== id); changed(); }
export async function setGymName(n: string) { n = n.trim().slice(0, 40); await (await open()).name(n); gym = n; changed(); }
export const useMine = () => useSyncExternalStore(sub, () => mine);
export const useReady = () => useSyncExternalStore(sub, () => ready);
export const useFailed = () => useSyncExternalStore(sub, () => failed);
export const useGymName = () => useSyncExternalStore(sub, () => gym);

export async function backup() {
  const text = JSON.stringify({ app: "gym-guide", version: 1, name: gym, machines: mine });
  if (NATIVE) return (await import("./saveApp.ts")).shareBackup(text);
  const a = document.createElement("a"), url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.href = url; a.download = "gym-guide-backup.json"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export async function restore(file: File, known: (id: string) => boolean) {
  const j = JSON.parse(await file.text());
  if (j?.app !== "gym-guide" || !Array.isArray(j.machines)) throw new Error("not a backup");
  const rows = j.machines.filter((m: any) => m && typeof m.id === "string" && known(m.id));
  for (const m of rows) await save(m.id, { added: Number(m.added) || Date.now(), ...(typeof m.note === "string" && { note: m.note }), ...(typeof m.photo === "string" && m.photo.startsWith("data:image/jpeg;base64,") && { photo: m.photo }) });
  if (typeof j.name === "string" && j.name && !gym) await setGymName(j.name);
  return rows.length as number;
}
