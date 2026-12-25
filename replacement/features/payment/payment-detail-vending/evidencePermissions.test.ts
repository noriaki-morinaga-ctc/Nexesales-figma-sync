import { describe, expect, it } from 'vitest';

import {
  allowedEvidenceOperations,
  canChangeUnarrivedState,
  evidenceDeleteScopeOf,
  evidenceLockedReason,
  evidencePartialNotice,
  evidenceDeleteLockedReason,
  evidenceResolveBlockedReason,
  evidenceUnarrivedResolvedReason,
  hasAnyEvidenceEditRight,
  initialEvidenceTabOf,
  isLateFormalRegistrant,
  operationOfKind,
  uploadTabBlockedReason,
} from './evidencePermissions';

const ops = (...args: Parameters<typeof allowedEvidenceOperations>) =>
  [...allowedEvidenceOperations(...args)].sort();

// 基本設計：支払根拠資料アップロード 7「登録」の権限チェック
describe('実施者 × 支払のステータス × 資料区分の登録権限', () => {
  it('未申請・承認差戻し・検印差戻しは申請者が全種別を登録できる', () => {
    for (const status of ['未申請', '差戻し', '検印差戻し'] as const) {
      expect(allowedEvidenceOperations(status, '申請者').size).toBe(6);
      expect(allowedEvidenceOperations(status, '営業企画部').size).toBe(0);
    }
  });

  it('支払無しは全員が登録できない', () => {
    for (const role of [
      '申請者',
      '営業企画部',
      '検印者（APM）',
      '承認者',
    ] as const) {
      expect(allowedEvidenceOperations('支払無し', role).size).toBe(0);
    }
  });

  it('承認待ちは誰も登録できない（ASD の結論）', () => {
    expect(ops('承認待ち', '営業企画部')).toEqual([]);
    expect(ops('承認待ち', '申請者')).toEqual([]);
  });

  it('検印待ちは誰も登録できない（ASD の結論）', () => {
    expect(ops('検印待ち', '検印者（APM）')).toEqual([]);
    expect(ops('検印待ち', '営業企画部')).toEqual([]);
  });

  it('検印者（APM）に全ステータスで全資料を登録できる特別扱いは無い', () => {
    expect(ops('未申請', '検印者（APM）')).toEqual([]);
    expect(ops('検印済', '検印者（APM）')).toEqual([]);
  });

  it('検印済は承認者が未着に対応する正式な資料のみ（営業企画部は登録できない）', () => {
    expect(ops('検印済', '承認者')).toEqual(['未着請求書']);
    expect(ops('検印済', '営業企画部')).toEqual([]);
    expect(ops('検印済', '申請者')).toEqual([]);
    expect(isLateFormalRegistrant('検印済', '承認者')).toBe(true);
    expect(isLateFormalRegistrant('検印待ち', '承認者')).toBe(false);
  });

  it('EDI登録済み・AIC登録済みは登録できない（設計は未決のためモックのまま）', () => {
    expect(ops('EDI登録済み', '申請者')).toEqual([]);
    expect(ops('AIC登録済み', '承認者')).toEqual([]);
  });

  it('資料区分から編集・削除に必要な権限を引ける', () => {
    expect(operationOfKind('請求書')).toBe('請求書');
    expect(operationOfKind('その他の資料')).toBe('その他根拠資料');
  });
});

