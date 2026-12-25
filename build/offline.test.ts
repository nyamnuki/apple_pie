import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { serviceWorker, type FileMarks } from './offline';

// 휴대폰의 저장 칸을 흉내 낸다: 칸 이름 → (주소 → 내용)
const HOME = 'https://site.test/app/';
type Box = Map<string, string>;
const abs = (key: string | { url: string }) => new URL(typeof key === 'string' ? key : key.url, HOME).href;
class Res {
  constructor(public body: string, public status = 200) {}
  json = async () => JSON.parse(this.body) as unknown;
}
function phone(site: Record<string, string>) {
  const boxes = new Map<string, Box>();
  let asked: string[] = [];
  const open = async (name: string) => {
    if (!boxes.has(name)) boxes.set(name, new Map());
    const box = boxes.get(name)!;
    return {
      match: async (key: string | { url: string }) => (box.has(abs(key)) ? new Res(box.get(abs(key))!) : undefined),
      put: async (key: string | { url: string }, res: Res) => void box.set(abs(key), res.body),
      keys: async () => [...box.keys()].map((url) => ({ url })),
      addAll: async (list: { url: string }[]) => {
        for (const r of list) {
          const path = abs(r).slice(HOME.length);
          if (!(path in site)) throw new Error(`404 ${path}`);
          asked.push(path);
          box.set(abs(r), site[path]);
        }
      },
    };
  };
  const caches = { open, keys: async () => [...boxes.keys()], delete: async (name: string) => boxes.delete(name), match: async () => undefined };
  // 새 버전의 서비스 워커를 설치하고 켠다. 이번에 내려받은 파일을 돌려준다
  const update = async (files: FileMarks, music: string[] = []) => {
    asked = [];
    const on: Record<string, (e: { waitUntil: (p: Promise<unknown>) => void }) => void> = {};
    const self = { addEventListener: (type: string, f: (typeof on)[string]) => (on[type] = f), skipWaiting: () => {}, clients: { claim: () => {} }, location: { href: `${HOME}sw.js`, origin: 'https://site.test' } };
    runInNewContext(serviceWorker(files, music), { self, caches, URL, Response: Res, Request: class { url: string; constructor(u: string) { this.url = abs(u); } }, Map, Promise, JSON });
    for (const type of ['install', 'activate']) {
      let work: Promise<unknown> = Promise.resolve();
      on[type]({ waitUntil: (p) => (work = p) });
      await work;
    }
    return [...asked].sort();
  };
  const app = () => [...boxes].filter(([name]) => name.startsWith('math-town-'));
  return { boxes, update, app };
}

describe('새 버전 설치', () => {
  const site: Record<string, string> = { '': '첫 화면', 'a.js': 'a1', 'pic.png': '그림', 'b-2.js': 'b2' };
  const first: FileMarks = { './': '', './a.js': 'A1', './pic.png': 'P1' };

  it('바뀐 파일과 첫 화면만 새로 받고, 나머지는 옛 칸에서 옮긴다', async () => {
    const p = phone(site);
    expect(await p.update(first)).toEqual(['', 'a.js', 'pic.png']);
    expect(await p.update({ './': '', './a.js': 'A2', './pic.png': 'P1', './b-2.js': 'B' })).toEqual(['', 'a.js', 'b-2.js']);
    const apps = p.app();
    expect(apps).toHaveLength(1); // 옛 칸은 지워진다
    expect([...apps[0][1].keys()].map((u) => u.slice(HOME.length)).sort()).toEqual(['', '__files', 'a.js', 'b-2.js', 'pic.png']);
    expect(apps[0][1].get(`${HOME}pic.png`)).toBe('그림');
  });

  it('이름표가 없던 옛 버전이나 칸에서 빠진 파일은 모두 새로 받는다', async () => {
    const p = phone(site);
    p.boxes.set('math-town-old', new Map([[`${HOME}a.js`, '아주 옛것']]));
    expect(await p.update(first)).toEqual(['', 'a.js', 'pic.png']);
    p.app()[0][1].delete(`${HOME}pic.png`); // 자리가 모자라 브라우저가 지운 파일
    expect(await p.update({ ...first, './b-2.js': 'B' })).toEqual(['', 'b-2.js', 'pic.png']);
  });

  it('받아 둔 음악은 아직 쓰는 것만, 목소리는 모두 남긴다', async () => {
    const p = phone(site);
    await p.update(first, ['./assets/night-1.mp3']);
    const box = p.app()[0][1];
    box.set(`${HOME}assets/night-1.mp3`, '밤');
    box.set(`${HOME}assets/cave-1.mp3`, '안 쓰는 동굴');
    box.set(`${HOME}voice/ko/x.mp3`, '하나');
    expect(await p.update({ ...first, './b-2.js': 'B' }, ['./assets/night-1.mp3', './assets/cave-2.mp3'])).toEqual(['', 'b-2.js']);
    const now = p.app()[0][1];
    expect(now.get(`${HOME}assets/night-1.mp3`)).toBe('밤');
    expect([...now.keys()].some((u) => u.includes('cave') || u.includes('voice'))).toBe(false);
    expect(p.boxes.get('math-voice')!.get(`${HOME}voice/ko/x.mp3`)).toBe('하나');
  });

  it('파일 하나라도 못 받으면 옛 버전이 그대로 남는다', async () => {
    const p = phone(site);
    await p.update(first);
    await expect(p.update({ ...first, './none.js': 'N' })).rejects.toThrow('404');
    expect(p.app().some(([, box]) => box.get(`${HOME}a.js`) === 'a1' && box.has(`${HOME}__files`))).toBe(true);
  });
});
