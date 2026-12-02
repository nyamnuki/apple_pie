// 녹음 다듬기: 앞뒤 빈 소리를 자르고 크기를 맞춰 mp3(모노 24kHz 48kbps)로 쓴다. import.mjs · record.mjs 가 함께 쓴다.
//
// 끝쪽: 숨소리·딸깍 소리처럼 0.12초보다 짧은 소리는 말이 아니므로 함께 자른다.
// ffmpeg silenceremove 의 start_duration 은 '0.12초 이어진 소리'를 찾으면 그 0.12초까지 지워 버려서
// (2026-12-02 받아쓰기로 확인: 문장 끝 '요'·'기' 가 잘려 있었음) 찾은 자리에서 0.12초를 되돌려 둔다.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const LEAD = 'silenceremove=start_periods=1:start_threshold=-45dB';
const KEEP = 0.12; // 끝에 남길 '이어진 소리' 길이 (초)
const FADE = 0.02; // 자른 자리에서 딸깍 소리가 나지 않게 살짝 줄인다

const ffmpeg = (args) => execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', ...args]);
const seconds = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());

/** 다듬은 길이(초): 앞쪽 빈 소리를 뺀 뒤, 끝에서 처음으로 0.12초 넘게 이어진 소리가 끝나는 자리까지 */
export function speechLength(src) {
  const dir = mkdtempSync(join(tmpdir(), 'voice-trim-'));
  try {
    const cut = join(dir, 'cut.wav');
    const plain = join(dir, 'plain.wav');
    ffmpeg(['-i', src, '-af', `${LEAD},areverse,silenceremove=start_periods=1:start_threshold=-40dB:start_duration=${KEEP},areverse`, cut]);
    ffmpeg(['-i', src, '-af', `${LEAD},areverse,silenceremove=start_periods=1:start_threshold=-40dB,areverse`, plain]);
    return Math.min(seconds(plain), seconds(cut) + KEEP);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** src 를 다듬어 out(mp3)에 쓴다 */
export function trimVoice(src, out) {
  const len = speechLength(src);
  ffmpeg(['-i', src, '-af',
    `${LEAD},atrim=end=${len.toFixed(3)},afade=t=out:st=${Math.max(0, len - FADE).toFixed(3)}:d=${FADE},loudnorm=I=-16:TP=-2:LRA=11`,
    '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '48k', out]);
}