// 基本設計：支払根拠資料表示 補足_ステータス別の実行可能なオペレーション（削除）
describe('表示タブの削除', () => {
  const formalInvoice = { kind: '請求書' };
  const lateInvoice = { kind: '請求書', afterSeal: true };
  const substitute = { kind: '請求書', notReceived: true };
  const other = { kind: 'その他の資料' };
  const canDelete = (...args: Parameters<typeof evidenceDeleteScopeOf>) =>
    evidenceDeleteScopeOf(...args).canDelete;

  it('検印前に登録した資料は、未申請・承認差戻し・検印差戻しの申請者だけが削除できる', () => {
    for (const status of ['未申請', '差戻し', '検印差戻し'] as const) {
      expect(canDelete(status, '申請者', formalInvoice)).toBe(true);
      expect(canDelete(status, '申請者', substitute)).toBe(true);
      expect(canDelete(status, '検印者（APM）', formalInvoice)).toBe(false);
    }
    for (const status of [
      '承認待ち',
      '検印待ち',
      '検印済',
      '支払無し',
    ] as const)
      expect(canDelete(status, '申請者', formalInvoice)).toBe(false);
  });

  it('承認者（検印済）は、検印後に登録した請求書だけを削除できる', () => {
    expect(canDelete('検印済', '承認者', lateInvoice)).toBe(true);
    expect(canDelete('検印済', '承認者', formalInvoice)).toBe(false);
    expect(canDelete('検印済', '承認者', substitute)).toBe(false);
    expect(
      canDelete('検印済', '承認者', { kind: '見積書', afterSeal: true })
    ).toBe(false);
    expect(canDelete('検印済', '検印者（APM）', lateInvoice)).toBe(false);
  });

  it('検印後に登録した資料は、承認者以外は削除できない', () => {
    const scope = evidenceDeleteScopeOf('未申請', '申請者', lateInvoice);
    expect(scope.canDelete).toBe(false);
    expect(scope.blockedReason).toBe('検印後の根拠資料は削除できません。');
  });

  it('支払回数が正式証憑格納済のときは、誰も削除できない（先に未着に戻す）', () => {
    const scope = evidenceDeleteScopeOf('検印済', '承認者', lateInvoice, true);
    expect(scope.canDelete).toBe(false);
    expect(scope.blockedReason).toBe(
      '正式証憑格納済のため、根拠資料を削除できません。\n未着に戻した後、削除をしてください。'
    );
  });

  it('削除できないときの文言は表 5 のとおり', () => {
    const reason = (
      st: Parameters<typeof evidenceDeleteScopeOf>[0],
      r: Parameters<typeof evidenceDeleteScopeOf>[1],
      f = other,
      resolved = false
    ) => evidenceDeleteScopeOf(st, r, f, resolved).blockedReason;
    expect(reason('承認待ち', '申請者')).toBe(
      '承認待ちのため、根拠資料を削除できません。\n削除する場合は、支払申請の取戻しをしてください。'
    );
    expect(reason('未申請', '承認者')).toBe(
      '申請者以外は根拠資料を削除できません。'
    );
    expect(reason('検印済', '申請者')).toBe(
      '承認者以外は根拠資料を削除できません。'
    );
    expect(reason('支払無し', '申請者')).toBe(
      '支払無しのため、根拠資料を削除できません。'
    );
    expect(reason('検印済', '承認者', other)).toBe(
      '検印前に登録された根拠資料は削除できません。'
    );
  });

  it('営業企画部（承認待ち）・支払無しは削除できない', () => {
    expect(canDelete('承認待ち', '営業企画部', other)).toBe(false);
    expect(hasAnyEvidenceEditRight('支払無し', '申請者')).toBe(false);
    expect(
      evidenceDeleteScopeOf('支払無し', '申請者', formalInvoice).blockedReason
    ).toBe('支払無しのため、根拠資料を削除できません。');
  });
});

// 正式証憑格納済は支払回数単位で、上司・承認者が手で切り替える（2026-11-05 共通セッション）
describe('正式証憑格納済の切り替えの権限', () => {
  const canChange = canChangeUnarrivedState;

  it('検印前は申請者でも切り替えられない', () => {
    for (const status of ['未申請', '差戻し', '検印差戻し'] as const)
      expect(canChange(status, '申請者')).toBe(false);
  });

  it('検印済は承認者だけが切り替えられる', () => {
    expect(canChange('検印済', '承認者')).toBe(true);
    expect(canChange('検印済', '営業企画部')).toBe(false);
    expect(canChange('検印済', '検印者（APM）')).toBe(false);
    expect(canChange('検印済', '申請者')).toBe(false);
  });

  it('切り替えられないときの案内', () => {
    expect(evidenceResolveBlockedReason('検印済')).toBe(
      '正式証憑格納は承認者が実施します。'
    );
    expect(evidenceResolveBlockedReason('未申請')).toBe(
      '検印前に正式な請求書を受領した場合は、支払申請の取戻しをして、代替証憑を削除してから、再度申請してください。'
    );
    expect(evidenceUnarrivedResolvedReason('登録')).toBe(
      '正式証憑格納済のため、根拠資料を登録できません。\n未着に戻した後、登録をしてください。'
    );
  });
});

describe('案内文', () => {
  it('削除できないときの案内（取戻しへの誘導は承認待ち・検印待ちだけ）', () => {
    expect(evidenceDeleteLockedReason('承認待ち')).toBe(
      '承認待ちのため、根拠資料を削除できません。\n削除する場合は、支払申請の取戻しをしてください。'
    );
    expect(evidenceDeleteLockedReason('支払無し')).toBe(
      '支払無しのため、根拠資料を削除できません。'
    );
  });

  it('編集・登録できないときの案内（MSG-I-119・MSG-I-114）', () => {
    expect(evidenceLockedReason('承認待ち', '変更')).toBe(
      '承認待ちのため、根拠資料を変更できません。変更する場合は、支払申請の取戻しをしてください。'
    );
    expect(evidenceLockedReason('検印待ち', '登録')).toBe(
      '検印待ちのため、根拠資料を登録できません。支払申請の取戻しをしてください。'
    );
    expect(evidenceLockedReason('未申請', '登録')).toBe(
      '未申請のため、根拠資料を登録できません。申請者が登録します。'
    );
    expect(evidenceLockedReason('検印済', '登録')).toBe(
      '検印済のため、根拠資料を登録できません。未着の請求書に対応する正式な資料は承認者が登録します。'
    );
    expect(evidenceLockedReason('検印済', '登録', '承認者')).toBe(
      '検印済のため、根拠資料を登録できません。代替証憑がありません。'
    );
    expect(evidenceLockedReason('支払無し', '変更')).toBe(
      '支払無しのため、根拠資料を変更できません。'
    );
  });

  it('一部だけ登録できるときに案内文を出す（MSG-I-115）', () => {
    expect(
      evidencePartialNotice(
        '承認待ち',
        allowedEvidenceOperations('承認待ち', '営業企画部')
      )
    ).toBe('');
    expect(
      evidencePartialNotice(
        '検印済',
        allowedEvidenceOperations('検印済', '承認者')
      )
    ).toBe(
      '検印済のため、登録できるのは未着の請求書に対応する正式な資料のみです。'
    );
    expect(
      evidencePartialNotice(
        '未申請',
        allowedEvidenceOperations('未申請', '申請者')
      )
    ).toBe('');
  });
});

