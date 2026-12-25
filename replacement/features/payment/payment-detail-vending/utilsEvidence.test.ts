import { describe, expect, it } from 'vitest';

import { applyEvidenceCommit, buildSampleRounds } from './utilsEvidence';
import type { EvidenceFile } from './components/EvidenceViewerPane';
import type { PaymentRoundData } from './paymentDetailVending.types';

const file = (id: string, no: number): EvidenceFile => ({
  id,
  no,
  kind: '見積書',
  fileName: `${id}.pdf`,
  updatedAt: '2025/06/10',
  timestampStatus: '付与済',
});

describe('applyEvidenceCommit', () => {
  it('消した資料を除き、足した資料を続けて NO. を振り直す', () => {
    const result = applyEvidenceCommit(
      [file('a', 1), file('b', 2), file('c', 3)],
      {
        added: [{ kind: '請求書', fileName: '請求書.pdf', memo: '' }],
        deletedIds: ['b'],
      },
      { stamp: '2026/11/27', idBase: 1, isAfterSeal: false }
    );
    expect(result.map((f) => [f.id, f.no])).toEqual([
      ['a', 1],
      ['c', 2],
      ['e-new-1-0', 3],
    ]);
    expect(result[2]).toMatchObject({
      updatedAt: '2026/11/27',
      memo: undefined,
      afterSeal: false,
      timestampStatus: '未付与',
    });
  });

  it('検印済で足した資料は検印後として記録し、タイムスタンプは付与待ちにする', () => {
    const [added] = applyEvidenceCommit(
      [],
      { added: [{ kind: '請求書', fileName: '請求書.pdf' }], deletedIds: [] },
      { stamp: '2026/11/27', idBase: 2, isAfterSeal: true }
    );
    expect(added).toMatchObject({ afterSeal: true, timestampStatus: '待ち' });
  });
});

describe('buildSampleRounds', () => {
  const base = {
    status: '承認待ち',
    applicationDate: '2025/06/15',
    expenseData: [{ id: '1' }],
    prepaymentData: [{ id: '2' }],
  } as unknown as PaymentRoundData;

  it('1 回目を除いた回を、ステータスだけ変えて作る（未申請の回は申請日を空にする）', () => {
    const rounds = buildSampleRounds(base, {
      '1': { status: '未申請', role: '申請者' },
      '2': { status: '検印済', role: '承認者' },
      '3': { status: '未申請', role: '申請者' },
    });
    expect(Object.keys(rounds)).toEqual(['2', '3']);
    expect(rounds['2']).toMatchObject({
      status: '検印済',
      applicationDate: '2025/06/15',
    });
    expect(rounds['3']).toMatchObject({
      status: '未申請',
      applicationDate: '',
    });
  });

  it('明細は回ごとにコピーを持つ', () => {
    const rounds = buildSampleRounds(base, {
      '2': { status: '検印済', role: '承認者' },
    });
    expect(rounds['2'].expenseData).not.toBe(base.expenseData);
    expect(rounds['2'].expenseData[0]).not.toBe(base.expenseData[0]);
  });
});
