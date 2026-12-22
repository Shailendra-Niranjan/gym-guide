// Everything the user saves lives in this browser's IndexedDB. Nothing is sent anywhere.
import { useSyncExternalStore } from "react";
export interface Saved { id: string; photo?: string; added: number; note?: string }
let mine: Saved[] = [], ready = false;
const subs = new Set<() => void>();
const changed = () => subs.forEach((f) => f());

const db = new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open("gym-guide", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("machines", { keyPath: "id" });
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const tx = (await db).transaction("machines", mode), r = f(tx.objectStore("machines"));
  return new Promise((ok, no) => { tx.oncomplete = () => ok(r ? r.result : undefined); tx.onerror = tx.onabort = () => no(tx.error); });
}
const loaded = run<Saved[]>("readonly", (s) => s.getAll()).then((r) => { mine = (r ?? []).sort((a, b) => b.added - a.added); }).catch(() => {}).finally(() => { ready = true; changed(); });

export async function save(id: string, patch: Partial<Saved> = {}) {
  await loaded;
  const old = mine.find((m) => m.id === id), next: Saved = { id, added: Date.now(), ...old, ...patch };
  await run("readwrite", (s) => s.put(next));
  mine = [next, ...mine.filter((m) => m.id !== id)].sort((a, b) => b.added - a.added); changed();
  navigator.storage?.persist?.(); // ask the browser not to clear it when space is low
}
export async function remove(id: string) { await run("readwrite", (s) => s.delete(id)); mine = mine.filter((m) => m.id !== id); changed(); }
export const useMine = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => mine);
export const useReady = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => ready);

const NAME = "gym-guide-name";
const readName = () => { try { return localStorage.getItem(NAME) ?? ""; } catch { return ""; } };
export function setGymName(n: string) { try { localStorage.setItem(NAME, n.trim().slice(0, 40)); } catch { /* private mode */ } changed(); }
export const useGymName = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, readName);

export const backup = () => new Blob([JSON.stringify({ app: "gym-guide", version: 1, name: readName(), machines: mine })], { type: "application/json" });
export async function restore(file: File, known: (id: string) => boolean) {
  const j = JSON.parse(await file.text());
  if (j?.app !== "gym-guide" || !Array.isArray(j.machines)) throw new Error("not a backup");
  const rows = j.machines.filter((m: any) => m && typeof m.id === "string" && known(m.id));
  for (const m of rows) await save(m.id, { added: Number(m.added) || Date.now(), note: typeof m.note === "string" ? m.note : undefined, photo: typeof m.photo === "string" && m.photo.startsWith("data:image/") ? m.photo : undefined });
  if (typeof j.name === "string" && j.name && !readName()) setGymName(j.name);
  return rows.length as number;
}