// 2026-11-10 Q07：登録できる資料区分が1つも無いときは、アップロードタブを非活性にし、理由をマウスオーバーで出す
describe('アップロードタブの非活性', () => {
  const ctx = { hasInvoiceSubstitute: false };

  it('未申請・承認差戻し・検印差戻しの申請者は活性', () => {
    expect(uploadTabBlockedReason('未申請', '申請者', ctx)).toBeUndefined();
    expect(uploadTabBlockedReason('差戻し', '申請者', ctx)).toBeUndefined();
    expect(uploadTabBlockedReason('検印差戻し', '申請者', ctx)).toBeUndefined();
  });

  it('登録できる資料区分が無いときは、表 2 の文言を出す（取戻しの誘導は承認待ち・検印待ちの申請者だけ）', () => {
    expect(uploadTabBlockedReason('承認待ち', '申請者', ctx)).toBe(
      '承認待ちのため、根拠資料を登録できません。\n登録する場合は、支払申請の取戻しをしてください。'
    );
    expect(uploadTabBlockedReason('検印待ち', '承認者', ctx)).toBe(
      '申請者以外は根拠資料を登録できません。'
    );
    expect(uploadTabBlockedReason('支払無し', '申請者', ctx)).toBe(
      '支払無しのため、根拠資料を登録できません。'
    );
    // 支払詳細の参照者（申請者以外）は、未申請でも登録できない
    expect(uploadTabBlockedReason('未申請', '営業企画部', ctx)).toBe(
      '申請者以外は根拠資料を登録できません。'
    );
    expect(uploadTabBlockedReason('差戻し', '承認者', ctx)).toBe(
      '申請者以外は根拠資料を登録できません。'
    );
  });

  it('検印済の承認者は、請求書の代替証憑があるときだけ活性（一部だけ登録できる）', () => {
    expect(uploadTabBlockedReason('検印済', '承認者', ctx)).toBe(
      '代替証憑が無いため、根拠資料を登録できません。'
    );
    expect(
      uploadTabBlockedReason('検印済', '承認者', {
        ...ctx,
        hasInvoiceSubstitute: true,
      })
    ).toBeUndefined();
    expect(
      uploadTabBlockedReason('検印済', '申請者', {
        ...ctx,
        hasInvoiceSubstitute: true,
      })
    ).toBe('承認者以外は根拠資料を登録できません。');
  });

  // 2026-11-20 共通セッション 決定 No.4：完了のあり・なしに関わらず、代替証憑があれば活性（タブの中で未着に戻せる）
  it('正式証憑格納済でも、代替証憑があれば活性（承認者以外は実施者を理由に非活性）', () => {
    expect(
      uploadTabBlockedReason('検印済', '承認者', { hasInvoiceSubstitute: true })
    ).toBeUndefined();
    expect(
      uploadTabBlockedReason('検印済', '申請者', { hasInvoiceSubstitute: true })
    ).toBe('承認者以外は根拠資料を登録できません。');
  });

  it('検印済の承認者が登録できるのは請求書（未着に対応する正式な資料）だけ', () => {
    const allowed = allowedEvidenceOperations('検印済', '承認者');
    expect(allowed.has('未着請求書')).toBe(true);
    for (const op of [
      '覚書・契約書',
      '見積書',
      '稟議書',
      'その他根拠資料',
    ] as const)
      expect(allowed.has(op)).toBe(false);
  });
});

// タブの初期選択（お客さまと合意済み）
describe('ペインを開いたときのタブ', () => {
  it('未申請・承認差戻し・検印差戻しはアップロードタブ', () => {
    expect(initialEvidenceTabOf('未申請', true)).toBe('登録');
    expect(initialEvidenceTabOf('差戻し', true)).toBe('登録');
    expect(initialEvidenceTabOf('検印差戻し', true)).toBe('登録');
  });

  it('承認待ち・検印待ち・検印済は表示タブ', () => {
    expect(initialEvidenceTabOf('承認待ち', false)).toBe('表示');
    expect(initialEvidenceTabOf('検印待ち', false)).toBe('表示');
    expect(initialEvidenceTabOf('検印済', true)).toBe('表示');
  });

  it('アップロードタブが非活性なら表示タブ', () => {
    expect(initialEvidenceTabOf('未申請', false)).toBe('表示');
    expect(initialEvidenceTabOf('支払無し', false)).toBe('表示');
  });
});
