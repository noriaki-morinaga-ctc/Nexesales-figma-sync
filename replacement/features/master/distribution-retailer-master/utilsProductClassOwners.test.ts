// 商品分類の担当（付け替え）のテスト。
import { describe, expect, it } from 'vitest';
import {
  keepMemberOwnerships,
  ownedProductClassCodes,
  ownerGapLabels,
  productClassChanges,
  releaseOwnerships,
  setProductClassOwner,
  unassignedProductClassCodes,
} from './utilsProductClassOwners';

const CODES = ['01', '02', '03', '04'];

describe('商品分類の付け替え', () => {
  it('別の商流販売店にチェックを付けると、前に付いていた商流販売店のチェックは外れる', () => {
    const owners = { '01': 'a', '02': 'a' };
    const next = setProductClassOwner(owners, '01', 'b', true);
    expect(next).toEqual({ '01': 'b', '02': 'a' });
    // 同じ商品分類を 2 つの商流販売店が持つことは無い（担当は 1 件）
    expect(ownedProductClassCodes(next, 'a', CODES)).toEqual(['02']);
    expect(ownedProductClassCodes(next, 'b', CODES)).toEqual(['01']);
    // 元の対応は変えない
    expect(owners).toEqual({ '01': 'a', '02': 'a' });
  });

  it('担当のチェックを外すと担当なしになる', () => {
    expect(setProductClassOwner({ '01': 'a' }, '01', 'a', false)).toEqual({});
  });

  it('担当でない商流販売店のチェックを外しても、ほかの商流販売店の担当は外れない', () => {
    const owners = { '01': 'a' };
    expect(setProductClassOwner(owners, '01', 'b', false)).toBe(owners);
  });

  it('変わらない操作は元の対応をそのまま返す', () => {
    const owners = { '01': 'a' };
    expect(setProductClassOwner(owners, '01', 'a', true)).toBe(owners);
    expect(setProductClassOwner(owners, '02', 'a', false)).toBe(owners);
  });

  it('担当が決まっていない商品分類を並び順で返す', () => {
    expect(
      unassignedProductClassCodes({ '02': 'a', '04': 'b' }, CODES)
    ).toEqual(['01', '03']);
  });
});

describe('担当をまとめて外す', () => {
  it('計画単位の移動・削除では、その商流販売店の商品分類がすべて外れる', () => {
    const { owners, releasedCodes } = releaseOwnerships(
      { '01': 'a', '02': 'b', '03': 'a' },
      'a'
    );
    expect(owners).toEqual({ '02': 'b' });
    expect(releasedCodes).toEqual(['01', '03']);
  });

  it('担当していなければ何も変えない', () => {
    const owners = { '01': 'a' };
    expect(releaseOwnerships(owners, 'b')).toEqual({
      owners,
      releasedCodes: [],
    });
  });

  it('計画単位を構成する商流販売店以外の担当は外す（保存の前の確かめ）', () => {
    expect(
      keepMemberOwnerships({ '01': 'a', '02': 'gone' }, ['a', 'b'])
    ).toEqual({ '01': 'a' });
  });
});

describe('保存の確認に出す付け替えの内容', () => {
  it('外れる側と付く側を、商品分類の並び順で 1 件ずつ返す', () => {
    const saved = { '01': 'a', '02': 'a', '03': 'b' };
    const draft = { '01': 'b', '02': 'a', '04': 'c' };
    expect(productClassChanges(saved, draft, CODES)).toEqual([
      { productClassCode: '01', fromRetailerId: 'a', toRetailerId: 'b' },
      { productClassCode: '03', fromRetailerId: 'b', toRetailerId: '' },
      { productClassCode: '04', fromRetailerId: '', toRetailerId: 'c' },
    ]);
  });

  it('元に戻せば変更なし', () => {
    const saved = { '01': 'a' };
    const moved = setProductClassOwner(saved, '01', 'b', true);
    const restored = setProductClassOwner(moved, '01', 'a', true);
    expect(productClassChanges(saved, restored, CODES)).toEqual([]);
  });
});

describe('担当が決まっていない月がある商品分類（ownerGapLabels。操作時点 2026/11。修正仕様 A §5.1 の例）', () => {
  const N = '2026/11';
  // 計画単位の計画期間 U と、担当 O の計画期間から、商品分類 01 の印を求める
  const gapOf = (
    unit: [string, string],
    owner: [string, string]
  ): { untilMonth?: string; fromMonth?: string } | undefined =>
    ownerGapLabels(
      { '01': 'o' },
      [{ id: 'o', planStartMonth: owner[0], planEndMonth: owner[1] }],
      { startMonth: unit[0], endMonth: unit[1] },
      N,
      ['01']
    ).map(({ untilMonth, fromMonth }) => ({ untilMonth, fromMonth }))[0];

  it('担当の計画が先に終わる：〔名称〕（2027年1月から）', () => {
    expect(gapOf(['2026/04', '4000/12'], ['2026/04', '2026/12'])).toEqual({
      untilMonth: undefined,
      fromMonth: '2027/01',
    });
  });
  it('担当がこれから始まる：〔名称〕（2026年12月まで）', () => {
    expect(gapOf(['2026/04', '4000/12'], ['2027/01', '4000/12'])).toEqual({
      untilMonth: '2026/12',
      fromMonth: undefined,
    });
  });
  it('両方：〔名称〕（2026年12月まで、2028年1月から）', () => {
    expect(gapOf(['2026/04', '4000/12'], ['2027/01', '2027/12'])).toEqual({
      untilMonth: '2026/12',
      fromMonth: '2028/01',
    });
  });
  it('全員が同じ月に終わる計画単位では出さない', () => {
    expect(gapOf(['2026/01', '2027/03'], ['2026/01', '2027/03'])).toBe(
      undefined
    );
  });
  it('担当の開始が操作時点の年月と同じなら出さない', () => {
    expect(gapOf(['2025/04', '4000/12'], ['2026/11', '4000/12'])).toBe(
      undefined
    );
  });
  it('計画単位も担当もこれから同じ月に始まるなら出さない', () => {
    expect(gapOf(['2027/04', '4000/12'], ['2027/04', '4000/12'])).toBe(
      undefined
    );
  });
  it('担当の計画が終わっている：〔名称〕（2026年9月から）', () => {
    expect(gapOf(['2026/04', '4000/12'], ['2026/04', '2026/08'])).toEqual({
      untilMonth: undefined,
      fromMonth: '2026/09',
    });
  });
  it('担当がいない商品分類・計画単位の期間が無いときは出さない', () => {
    expect(
      ownerGapLabels(
        {},
        [],
        { startMonth: '2026/04', endMonth: '4000/12' },
        N,
        ['01']
      )
    ).toEqual([]);
    expect(ownerGapLabels({ '01': 'o' }, [], null, N, ['01'])).toEqual([]);
  });
});
