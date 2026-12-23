// Website: saved in the browser's IndexedDB.
import type { Saved, Saver } from "./store.ts";
const db = new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open("gym-guide", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("machines", { keyPath: "id" });
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const tx = (await db).transaction("machines", mode), r = f(tx.objectStore("machines"));
  return new Promise((ok, no) => { tx.oncomplete = () => ok(r ? r.result : undefined); tx.onerror = tx.onabort = () => no(tx.error); });
}
const NAME = "gym-guide-name";
export const saver: Saver = {
  async load() {
    let name = ""; try { name = localStorage.getItem(NAME) ?? ""; } catch { /* private mode */ }
    return { name, machines: (await run<Saved[]>("readonly", (s) => s.getAll())) ?? [] };
  },
  async put(m) { await run("readwrite", (s) => s.put(m)); navigator.storage?.persist?.(); /* ask the browser not to clear it when space is low */ },
  async del(id) { await run("readwrite", (s) => s.delete(id)); },
  async name(n) { try { localStorage.setItem(NAME, n); } catch { /* private mode */ } },
};
