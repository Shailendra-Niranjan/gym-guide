// Android app: saved as ordinary files in the app's private folder. Clearing a browser can't touch
// them, and Android's own backup copies this folder to the user's Google account (see backup_rules.xml).
//   gym/gym.json       gym name + list of machines
//   gym/<id>.jpg       the user's photo of that machine
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import type { Saved, Saver } from "./store.ts";
const directory = Directory.Data, encoding = Encoding.UTF8, LIST = "gym/gym.json", SPARE = "gym/gym.old.json";
type Row = Omit<Saved, "photo"> & { photo?: boolean };
let list: { name: string; machines: Row[] } = { name: "", machines: [] };
const jpg = (id: string) => `gym/${id}.jpg`;
const read = async (path: string) => { const j = JSON.parse((await Filesystem.readFile({ path, directory, encoding })).data as string); if (!Array.isArray(j?.machines)) throw new Error("damaged"); return j as typeof list; };
const there = (path: string) => Filesystem.stat({ path, directory }).then(() => true, () => false);

// One change at a time. The old list is kept until the new one is safely written.
let queue: Promise<unknown> = Promise.resolve();
const next = <T,>(f: () => Promise<T>) => { const p = queue.then(f); queue = p.catch(() => {}); return p; };
async function write() {
  const NEW = "gym/gym.new.json";
  await Filesystem.writeFile({ path: NEW, directory, encoding, recursive: true, data: JSON.stringify(list) });
  if (await there(LIST)) { await Filesystem.deleteFile({ path: SPARE, directory }).catch(() => {}); await Filesystem.rename({ from: LIST, to: SPARE, directory, toDirectory: directory }); }
  await Filesystem.rename({ from: NEW, to: LIST, directory, toDirectory: directory });
}
export const saver: Saver = {
  load: () => next(async () => {
    if (!(await there(LIST)) && !(await there(SPARE))) return { name: "", machines: [] };
    list = await read(LIST).catch(() => read(SPARE));
    const machines = await Promise.all(list.machines.map(async (m): Promise<Saved> => ({ ...m, photo: m.photo ? await Filesystem.readFile({ path: jpg(m.id), directory }).then((r) => `data:image/jpeg;base64,${r.data}`, () => undefined) : undefined })));
    return { name: list.name, machines };
  }),
  put: ({ photo, ...m }) => next(async () => {
    if (photo) await Filesystem.writeFile({ path: jpg(m.id), directory, recursive: true, data: photo.slice(photo.indexOf(",") + 1) });
    list = { ...list, machines: [...list.machines.filter((x) => x.id !== m.id), { ...m, photo: !!photo }] }; await write();
  }),
  del: (id) => next(async () => { list = { ...list, machines: list.machines.filter((x) => x.id !== id) }; await write(); await Filesystem.deleteFile({ path: jpg(id), directory }).catch(() => {}); }),
  name: (name) => next(async () => { list = { ...list, name }; await write(); }),
};
/** Android apps can't "download" a file, so the backup opens the share sheet: Drive, WhatsApp, Files… */
export async function shareBackup(text: string) {
  const { Share } = await import("@capacitor/share");
  const { uri } = await Filesystem.writeFile({ path: "gym-guide-backup.json", directory: Directory.Cache, encoding, data: text });
  await Share.share({ title: "Gym Guide backup", files: [uri] }).catch((e) => { if (!/cancel/i.test(String(e?.message))) throw e; });
}
/** The phone's back button: go back a screen, or leave the app from the home screen. */
export async function backButton() {
  const { App } = await import("@capacitor/app");
  App.addListener("backButton", ({ canGoBack }) => {
    if (/^(#\/(gym.*)?)?$/.test(location.hash)) App.exitApp(); else if (canGoBack) history.back(); else location.replace("#/gym");
  });
}
