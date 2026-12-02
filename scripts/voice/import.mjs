// 웹에서 녹음해 온 파일을 앱에 넣는다 (docs/VOICE_BROWSER_TASK.md 로 녹음한 것).
//
// 쓰는 법 (둘 중 하나):
//   A) 번호 이름 파일:  node scripts/voice/import.mjs <녹음 폴더> ko
//      폴더 안의 001.mp3, 002.mp3 … 를 docs/voice/<언어>-lines.json 의 번호와 짝짓는다.
//   B) ElevenLabs 이름 그대로 + 순서 기록:  node scripts/voice/import.mjs <녹음 폴더> ko --order <순서.txt>
//      ElevenLabs 가 붙인 이름(ElevenLabs_2026-11-27T09_00_57_…mp3)의 시각 순서로 파일을 늘어놓고,
//      순서.txt 의 번호(한 줄에 하나, 줄 맨 앞의 숫자)와 하나씩 짝짓는다.
//      (웹 작업이 문장마다 '마지막 것 하나만' 내려받고, 내려받은 번호를 순서대로 알려 준 것)
//      파일 수와 번호 수가 다르면 아무것도 넣지 않고 멈춘다.
//
// 넣을 때: 앞뒤 빈 소리를 자르고 크기를 맞춰 public/voice/<언어>/ 에 넣고, src/data/voice/<언어>.json 에 '문장 → 파일' 을 적는다.
// 이미 넣은 문장도 새 파일이 있으면 바꾼다. 소리 길이가 문장 길이와 너무 다르면 '확인' 으로 알려 준다 (짝이 어긋났을 수 있다).
// --dry 를 주면 짝과 확인만 보여 주고 넣지 않는다.
// 필요한 것: ffmpeg
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const [, v] = args.splice(i, 2);
  return v;
};
const dry = args.includes('--dry') && args.splice(args.indexOf('--dry'), 1);
const orderPath = flag('--order');
const [srcDir, locale = 'ko'] = args;
if (!srcDir) {
  console.error('쓰는 법: node scripts/voice/import.mjs <녹음 폴더> ko [--order 순서.txt] [--dry]');
  process.exit(1);
}
const root = resolve(import.meta.dirname, '../..');
const list = JSON.parse(readFileSync(join(root, 'docs', 'voice', `${locale}-lines.json`), 'utf8'));
const textOf = new Map(list.map((l) => [l.no, l.text]));
const outDir = join(root, 'public', 'voice', locale);
const manifestPath = join(root, 'src', 'data', 'voice', `${locale}.json`);
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
const AUDIO = /\.(mp3|wav|m4a|ogg)$/i;

// 폴더 안 파일 이름 (이름에 깨진 글자가 있어도 읽을 수 있게: 바이트로 읽어 임시 폴더에 안전한 이름으로 옮겨 쓴다)
const stage = mkdtempSync(join(tmpdir(), 'voice-import-'));
process.on('exit', () => rmSync(stage, { recursive: true, force: true }));
const entries = readdirSync(srcDir, { encoding: 'buffer' }).map((raw, i) => ({ name: raw.toString('utf8'), raw, i }));
const pathOf = (e) => {
  const p = join(stage, `${e.i}${/\.\w+$/.exec(e.name)?.[0] ?? ''}`);
  if (!existsSync(p)) copyFileSync(Buffer.concat([Buffer.from(resolve(srcDir) + '/'), e.raw]), p);
  return p;
};

