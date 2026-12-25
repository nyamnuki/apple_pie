import { beforeEach, describe, expect, it, vi } from 'vitest';
import { backupRecords, recordsFromBackup, restoreRecords } from './records';

const box = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => box.set(k, v), removeItem: (k: string) => box.delete(k) });

describe('백업에 담는 어른 화면 기록과 설정', () => {
  beforeEach(() => box.clear());

  it('있는 칸만 담고, 다른 기기에서 그대로 되살린다', () => {
    box.set('mathTown.playTime', '{"2026-12-25":60}');
    box.set('mathTown.settings', '{"mathLevel":"hard"}');
    box.set('mathTown.locale', 'ko');
    const file = JSON.stringify({ records: backupRecords() });
    expect(Object.keys(backupRecords()).sort()).toEqual(['mathTown.playTime', 'mathTown.settings']);
    box.clear();
    box.set('mathTown.mistakes', '이 기기의 옛 기록');
    restoreRecords(recordsFromBackup(file));
    expect(Object.fromEntries(box)).toEqual({ 'mathTown.playTime': '{"2026-12-25":60}', 'mathTown.settings': '{"mathLevel":"hard"}' });
  });

  it('기록이 없던 옛 파일이면 이 기기의 것을 그대로 두고, 설정이 없는 파일이면 설정만 그대로 둔다', () => {
    box.set('mathTown.playTime', 'a');
    box.set('mathTown.settings', 'b');
    restoreRecords(recordsFromBackup('{"game":{}}'));
    expect(box.size).toBe(2);
    restoreRecords(recordsFromBackup('{"records":{}}'));
    expect(Object.fromEntries(box)).toEqual({ 'mathTown.settings': 'b' });
  });

  it('모르는 칸, 글이 아닌 값, 너무 긴 글은 버린다', () => {
    expect(recordsFromBackup(JSON.stringify({ records: { 'mathTown.save': 'x', other: 'y', 'mathTown.playTime': 3, 'mathTown.mistakes': 'z'.repeat(60_000), 'mathTown.bonusLast': '{}' } }))).toEqual({ 'mathTown.bonusLast': '{}' });
    expect(recordsFromBackup('아무 글')).toBeNull();
    expect(recordsFromBackup('{"records":[]}')).toBeNull();
  });
});
