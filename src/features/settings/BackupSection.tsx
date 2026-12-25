import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Save, Download, Upload } from '../../components/icons';
import BigButton from '../../components/BigButton';
import { dateKey } from '../../utils/dates';
import { useGame } from '../../app/GameProvider';
import { useRoom } from '../room/RoomProvider';
import { backupText, parseSave } from '../../services/storage/gameSave';
import { bonusFromBackup, bonusStages, restoreBonus, type BonusStages } from '../bonus/bonus';
import { forgetSeen } from '../stickers/newStickers';
import { LESSONS } from '../../data/math/lessons';
import { useI18n } from '../../i18n';
import { downloadBlob } from '../../utils/download';
import { isPersisted, requestPersist } from '../../services/storage/persist';
import type { GameState } from '../../app/gameState';
import type { RoomLayout } from '../../types/furniture';
import { clearBonusScores } from '../bonus/score';
import { useSound } from '../../services/audio/SoundProvider';
import { backupRecords, recordsFromBackup, restoreRecords, type Records } from './records';
import { guessDevice, isStandalone } from './InstallSection';

type Step = { kind: 'idle' } | { kind: 'saved' } | { kind: 'bad' } | { kind: 'confirm'; data: { game: GameState; room: RoomLayout }; bonus: BonusStages | null; records: Records | null } | { kind: 'restored' };

// 어른 설정: 진행 상황을 파일로 저장하고, 파일에서 되살린다 (기기를 바꿀 때).
// 파일은 이 기기에만 내려받고, 어디로도 보내지 않는다. 되살리기 전에는 무엇이 들어 있는지 보여 주고 한 번 더 묻는다.
export default function BackupSection({ className }: { className: string }) {
  const { t, formatNumber } = useI18n();
  const { game, dispatch } = useGame();
  const { layout, dispatch: roomDispatch } = useRoom();
  const { reloadSettings } = useSound();
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const input = useRef<HTMLInputElement>(null);
  const [kept, setKept] = useState<boolean | null>(null); // 브라우저가 지우지 않게 지키는 중인지 (모르면 null)
  // 아이폰의 사파리 화면(홈 화면 앱이 아닐 때)은 요청과 상관없이 일주일 동안 쓰지 않은 사이트의 기록을 지울 수 있다
  const safariTab = guessDevice(navigator.userAgent, navigator.maxTouchPoints) === 'ios' && !isStandalone();
  useEffect(() => {
    void isPersisted().then(setKept);
  }, []);

  const download = () => {
    downloadBlob(new Blob([backupText(game, layout, bonusStages(), backupRecords())], { type: 'application/json' }), `math-town-backup-${dateKey(new Date())}.json`);
    setStep({ kind: 'saved' });
  };

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // 같은 파일을 다시 고를 수 있게
    if (!file) return;
    try {
      // 아주 큰 파일은 저장본이 아니다. 읽다가 실패해도 앱은 멈추지 않고 '읽을 수 없어요'를 보여 준다.
      const text = file.size < 1_000_000 ? await file.text() : '';
      const data = parseSave(text);
      setStep(data ? { kind: 'confirm', data, bonus: bonusFromBackup(text), records: recordsFromBackup(text) } : { kind: 'bad' });
    } catch {
      setStep({ kind: 'bad' });
    }
  };

  const restore = () => {
    if (step.kind !== 'confirm') return;
    restoreBonus(step.bonus);
    if (step.bonus) clearBonusScores(); // 이 기기의 지난번 결과가 파일에서 온 단계에 붙지 않게
    restoreRecords(step.records);
    if (step.records) reloadSettings();
    dispatch({ type: 'load', state: step.data.game });
    roomDispatch({ type: 'load', layout: step.data.room });
    forgetSeen();
    setStep({ kind: 'restored' });
  };

  return (
    <section aria-labelledby="backup-h" className={className}>
      <h2 id="backup-h" className="mb-2 flex items-center gap-2 text-2xl font-bold">
        <Save size={28} aria-hidden />
        {t('parent.backupTitle')}
      </h2>
      <p className="mb-3 text-lg">{t('parent.backupBody')}</p>
      {/* 이 기기에서 지켜지고 있는지: 아니면 어른이 직접 요청할 수 있다 (파이어폭스는 이때 허락을 묻는다) */}
      {safariTab ? (
        <p className="mb-3 rounded-2xl bg-cream/80 px-4 py-3 text-base font-semibold" data-safari-tab>
          {t('parent.iosMayDelete')}
        </p>
      ) : kept !== null && (
        <div className="mb-3 flex flex-col gap-2 rounded-2xl bg-cream/80 px-4 py-3" data-persisted={kept}>
          <p className="text-base">{t(kept ? 'parent.keptSafe' : 'parent.notKept')}</p>
          {!kept && (
            <BigButton variant="soft" onClick={() => requestPersist(false).then((ok) => setKept(ok ?? false))}>
              {t('parent.keepSafe')}
            </BigButton>
          )}
        </div>
      )}

      {step.kind === 'confirm' ? (
        <div role="alertdialog" aria-labelledby="backup-h" aria-describedby="backup-confirm" className="flex flex-col gap-3">
          <p id="backup-confirm" className="text-lg font-semibold">
            {t('parent.restoreConfirm', {
              lessons: formatNumber(step.data.game.completedLessons.length),
              total: formatNumber(LESSONS.length),
              stickers: formatNumber(step.data.game.stickers.length),
            })}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <BigButton variant="soft" onClick={() => setStep({ kind: 'idle' })}>
              {t('parent.cancel')}
            </BigButton>
            <BigButton onClick={restore}>{t('parent.restoreYes')}</BigButton>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <BigButton variant="soft" onClick={download}>
            <Download size={24} aria-hidden />
            {t('parent.backupButton')}
          </BigButton>
          <BigButton variant="soft" onClick={() => input.current?.click()}>
            <Upload size={24} aria-hidden />
            {t('parent.restoreButton')}
          </BigButton>
          <input ref={input} type="file" accept=".json,application/json" className="hidden" aria-label={t('parent.restoreButton')} onChange={pick} data-testid="restore-file" />
        </div>
      )}
      {step.kind !== 'idle' && step.kind !== 'confirm' && (
        <p role="status" className="mt-3 text-lg font-semibold">
          {t(step.kind === 'saved' ? 'parent.backupSaved' : step.kind === 'bad' ? 'parent.restoreBad' : 'parent.restoreDone')}
        </p>
      )}
    </section>
  );
}
