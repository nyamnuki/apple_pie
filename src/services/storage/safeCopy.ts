import { readString, removeKey, writeString } from './localStore';
import { BACKUP_KEY, SAVE_KEY, parseSave } from './gameSave';

// ===== 진행 상황의 두 번째 사본 =====
// 게임 저장은 localStorage 한 곳에만 있어서, 그 칸이 비면 아이의 기록이 모두 사라진다.
// 같은 기기 안의 다른 저장 공간(IndexedDB)에 한 벌 더 둔다. 앱을 열었는데 게임 저장이 비어 있거나 읽을 수 없을 때만 꺼내 쓴다.
//  - 읽을 수 있는 저장은 절대 덮어쓰지 않는다: 비어 있는 칸에만 도로 넣는다. 읽을 수 없던 글은 mathTown.save.backup 에 남긴다. 저장 형식도 그대로다 (칸의 글을 그대로 옮긴다)
//  - 놀이를 하나라도 끝낸 뒤부터 둔다. 어른 화면에서 진행 상황을 지우면 사본도 지운다
//  - 브라우저가 이 사이트의 자료를 통째로 지우면 사본도 함께 사라진다 (그래서 백업 파일이 따로 있다)
//  - 서버로 보내지 않는다
const DB = 'mathTown';
const STORE = 'copy';
const SLOT = 'latest';
const PREFIX = 'mathTown.';
const WAIT = 3000; // 저장 공간이 대답하지 않아도 앱은 열려야 한다 (ms)

export type Items = Record<string, string>; // 칸 이름 → 글

const within = <T,>(work: Promise<T>, fallback: T) => Promise.race([work.catch(() => fallback), new Promise<T>((done) => setTimeout(() => done(fallback), WAIT))]);

function open(): Promise<IDBDatabase> {
  return new Promise((done, fail) => {
    if (typeof indexedDB === 'undefined') return fail(new Error('none'));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => done(req.result);
    req.onerror = () => fail(req.error);
    req.onblocked = () => fail(new Error('blocked'));
  });
}
async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((done, fail) => {
      const tx = db.transaction(STORE, mode);
      const req = work(tx.objectStore(STORE));
      tx.oncomplete = () => done(req.result);
      tx.onerror = tx.onabort = () => fail(tx.error);
    });
  } finally {
    db.close();
  }
}

// 지금 이 앱의 칸 모두 (게임 저장이 없으면 null: 빈 것으로 사본을 덮지 않는다)
export function itemsNow(): Items | null {
  if (readString(SAVE_KEY) === null) return null;
  const out: Items = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      const text = key?.startsWith(PREFIX) ? readString(key) : null;
      if (key && text !== null) out[key] = text;
    }
  } catch {
    return null;
  }
  return out;
}

// 꺼낸 것이 쓸 수 있는 사본인지
export function usable(found: unknown): Items | null {
  if (typeof found !== 'object' || found === null || Array.isArray(found)) return null;
  const items = Object.fromEntries(Object.entries(found).filter((e): e is [string, string] => e[0].startsWith(PREFIX) && typeof e[1] === 'string'));
  return items[SAVE_KEY] && parseSave(items[SAVE_KEY]) ? items : null;
}

// 비어 있는 칸에만 도로 넣는다. 몇 칸을 넣었는지
export function putBack(items: Items): number {
  let n = 0;
  for (const [key, text] of Object.entries(items)) if (readString(key) === null && writeString(key, text)) n++;
  return n;
}

export async function keepCopy(): Promise<void> {
  const items = itemsNow();
  if (items) await run('readwrite', (s) => s.put(items, SLOT)).catch(() => undefined);
}
export async function dropCopy(): Promise<void> {
  await run('readwrite', (s) => s.delete(SLOT)).catch(() => undefined);
}

// 앱을 열 때 사본이 필요한지: 게임 저장이 비었거나 읽을 수 없다
export function needsRescue(): boolean {
  const text = readString(SAVE_KEY);
  return text === null || parseSave(text) === null;
}
// 사본에서 되살린다. 저장이 멀쩡하면 아무것도 하지 않는다
export async function rescue(): Promise<boolean> {
  const items = usable(await within(run<unknown>('readonly', (s) => s.get(SLOT)), null));
  if (!items || !needsRescue()) return false;
  const broken = readString(SAVE_KEY);
  if (broken !== null) {
    writeString(BACKUP_KEY, broken);
    removeKey(SAVE_KEY);
  }
  return putBack(items) > 0;
}
