import { describe, expect, it } from 'vitest';

import {
  isCollectionDateBeforeToday,
  isPaymentUnarrived,
  isSubstituteEvidence,
  roundUnarrivedStateOf,
} from './evidenceUnarrived';

const formal = { kind: '請求書' };
const substitute = { kind: '請求書', notReceived: true };
const contractSubstitute = { kind: '覚書・契約書', notReceived: true };
const quotation = { kind: '見積書' };

describe('代替証憑の判定', () => {
  it('未着の請求書だけが代替証憑', () => {
    expect(isSubstituteEvidence(substitute)).toBe(true);
    // 覚書・契約書の未着は 2026-11-02 に廃止したため、未着フラグがあっても代替証憑にしない
    expect(isSubstituteEvidence(contractSubstitute)).toBe(false);
    expect(isSubstituteEvidence(formal)).toBe(false);
    // 見積書などは未着フラグを持たない
    expect(isSubstituteEvidence({ kind: '見積書', notReceived: true })).toBe(
      false
    );
  });
});

// 正式証憑格納済は支払回数単位（2026-11-05 共通セッション）
describe('支払回数の未着の状態', () => {
  it('代替証憑が無ければ、正式証憑格納済のフラグによらず未着なし', () => {
    expect(roundUnarrivedStateOf([formal, quotation], false)).toBe('未着なし');
    expect(roundUnarrivedStateOf([formal, quotation], true)).toBe('未着なし');
    expect(roundUnarrivedStateOf([], false)).toBe('未着なし');
  });

  it('覚書・契約書の未着フラグだけでは未着にしない', () => {
    expect(roundUnarrivedStateOf([formal, contractSubstitute], false)).toBe(
      '未着なし'
    );
  });

  it('代替証憑があれば、正式証憑格納済にするまで未着', () => {
    expect(roundUnarrivedStateOf([formal, substitute], false)).toBe('未着');
    expect(roundUnarrivedStateOf([formal, substitute], true)).toBe(
      '正式証憑格納済'
    );
  });

  it('支払の「未着請求書有」は、請求書の代替証憑があり正式証憑格納済でないとき', () => {
    expect(isPaymentUnarrived([formal, substitute], false)).toBe(true);
    expect(isPaymentUnarrived([formal, substitute], true)).toBe(false);
    expect(isPaymentUnarrived([formal, contractSubstitute], false)).toBe(false);
    expect(isPaymentUnarrived([formal], false)).toBe(false);
  });
});

// 2026-11-10 Q05：回収予定日は当日以降（当日を含む）
describe('回収予定日の入力チェック', () => {
  const now = new Date(2026, 10, 10, 15, 30);

  it('当日より前はエラー', () => {
    expect(isCollectionDateBeforeToday('2026/11/09', now)).toBe(true);
    expect(isCollectionDateBeforeToday('2025/12/31', now)).toBe(true);
  });

  it('当日・当日より後はエラーにしない', () => {
    expect(isCollectionDateBeforeToday('2026/11/10', now)).toBe(false);
    expect(isCollectionDateBeforeToday('2026-11-11', now)).toBe(false);
    expect(isCollectionDateBeforeToday('2026/12/1', now)).toBe(false);
  });

  it('未入力・解釈できない値は対象外（未入力は別のチェックで出す）', () => {
    expect(isCollectionDateBeforeToday('', now)).toBe(false);
    expect(isCollectionDateBeforeToday(undefined, now)).toBe(false);
    expect(isCollectionDateBeforeToday('2026/02/30', now)).toBe(false);
    expect(isCollectionDateBeforeToday('abc', now)).toBe(false);
  });
});
