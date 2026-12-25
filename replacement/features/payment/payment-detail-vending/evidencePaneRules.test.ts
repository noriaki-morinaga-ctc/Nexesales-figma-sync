import { describe, expect, it } from 'vitest';

import {
  canStepReferenceRound,
  checkedInReferenceRounds,
  clearSlotAt,
  isLockedByResolved,
  removeEvidenceAndRenumber,
  selectedIndexAfterDelete,
  timestampBadgeOf,
} from './evidencePaneRules';

describe('表示タブ：削除した後の No. の振り直し（表示 No.34・EV-06 ④）', () => {
  const list = [
    { id: 'a', no: 1 },
    { id: 'b', no: 2 },
    { id: 'c', no: 3 },
    { id: 'd', no: 4 },
  ];

  it('途中の資料を削除すると、欠番を作らずに 1 から振り直す', () => {
    expect(removeEvidenceAndRenumber(list, 'b')).toEqual([
      { id: 'a', no: 1 },
      { id: 'c', no: 2 },
      { id: 'd', no: 3 },
    ]);
  });

  it('先頭・末尾を削除しても 1 から振り直す', () => {
    expect(removeEvidenceAndRenumber(list, 'a').map((f) => f.no)).toEqual([
      1, 2, 3,
    ]);
    expect(removeEvidenceAndRenumber(list, 'd').map((f) => f.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('元の一覧は変えない', () => {
    removeEvidenceAndRenumber(list, 'b');
    expect(list.map((f) => f.no)).toEqual([1, 2, 3, 4]);
  });

  it('削除した後は同じ位置を選び、末尾を消したときは 1 つ前を選ぶ', () => {
    expect(selectedIndexAfterDelete(1, 3)).toBe(1);
    expect(selectedIndexAfterDelete(3, 3)).toBe(2);
    expect(selectedIndexAfterDelete(0, 0)).toBe(0);
  });
});

describe('表示タブ：タイムスタンプ状態の表示（表示 No.20）', () => {
  it('TS付与状況区分ごとの表示', () => {
    expect(timestampBadgeOf({ timestampStatus: '未付与' })).toEqual({
      label: 'タイムスタンプ 未付与',
      tone: 'gray',
      pulse: false,
    });
    expect(timestampBadgeOf({ timestampStatus: '待ち' })).toEqual({
      label: 'タイムスタンプ 付与待ち',
      tone: 'gray',
      pulse: true,
    });
    expect(
      timestampBadgeOf({
        timestampStatus: '付与済',
        timestampedAt: '2026/07/10',
      })
    ).toEqual({
      label: 'タイムスタンプ 2026/07/10',
      tone: 'green',
      pulse: false,
    });
    expect(timestampBadgeOf({ timestampStatus: 'エラー' })).toEqual({
      label: 'タイムスタンプ 付与エラー',
      tone: 'red',
      pulse: false,
    });
  });

  it('付与期限超過で付与済のときは、付与期限超過と表示し、付与日をマウスオーバーで出す', () => {
    expect(
      timestampBadgeOf({
        timestampStatus: '付与済',
        timestampedAt: '2025/08/20',
        timestampOverdue: true,
      })
    ).toEqual({
      label: 'タイムスタンプ 付与期限超過',
      tone: 'red',
      pulse: false,
      title: 'タイムスタンプ 2025/08/20',
    });
  });

  it('付与期限超過で付与エラーのときは、付与期限超過と表示し、付与エラーをマウスオーバーで出す', () => {
    expect(
      timestampBadgeOf({ timestampStatus: 'エラー', timestampOverdue: true })
    ).toEqual({
      label: 'タイムスタンプ 付与期限超過',
      tone: 'red',
      pulse: false,
      title: 'タイムスタンプ 付与エラー',
    });
  });

  it('付与期限超過で未付与・付与待ちのときは、付与期限超過と表示し、マウスオーバーは出さない', () => {
    expect(
      timestampBadgeOf({ timestampStatus: '待ち', timestampOverdue: true })
    ).toEqual({
      label: 'タイムスタンプ 付与期限超過',
      tone: 'red',
      pulse: false,
      title: undefined,
    });
    expect(
      timestampBadgeOf({ timestampStatus: '未付与', timestampOverdue: true })
        .title
    ).toBeUndefined();
  });
});

describe('アップロードタブ：選択取消（アップロード EV-09・No.71）', () => {
  interface Slot {
    id: string;
    fileName: string;
    memo: string;
  }
  const emptyOf = (prev: Slot): Slot => ({
    id: prev.id,
    fileName: '',
    memo: '',
  });
  const one: Slot[] = [{ id: 'o1', fileName: '台帳.xlsx', memo: '6月分' }];
  const many: Slot[] = [
    { id: 'o1', fileName: '台帳.xlsx', memo: '6月分' },
    { id: 'o2', fileName: '明細.pdf', memo: '' },
    { id: 'o3', fileName: '', memo: '' },
  ];

  it('欄が 1 つのときは空に戻し、備考も消す', () => {
    expect(clearSlotAt(one, 0, emptyOf)).toEqual([
      { id: 'o1', fileName: '', memo: '' },
    ]);
  });

  it('欄が複数のときは、選択を取り消した欄を消す', () => {
    expect(clearSlotAt(many, 1, emptyOf).map((s) => s.id)).toEqual([
      'o1',
      'o3',
    ]);
    expect(clearSlotAt(many, 0, emptyOf).map((s) => s.id)).toEqual([
      'o2',
      'o3',
    ]);
  });

  it('見つからない位置を渡したときは何も変えない', () => {
    expect(clearSlotAt(many, -1, emptyOf)).toEqual(many);
  });
});

// 正式証憑格納済の間に請求書の欄・削除を止めるか（確認ページ Q6）
describe('isLockedByResolved', () => {
  it('［登録］の前に［正式証憑格納］を押したときは止めない（選んだ正式な請求書の受領形態・発行日を入れられる）', () => {
    // ①正式な請求書を選ぶ ②［正式証憑格納］を押す（確定前）
    expect(
      isLockedByResolved({
        committedResolved: false,
        effectiveResolved: true,
        toggledSinceCommit: true,
      })
    ).toBe(false);
  });

  it('［登録］で格納を確定した後は止める', () => {
    // ④［登録］で確定 → 確定済みで、確定の後に切り替えていない
    expect(
      isLockedByResolved({
        committedResolved: true,
        effectiveResolved: true,
        toggledSinceCommit: false,
      })
    ).toBe(true);
  });

  it('確定後に［未着に戻す］を押すと止めない（解除できる）', () => {
    expect(
      isLockedByResolved({
        committedResolved: true,
        effectiveResolved: false,
        toggledSinceCommit: true,
      })
    ).toBe(false);
  });

  it('確定済みの回で［未着に戻す］→［正式証憑格納］と押し直したときも、［登録］までは止めない', () => {
    expect(
      isLockedByResolved({
        committedResolved: true,
        effectiveResolved: true,
        toggledSinceCommit: true,
      })
    ).toBe(false);
  });

  it('未着の間は止めない', () => {
    expect(
      isLockedByResolved({
        committedResolved: false,
        effectiveResolved: false,
        toggledSinceCommit: false,
      })
    ).toBe(false);
  });
});

// 流用元の支払回数のカルーセルの ‹ › を押せるか
describe('canStepReferenceRound', () => {
  it('候補が 2 つ以上で流用できるときは押せる', () => {
    expect(canStepReferenceRound(7, true)).toBe(true);
    expect(canStepReferenceRound(2, true)).toBe(true);
  });

  it('候補が 1 つだけ（または 0 件）のときは押せない', () => {
    expect(canStepReferenceRound(1, true)).toBe(false);
    expect(canStepReferenceRound(0, true)).toBe(false);
  });

  it('流用できないとき（検印済などで流用のエリアが非活性）は押せない', () => {
    expect(canStepReferenceRound(7, false)).toBe(false);
  });
});

// 流用元の候補（決定 No.5）と、候補 0 件のときの ‹ ›（B-10）
describe('流用元の候補', () => {
  it('検印済の支払回数だけを候補にする', () => {
    expect(
      checkedInReferenceRounds([
        { round: 1, status: '検印済' },
        { round: 2, status: '検印待ち' },
        { round: 3, status: '検印済' },
      ])
    ).toEqual([1, 3]);
  });

  it('検印済の支払回数が無いときは候補 0 件で、‹ › は押せない', () => {
    const candidates = checkedInReferenceRounds([
      { round: 1, status: '承認待ち' },
    ]);
    expect(candidates).toEqual([]);
    expect(canStepReferenceRound(candidates.length, true)).toBe(false);
  });
});