// 번호 → 파일
const files = new Map();
if (orderPath) {
  // ElevenLabs 이름의 시각(…T09_00_57…) 순서. 같은 시각이면 '(2)' 같은 꼬리 순서
  const stamp = (f) => /T(\d\d)_(\d\d)_(\d\d)/.exec(f)?.slice(1).join('') ?? '';
  const found = entries.filter((e) => AUDIO.test(e.name) && stamp(e.name));
  found.sort((a, b) => stamp(a.name).localeCompare(stamp(b.name)) || a.name.localeCompare(b.name, 'en', { numeric: true }));
  const order = readFileSync(orderPath, 'utf8').split(/\r?\n/).map((l) => /^\s*0*(\d+)/.exec(l)?.[1]).filter(Boolean).map(Number);
  const bad = order.filter((n) => !textOf.has(n));
  if (bad.length) {
    console.error(`목록에 없는 번호: ${bad.join(', ')}`);
    process.exit(1);
  }
  if (found.length !== order.length) {
    console.error(`파일 ${found.length}개와 순서 기록 ${order.length}개가 달라 짝을 지을 수 없어요. 아무것도 넣지 않았어요.`);
    console.error('(한 문장에 파일이 2개 이상 내려받아졌거나, 기록에서 빠진 번호가 있어요. 남는 파일을 지우거나 기록을 고쳐 주세요.)');
    process.exit(1);
  }
  // 같은 번호가 여러 번 나오면 나중 것을 쓴다 (다시 녹음한 것)
  order.forEach((no, i) => files.set(no, pathOf(found[i])));
} else {
  for (const e of entries) {
    const m = /^0*(\d+)\b.*\.(mp3|wav|m4a|ogg)$/i.exec(e.name);
    if (m) files.set(Number(m[1]), pathOf(e));
  }
}

// 소리 길이 확인: 짧은 낱말은 길게 읽을 수 있으니 넉넉히 (지금까지 녹음: 1글자에 0.1초 ~ 낱말 1~2초)
const seconds = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const odd = [];
for (const [no, f] of [...files].sort((a, b) => a[0] - b[0])) {
  const text = textOf.get(no);
  if (!text) continue;
  const s = seconds(f);
  if (s < 0.06 * text.length || s > 1.5 + 0.25 * text.length) odd.push(`${String(no).padStart(3, '0')} (${s.toFixed(1)}초, ${text.length}글자) ${text.slice(0, 30)}`);
}
if (odd.length) console.log(`확인: 소리 길이가 문장과 잘 안 맞는 것 ${odd.length}개 (짝이 어긋났는지 들어 보세요)\n  ${odd.join('\n  ')}`);
if (dry) {
  console.log(`짝 ${files.size}개 (--dry: 넣지 않음)`);
  process.exit(0);
}

mkdirSync(outDir, { recursive: true });
let added = 0;
const missing = [];
for (const { no, text } of list) {
  const src = files.get(no);
  if (!src) {
    if (!manifest[text]) missing.push(no);
    continue;
  }
  const file = `${createHash('sha1').update(`web|${text}|${readFileSync(src).length}`).digest('hex').slice(0, 12)}.mp3`;
  // 앞뒤 빈 소리 자르기 (끝쪽은 숨소리·딸깍 소리처럼 0.12초보다 짧은 소리도 함께 자른다), 크기 맞추기, 모노 24kHz 48kbps (record.mjs 와 같게)
  execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-i', src,
    '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-40dB:start_duration=0.12,areverse,loudnorm=I=-16:TP=-2:LRA=11',
    '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '48k', join(outDir, file)]);
  manifest[text] = file;
  added++;
}
// 목록에 없는 문장·파일은 지운다
const texts = new Set(list.map((l) => l.text));
for (const t of Object.keys(manifest)) if (!texts.has(t)) delete manifest[t];
writeFileSync(manifestPath, JSON.stringify(Object.fromEntries(Object.entries(manifest).sort()), null, 1) + '\n');
const keep = new Set(Object.values(manifest));
for (const f of readdirSync(outDir)) if (!keep.has(f)) rmSync(join(outDir, f));
console.log(`넣음 ${added}개, 앱 전체 녹음 ${Object.keys(manifest).length}/${list.length}개`);
if (missing.length) console.log(`아직 녹음 없는 번호 ${missing.length}개: ${missing.slice(0, 40).join(', ')}${missing.length > 40 ? ' …' : ''}`);
