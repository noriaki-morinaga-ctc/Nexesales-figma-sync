import type { TimestampStatus } from './components/EvidenceViewerPane';

// 支払根拠資料ペインの表示・入力の決まりのうち、画面の部品から切り出して単体テストする純粋関数。
// 基本設計：支払根拠資料表示・支払根拠資料アップロード（5.項目一覧・6.イベント一覧）。

// ─── 表示タブ：削除した後の一覧 ───────────────────────────────────────────────
// 削除した資料を一覧から除き、表示順のまま No. を 1 から振り直します
// （表示 5.項目一覧 No.34「削除すると振り直す。」・6.イベント一覧 EV-06 ④）。
export const removeEvidenceAndRenumber = <T extends { id: string; no: number }>(
  list: readonly T[],
  id: string
): T[] => list.filter((f) => f.id !== id).map((f, i) => ({ ...f, no: i + 1 }));

// 削除した後に選ぶ資料の位置です。同じ位置を選び、末尾を消したときは 1 つ前を選びます（EV-06 ④）。
export const selectedIndexAfterDelete = (
  current: number,
  remainingCount: number
): number => Math.max(0, Math.min(current, remainingCount - 1));

// ─── 表示タブ：タイムスタンプ状態のバッジ ─────────────────────────────────────
// 表示 5.項目一覧 No.20「タイムスタンプ状態」の表示です。
//  ・1：未付与「タイムスタンプ 未付与」／2：付与待ち「タイムスタンプ 付与待ち」（アイコンを点滅させる）
//  ・3：付与済「タイムスタンプ 〔付与日〕」／9：エラー「タイムスタンプ 付与エラー」
//  ・付与期限を超過した請求書（TS付与期限超過検知日が入っている請求書）は、TS付与状況区分によらず
//    「タイムスタンプ 付与期限超過」と表示し、付与日・付与エラーはマウスオーバーで表示します。
export interface TimestampBadgeView {
  label: string;
  tone: 'green' | 'red' | 'gray';
  // アイコンを点滅させるか（付与待ちのとき）
  pulse: boolean;
  // マウスオーバーの文言（付与期限超過で、付与済・付与エラーのときだけ）
  title?: string;
}

export interface TimestampBadgeSource {
  timestampStatus?: TimestampStatus;
  timestampedAt?: string;
  // 付与期限超過か（TS付与期限超過検知日が入っているか）
  timestampOverdue?: boolean;
}

// 付与済・付与エラーのときの表示（付与期限超過のときはマウスオーバーに使います）
const grantedOrErrorLabelOf = (
  file: TimestampBadgeSource
): string | undefined => {
  if (file.timestampStatus === '付与済')
    return `タイムスタンプ ${file.timestampedAt ?? ''}`.trimEnd();
  if (file.timestampStatus === 'エラー') return 'タイムスタンプ 付与エラー';
  return undefined;
};

export const timestampBadgeOf = (
  file: TimestampBadgeSource
): TimestampBadgeView => {
  if (file.timestampOverdue)
    return {
      label: 'タイムスタンプ 付与期限超過',
      tone: 'red',
      pulse: false,
      title: grantedOrErrorLabelOf(file),
    };
  if (file.timestampStatus === '付与済')
    return {
      label: grantedOrErrorLabelOf(file) ?? '',
      tone: 'green',
      pulse: false,
    };
  if (file.timestampStatus === 'エラー')
    return {
      label: grantedOrErrorLabelOf(file) ?? '',
      tone: 'red',
      pulse: false,
    };
  if (file.timestampStatus === '待ち')
    return { label: 'タイムスタンプ 付与待ち', tone: 'gray', pulse: true };
  return { label: 'タイムスタンプ 未付与', tone: 'gray', pulse: false };
};

// ─── アップロードタブ：選択取消 ───────────────────────────────────────────────
// 資料区分ごとの 1 ファイルの選択を取り消した後の欄の並びです（アップロード 6.イベント一覧 EV-09）。
// 欄が 1 つのときは空に戻し（その 1 ファイルの未着・回収予定日・受領形態・発行日・備考も消す）、
// 欄が複数のときは、選択を取り消した欄を消します。空に戻した欄は makeEmpty で作ります。
export const clearSlotAt = <T>(
  list: readonly T[],
  index: number,
  makeEmpty: (prev: T) => T
): T[] => {
  if (index < 0 || index >= list.length) return [...list];
  if (list.length <= 1) return [makeEmpty(list[index])];
  return list.filter((_, i) => i !== index);
};

// ─── アップロードタブ：正式証憑格納済の間に請求書の欄・削除を止めるか ─────────────
// 止めるのは、正式証憑格納済が［登録］で確定していて（確定済み）、確定の後に［正式証憑格納］／［未着に戻す］を
// 一度も押していないときだけ（2026-11-20 共通セッション・確認ページ Q6）。
// ［登録］の前に［正式証憑格納］を押したときや、確定済みの回で［未着に戻す］を押してから、もう一度［正式証憑格納］を
// 押したときは止めない（選んだ正式な請求書の受領形態・発行日を入れ、格納とまとめて［登録］で確定できるようにする）。
export interface ResolvedLockSource {
  // 確定済みの正式証憑格納済か
  committedResolved: boolean;
  // 画面に出している正式証憑格納済か（確定前の切り替えを含む）
  effectiveResolved: boolean;
  // 確定の後に［正式証憑格納］／［未着に戻す］を押したか
  toggledSinceCommit: boolean;
}

export const isLockedByResolved = ({
  committedResolved,
  effectiveResolved,
  toggledSinceCommit,
}: ResolvedLockSource): boolean =>
  committedResolved && effectiveResolved && !toggledSinceCommit;

// ─── アップロードタブ：流用元の支払回数のカルーセルの ‹ › を押せるか ─────────────
// 押せないのは、①候補（前月の検印済の支払回数）が 1 つ以下のとき、②流用できないとき（検印済などで流用のエリアが非活性）。
// それ以外は常に押せて、押すと前後の回を選び、端では反対の端へ回る。
export const canStepReferenceRound = (
  candidateCount: number,
  canUseReference: boolean
): boolean => canUseReference && candidateCount > 1;

// ─── アップロードタブ：流用元の候補（前月支払の検印済の支払回数だけ。決定 No.5） ─────
export const checkedInReferenceRounds = (
  rounds: readonly { round: number; status: string }[]
): number[] => rounds.filter((r) => r.status === '検印済').map((r) => r.round);
