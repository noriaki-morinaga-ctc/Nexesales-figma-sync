// 画面の骨組み・一覧・計画単位ビューの表示の判定（修正仕様 A §3.3・§5.1・§5.2・§5.5・§5.7）
import { describe, expect, it } from 'vitest';
import { isPlanEnded } from './utilsPlanUnit';
import {
  ownerGapText,
  outOfPeriodTooltipText,
  sortPlanUnitMemberRows,
  splitProductClassHeader,
} from './utilsView';

describe('期間外の文（outOfPeriodTooltipText）', () => {
  it('「表示基準月が計画期間外です。（計画期間YYYY/MM〜YYYY/MM）」。波の字は U+301C', () => {
    const text = outOfPeriodTooltipText('2026/04', '2026/09');
    expect(text).toBe(
      '表示基準月が計画期間外です。（計画期間2026/04〜2026/09）'
    );
    expect(text).toContain('〜');
  });
  it('計画終了月を決めていない行は 4000/12 をそのまま出す', () => {
    expect(outOfPeriodTooltipText('2027/01', '4000/12')).toBe(
      '表示基準月が計画期間外です。（計画期間2027/01〜4000/12）'
    );
  });
});

describe('計画終了済み（isPlanEnded。計画終了月が操作時点の年月より前）', () => {
  it('操作時点 2026/11 なら 2026/10 以前が終了済み', () => {
    expect(isPlanEnded({ planEndMonth: '2026/10' }, '2026/11')).toBe(true);
    expect(isPlanEnded({ planEndMonth: '2026/11' }, '2026/11')).toBe(false);
    expect(isPlanEnded({ planEndMonth: '4000/12' }, '2026/11')).toBe(false);
  });
});

describe('担当がいない月の印の文（ownerGapText）', () => {
  it('開始側・終了側・両方', () => {
    expect(ownerGapText('AS/通常品', { untilMonth: '2026/12' })).toBe(
      'AS/通常品（2026年12月まで）'
    );
    expect(ownerGapText('AS/通常品', { fromMonth: '2027/01' })).toBe(
      'AS/通常品（2027年1月から）'
    );
    expect(
      ownerGapText('AS/通常品', { untilMonth: '2026/12', fromMonth: '2028/01' })
    ).toBe('AS/通常品（2026年12月まで、2028年1月から）');
  });
});

describe('商品分類の列見出しの改行の位置（splitProductClassHeader）', () => {
  it('最初の「/」の後で 2 つに分ける', () => {
    expect(splitProductClassHeader('AS/通常品')).toEqual(['AS/', '通常品']);
    expect(
      splitProductClassHeader('AS/ウィルキンソン（缶190・リタ瓶以外）')
    ).toEqual(['AS/', 'ウィルキンソン（缶190・リタ瓶以外）']);
  });
  it('「/」が無い・末尾だけのときは分けない', () => {
    expect(splitProductClassHeader('その他')).toEqual(['その他', '']);
    expect(splitProductClassHeader('AS/')).toEqual(['AS/', '']);
  });
});

describe('計画単位ビューの行の初期の並び（sortPlanUnitMemberRows）', () => {
  const row = (id: string, t: string, p: string) => ({
    id,
    tertiaryWholesalerCode: t,
    primaryWholesalerCode: p,
  });
  it('三次店コード → 一次店コードの昇順。同じなら元の順を保つ', () => {
    const rows = [
      row('a', '20', '2'),
      row('b', '10', '3'),
      row('c', '20', '1'),
      row('d', '10', '3'),
    ];
    expect(sortPlanUnitMemberRows(rows).map((r) => r.id)).toEqual([
      'b',
      'd',
      'c',
      'a',
    ]);
    // 渡した配列は変えない
    expect(rows.map((r) => r.id)).toEqual(['a', 'b', 'c', 'd']);
  });
});
