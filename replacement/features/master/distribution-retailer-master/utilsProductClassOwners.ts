// 商品分類の担当（商品分類コード → 担当の商流販売店 1 件）の操作（React に依存しない）。
// 同じ計画単位の中で、1 つの商品分類を扱う商流販売店は 1 つだけ。担当を 1 件で持つため、
// 別の商流販売店にチェックを付けると、前に付いていた商流販売店のチェックは外れる（付け替え）。

import type {
  DistributionRetailer,
  MonthRange,
  ProductClassChange,
  ProductClassOwners,
} from './distributionRetailer.types';
import { INDEFINITE_END_MONTH, addMonths } from './utilsMonthRanges';

/**
 * 商品分類の担当を付ける・外す。
 * ・付ける：担当をその商流販売店にする（前の担当は外れる）
 * ・外す：担当がその商流販売店のときだけ担当なしにする（ほかの商流販売店の担当は外さない）
 * 変わらないときは元のオブジェクトをそのまま返す
 */
export const setProductClassOwner = (
  owners: ProductClassOwners,
  productClassCode: string,
  retailerId: string,
  isOwner: boolean
): ProductClassOwners => {
  const current = owners[productClassCode] ?? '';
  if (isOwner) {
    if (current === retailerId) return owners;
    return { ...owners, [productClassCode]: retailerId };
  }
  if (current !== retailerId) return owners;
  const next = { ...owners };
  delete next[productClassCode];
  return next;
};

/** その商流販売店が担当している商品分類をすべて外す（計画単位の移動・削除のとき） */
export const releaseOwnerships = (
  owners: ProductClassOwners,
  retailerId: string
): { owners: ProductClassOwners; releasedCodes: string[] } => {
  const releasedCodes = Object.keys(owners).filter(
    (code) => owners[code] === retailerId
  );
  if (releasedCodes.length === 0) return { owners, releasedCodes };
  const next = { ...owners };
  releasedCodes.forEach((code) => delete next[code]);
  return { owners: next, releasedCodes };
};

/** 計画単位を構成する商流販売店以外が担当になっている商品分類を外す（保存の前の確かめ） */
export const keepMemberOwnerships = (
  owners: ProductClassOwners,
  memberIds: string[]
): ProductClassOwners =>
  Object.fromEntries(
    Object.entries(owners).filter(([, retailerId]) =>
      memberIds.includes(retailerId)
    )
  );

/** その商流販売店が担当している商品分類（商品分類の並び順） */
export const ownedProductClassCodes = (
  owners: ProductClassOwners,
  retailerId: string,
  productClassCodes: string[]
): string[] => productClassCodes.filter((code) => owners[code] === retailerId);

/** 担当が決まっていない商品分類（商品分類の並び順） */
export const unassignedProductClassCodes = (
  owners: ProductClassOwners,
  productClassCodes: string[]
): string[] => productClassCodes.filter((code) => !owners[code]);

/** 保存済みの担当と入力中の担当の違い（商品分類の並び順。外れる側と付く側を 1 件ずつ） */
export const productClassChanges = (
  saved: ProductClassOwners,
  draft: ProductClassOwners,
  productClassCodes: string[]
): ProductClassChange[] =>
  productClassCodes
    .filter((code) => (saved[code] ?? '') !== (draft[code] ?? ''))
    .map((code) => ({
      productClassCode: code,
      fromRetailerId: saved[code] ?? '',
      toRetailerId: draft[code] ?? '',
    }));

/** 担当が決まっていない月がある商品分類（担当がいない月の始まり・終わり。YYYY/MM） */
export interface OwnerGap {
  code: string;
  /** 開始側：この月まで担当がいない（担当の計画開始月の前月） */
  untilMonth?: string;
  /** 終了側：この月から担当がいない（担当の計画終了月の翌月） */
  fromMonth?: string;
}

/**
 * 担当の商流販売店はいるが、計画単位の計画期間の中に担当がいない月がある商品分類（T-062。商品分類の並び順）。
 * ・開始側：基準の月 S＝操作時点の年月と計画単位の計画開始月の遅い方（過ぎた月は直せないため）。
 *   担当の計画開始月が S より後なら、S〜（担当の計画開始月の前月）は担当がいない
 * ・終了側：担当の計画終了月が 4000/12 でなく、計画単位の計画終了月より前なら、（担当の計画終了月の翌月）〜は担当がいない
 * 担当がいない商品分類（どの行にもチェックが無い）は unassignedProductClassCodes で別に出す
 */
export const ownerGapLabels = (
  owners: ProductClassOwners,
  members: Pick<
    DistributionRetailer,
    'id' | 'planStartMonth' | 'planEndMonth'
  >[],
  unitRange: MonthRange | null,
  operationMonth: string,
  productClassCodes: string[]
): OwnerGap[] => {
  if (!unitRange) return [];
  const memberById = new Map(members.map((m) => [m.id, m]));
  const baseStart =
    operationMonth > unitRange.startMonth
      ? operationMonth
      : unitRange.startMonth;
  return productClassCodes.flatMap((code) => {
    const owner = memberById.get(owners[code] ?? '');
    if (!owner) return [];
    const gap: OwnerGap = { code };
    if (owner.planStartMonth > baseStart)
      gap.untilMonth = addMonths(owner.planStartMonth, -1);
    if (
      owner.planEndMonth !== INDEFINITE_END_MONTH &&
      owner.planEndMonth < unitRange.endMonth
    )
      gap.fromMonth = addMonths(owner.planEndMonth, 1);
    return gap.untilMonth || gap.fromMonth ? [gap] : [];
  });
};
