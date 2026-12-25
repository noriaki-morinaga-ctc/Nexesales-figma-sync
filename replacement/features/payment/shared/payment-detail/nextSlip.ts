// 支払詳細・振替詳細の「次の伝票へ」（UI/UX分科会 第4回 決定10〜12。UX-272）。
// ・支払一覧で詳細へ移るときに、画面に見えていた順（検索条件・フィルター・並べ替えを反映した順）の伝票の並びを残し、
//   詳細画面はその並びで押した伝票の次の伝票へ移る。最後の伝票では先頭へ戻らず、ボタンを非活性にする。
// ・支払と振替が混在して並ぶため、行ごとに遷移先の画面（ルート ID）を持たせる（宿題4。一覧の行に遷移先の機能を持たせる案）。
// ・ToDo など支払一覧以外から開いたときは並びが無いため、ボタンを非活性にする。
// ・移った先が同じ画面でも、伝票が変わったと分かるように本文を薄い状態から出し直す（トーストは出さない）。
// 並びはそのタブの間だけ残す（sessionStorage → utils/common/browserStorage）。
import {
  useAppNavigation,
  useRouteParams,
} from '@/components/ui/use-app-navigation';
import type { NavigateFn, RouteParams } from '@/types/navigation';
import { readStoredJson, writeStoredJson } from '@/utils/common/browserStorage';

// 一覧に並んでいた伝票1件
export interface SlipEntry {
  // 一覧の行の ID
  id: string;
  // 遷移先の画面（ルート ID）
  routeId: string;
  // 支払No／振替No
  voucherNo: string;
  // 支払回数（振替は空）
  paymentCount: string;
  // ステータス
  status: string;
}

// 伝票の並びを残す名前
const SLIP_SEQUENCE_KEY = 'payment-slip-sequence';
// 「次の伝票へ」で開いたことを示す遷移のパラメータ
const NEXT_SLIP_PARAM = 'nextSlip';
// 「次の伝票へ」で開いたときの本文の出し方（薄い状態から 0.3 秒で表示する。動きを減らす設定のときは出さない）
const NEXT_SLIP_FADE_CLASS =
  'animate-in fade-in duration-300 motion-reduce:animate-none';

// 伝票を開くときの遷移のパラメータ
const slipParamsOf = (slip: SlipEntry): RouteParams => ({
  slipId: slip.id,
  voucherNo: slip.voucherNo,
  paymentCount: slip.paymentCount,
  paymentStatus: slip.status,
});

// 支払一覧から伝票を開く。一覧に見えている順の並び（slips）を残してから移る
export function openSlipFromList(
  navigate: NavigateFn,
  slips: SlipEntry[],
  slip: SlipEntry
): void {
  writeStoredJson(SLIP_SEQUENCE_KEY, slips, 'session');
  navigate(slip.routeId, slipParamsOf(slip));
}

// 表示している伝票の支払No／振替No（支払一覧から開いたとき）。無ければ fallback（モックの値）
export function useSlipVoucherNo(fallback: string): string {
  return useRouteParams().voucherNo || fallback;
}

export interface NextSlipValues {
  // 次の伝票があるか（無い・支払一覧以外から開いたときは false＝ボタンを非活性にする）
  hasNextSlip: boolean;
  // 次の伝票へ移る（入力の確認は呼び出し側で済ませる）
  goNextSlip: () => void;
  // 本文（スクロールする領域）に付けるクラス。「次の伝票へ」で開いたときだけ薄い状態から出し直す
  slipBodyClassName: string;
}

export function useNextSlip(): NextSlipValues {
  const navigate = useAppNavigation();
  const params = useRouteParams();
  const slips = params.slipId
    ? (readStoredJson<SlipEntry[]>(SLIP_SEQUENCE_KEY, 'session') ?? [])
    : [];
  const index = slips.findIndex((slip) => slip.id === params.slipId);
  const next = index >= 0 ? slips[index + 1] : undefined;
  return {
    hasNextSlip: next !== undefined,
    goNextSlip: () => {
      if (next)
        navigate(next.routeId, {
          ...slipParamsOf(next),
          [NEXT_SLIP_PARAM]: '1',
        });
    },
    slipBodyClassName:
      params[NEXT_SLIP_PARAM] === '1' ? NEXT_SLIP_FADE_CLASS : '',
  };
}
