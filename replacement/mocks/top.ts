import { DAY_MS, SUMMARY_TOTAL_CATEGORY } from '@/features/top/constants';
import type {
  PlanListRow,
  SummaryCountRow,
  TodoItem,
} from '@/features/top/top.types';

// TOP 画面（TopDashboard）のモックデータ。
// 販売計画一覧・サマリ一覧（統括本部）・ToDo 一覧・お知らせの既読を保持する。
// お知らせの本体は お知らせメンテ画面と共有のストア（master/notice-admin/useNotices）から取得する。

// ===== 掲載日・新着判定の基準時刻（モック用の固定 NOW） =====
export const TODO_NOW_TS = new Date('2026-06-25T10:00:00').getTime();

// ===== ToDo 一覧 =====
// 遷移先の画面名 → ルート ID
// 「拡売費集計」は対応する画面が未作成のため遷移先 URL が無いものとして扱う（遷移先は表示しない）。
const ACTION_ROUTE_IDS: Record<string, string | undefined> = {
  '販売計画申請承認（卸）': 'plan-detail-net-fixed',
  '販売計画一覧（手売り）': 'plan-list',
  '販売計画一覧参照（手売り）': 'plan-list',
  紐づけなし拡売費計画登録: 'promotion-cost-plan-unlinked',
  拡売費集計: undefined,
};

// 遷移先付きの ToDo を組み立てる。
// completedDaysAgo・completedHour：完了日時（基準日の何日前の何時か）。完了済のものだけ持つ
const todo = (
  item: Omit<TodoItem, 'postedAt' | 'completedAt'> & {
    daysAgo: number;
    completedDaysAgo?: number;
    completedHour?: number;
  }
): TodoItem => {
  const { daysAgo, completedDaysAgo, completedHour, ...rest } = item;
  let completedAt: number | undefined;
  if (completedDaysAgo !== undefined) {
    const d = new Date(TODO_NOW_TS - completedDaysAgo * DAY_MS);
    d.setHours(completedHour ?? 9, 0, 0, 0);
    completedAt = d.getTime();
  }
  return {
    ...rest,
    actionRouteId:
      item.actionRouteId ??
      (item.actionLabel ? ACTION_ROUTE_IDS[item.actionLabel] : undefined),
    postedAt: TODO_NOW_TS - daysAgo * DAY_MS,
    completedAt,
  };
};

// 先頭5件は掲載日が1週間以内（＝新着）。
// ID 3 は遷移先名称が無く遷移先 URL だけが登録されている例（URL の文字をそのままリンクとして出す）。
// 完了済（ID 17〜20）：17・18 は同じ完了日時（ID の降順で 18 が先）、19 は完了日時の日付から 30 日（表示する）、
// 20 は 31 日（時刻では 31 日たっていないが、日付で比べるため表示しない）。
export const TODO_ITEMS: TodoItem[] = [
  todo({
    id: 1,
    title: '販売計画申請',
    description:
      '７月分の東京支店の販売計画の申請作業が必要なため、内容を確認し提出を行ってください。\n 対象年月：2026/07 \n 販売店：セブン－イレブン大町店\n 三次店：xxxxx商社\n 一次店：xxxxxx会社',
    category: '販売計画',
    isCompleted: false,
    actionLabel: '販売計画申請承認（卸）',
    daysAgo: 0,
  }),
  todo({
    id: 2,
    title: '販売計画申請時の差戻',
    description:
      '６月分の横浜支店の申請した販売計画が差戻されました。修正点を確認し再申請を行ってください。',
    category: '販売計画',
    isCompleted: false,
    actionLabel: '販売計画一覧（手売り）',
    daysAgo: 1,
  }),
  todo({
    id: 3,
    title: '毎月26日時点で「未申請」ステータス',
    description:
      '毎月26日時点で未申請の販売計画が存在します。早急に申請対応をお願いします。',
    category: '販売計画',
    isCompleted: false,
    actionRouteId: 'plan-list',
    actionUrl: 'https://nextsales.example.co.jp/sales-plan/plan-list',
    daysAgo: 2,
  }),
  todo({
    id: 4,
    title: '毎月26日時点で「申請中」ステータス',
    description:
      '毎月26日時点で申請中の販売計画があります。承認状況を確認し対応を進めてください。',
    category: '販売計画',
    isCompleted: false,
    daysAgo: 4,
  }),
  todo({
    id: 5,
    title: '毎月第1営業日に「未承認確定」ステータス',
    description:
      '月初の第1営業日時点で未承認確定となった計画があります。承認漏れの確認が必要です。',
    category: '販売計画',
    isCompleted: false,
    actionLabel: '販売計画一覧参照（手売り）',
    daysAgo: 6,
  }),
  todo({
    id: 6,
    title: '新商品ダミーコード→正式コード置換',
    description:
      '新商品のダミーコード（99999）を正式コード（88888）へ置換する作業が必要です。対象商品を確認してください。',
    category: '販売計画',
    isCompleted: false,
    actionLabel: '販売計画一覧参照（手売り）',
    daysAgo: 8,
  }),
  todo({
    id: 7,
    title: '未登録のサマリ商品自動追加',
    description:
      '未登録のサマリ商品が自動追加されました。内容を確認し必要に応じて修正してください。',
    category: '販売計画',
    isCompleted: false,
    actionLabel: '販売計画申請承認（卸）',
    daysAgo: 10,
  }),
  todo({
    id: 8,
    title: '新商品発売月遅延',
    description:
      '新商品の発売月に遅延が発生しています。影響範囲を確認し計画を調整してください。',
    category: '販売計画',
    isCompleted: false,
    actionLabel: '販売計画申請承認（卸）',
    daysAgo: 12,
  }),
  todo({
    id: 9,
    title: 'AICによる支払入力完了・販促金EDIの反映',
    description:
      'AICでの支払入力が完了し、販促金EDIへ反映されました。内容確認をお願いします。',
    category: '支払',
    isCompleted: false,
    actionLabel: '紐づけなし拡売費計画登録',
    daysAgo: 14,
  }),
  todo({
    id: 10,
    title: '支払申請時',
    description: '支払申請が必要です。申請内容を確認し、提出してください。',
    category: '支払',
    isCompleted: false,
    actionLabel: '拡売費集計',
    daysAgo: 16,
  }),
  todo({
    id: 11,
    title: '支払申請時の差戻',
    description:
      '6月分の品川商事の支払申請が差戻されています。指摘内容を確認し修正後に再申請してください。',
    category: '支払',
    isCompleted: false,
    actionLabel: '拡売費集計',
    daysAgo: 18,
  }),
  todo({
    id: 12,
    title: '振替申請時',
    description:
      '振替申請が必要です。対象データを確認し申請手続きを進めてください。',
    category: '支払',
    isCompleted: false,
    actionLabel: '拡売費集計',
    daysAgo: 20,
  }),
  todo({
    id: 13,
    title: '振替申請の差戻（起票側）',
    description:
      '起票した振替申請が差戻されました。修正点を確認し再度申請してください。',
    category: '支払',
    isCompleted: false,
    actionLabel: '紐づけなし拡売費計画登録',
    daysAgo: 22,
  }),
  todo({
    id: 14,
    title: '振替（受け手側）',
    description:
      '振替データが受け手側に到達しています。内容を確認し承認または対応を行ってください。',
    category: '支払',
    isCompleted: false,
    actionLabel: '紐づけなし拡売費計画登録',
    daysAgo: 24,
  }),
  todo({
    id: 15,
    title: '分割（受け手側）',
    description:
      '分割データが受け手側に届いています。内容確認と必要な処理を進めてください。',
    category: '支払',
    isCompleted: false,
    actionLabel: '紐づけなし拡売費計画登録',
    daysAgo: 26,
  }),
  todo({
    id: 16,
    title: '申請漏れ（毎月26日時点で未申請）',
    description:
      '毎月26日時点で申請漏れが発生しています。対象案件を確認し申請してください。',
    category: '支払',
    isCompleted: false,
    actionLabel: '紐づけなし拡売費計画登録',
    daysAgo: 28,
  }),
  todo({
    id: 17,
    title: '承認漏れ（毎月26日時点で未承認）',
    description:
      '毎月26日時点で承認漏れがあります。承認作業を早急に実施してください。',
    category: '支払',
    isCompleted: true,
    actionLabel: '拡売費集計',
    daysAgo: 30,
    completedDaysAgo: 2,
    completedHour: 15,
  }),
  todo({
    id: 18,
    title: '検印時の差戻',
    description:
      '検印工程で差戻が発生しました。差戻理由を確認し修正対応を行ってください。',
    category: '支払',
    isCompleted: true,
    actionLabel: '拡売費集計',
    daysAgo: 32,
    completedDaysAgo: 2,
    completedHour: 15,
  }),
  todo({
    id: 19,
    title: '振替・分割の販売計画データ未紐づけ',
    description:
      '振替・分割データが販売計画に未紐づけです。通知タイミング含め対応検討が必要です。',
    category: '支払',
    isCompleted: true,
    actionLabel: '拡売費集計',
    daysAgo: 34,
    completedDaysAgo: 30,
    completedHour: 9,
  }),
  todo({
    id: 20,
    title: '支払申請の差戻（完了から31日）',
    description:
      '完了から31日たった ToDo のサンプルです。完了済の一覧には表示しません。',
    category: '支払',
    isCompleted: true,
    actionLabel: '拡売費集計',
    daysAgo: 40,
    completedDaysAgo: 31,
    completedHour: 18,
  }),
];

// ===== お知らせの既読（お知らせ既読トラン（仮）） =====
// ログインユーザーの既読日時（お知らせ ID → "YYYY/MM/DD HH:mm"）。ここに無いお知らせは未読
export const NOTICE_READ_AT_SEED: Record<number, string> = {
  // 既読のまま（既読日時 >= 内容更新日時）
  1: '2025/06/05 09:00',
  // 既読にしたあとに内容が更新されたため未読に戻る例（既読日時 < 内容更新日時）
  0: '2025/05/10 09:00',
};

// お知らせの内容更新日時（タイトル・本文を更新した日時）。共有のストア（useNotices）には
// 持たないため TOP のモックで持つ。ここに無いお知らせは更新日時（updatedAt）で代用する
export const NOTICE_CONTENT_UPDATED_AT: Record<number, string> = {
  0: '2025/06/04 12:00',
  1: '2025/06/04 12:00',
};

// ===== 販売計画一覧（統括本部以外） =====
// ファミリーマートの計画で使う、代表の三次店・一次店の組み合わせ（初期ソートの並びが分かるように複数用意する）
const FAMILYMART_COMBINATIONS = [
  {
    thirdCode: '30110',
    third: '三菱食品株式会社札幌FC',
    primaryCode: '1101',
    primary: '三菱食品株式会社北見営業所',
    tertiaryCompany: '三菱食品株式会社',
  },
  {
    thirdCode: '30420',
    third: '三菱食品株式会社広島FC',
    primaryCode: '1101',
    primary: '三菱食品株式会社北見営業所',
    tertiaryCompany: '三菱食品株式会社',
  },
  {
    thirdCode: '30420',
    third: '三菱食品株式会社広島FC',
    primaryCode: '1203',
    primary: '日本アクセス札幌支店',
    tertiaryCompany: '三菱食品株式会社',
  },
  {
    thirdCode: '30510',
    third: '日本アクセス株式会社北海道FC',
    primaryCode: '1203',
    primary: '日本アクセス札幌支店',
    tertiaryCompany: '日本アクセス株式会社',
  },
];

// データの順は計画書番号の順にしている。画面では 販売店コード → 三次店コード → 一次店コード → 計画書番号 の昇順に並べ替える
export const PLAN_LIST_ROWS: PlanListRow[] = [
  {
    id: 'plan-0',
    planNo: 'A26100101',
    storeCode: '100002',
    store: 'ファミリーマート',
    branch: '道南',
    primaryCode: '1101',
    primary: '三菱食品株式会社北見営業所',
    thirdCode: '30420',
    third: '三菱食品株式会社広島FC',
    tertiaryCompany: '三菱食品株式会社',
    // データの順はコード順にしていない（展開時に代表を先頭、以降はコードの昇順に並べ替える）
    children: [
      {
        primaryCode: '1203',
        primary: '日本アクセス札幌支店',
        thirdCode: '30510',
        third: '日本アクセス株式会社北海道FC',
        innerCode: '10000012',
      },
      {
        primaryCode: '1101',
        primary: '三菱食品株式会社北見営業所',
        thirdCode: '30420',
        third: '三菱食品株式会社広島FC',
        innerCode: '10000047',
      },
      {
        primaryCode: '1105',
        primary: '伊藤忠食品札幌支店',
        thirdCode: '30230',
        third: '伊藤忠食品株式会社東北支社',
        innerCode: '10000031',
      },
      {
        primaryCode: '1101',
        primary: '三菱食品株式会社北見営業所',
        thirdCode: '30110',
        third: '三菱食品株式会社札幌FC',
        innerCode: '10000025',
      },
    ],
  },
  {
    id: 'plan-1',
    planNo: 'A26100102',
    storeCode: '100001',
    store: 'ローソン',
    branch: '道北',
    primaryCode: '1105',
    primary: '伊藤忠食品札幌支店',
    thirdCode: '30230',
    third: '伊藤忠食品株式会社東北支社',
    tertiaryCompany: '伊藤忠食品株式会社',
  },
  {
    id: 'plan-2',
    planNo: 'A26100103',
    storeCode: '100004',
    store: 'イオン',
    branch: '道東',
    primaryCode: '2205',
    primary: '日本アクセス仙台営業所',
    thirdCode: '40210',
    third: '日本アクセス株式会社首都圏支社',
    tertiaryCompany: '日本アクセス株式会社',
    children: [
      {
        primaryCode: '2310',
        primary: '加藤産業仙台支店',
        thirdCode: '40120',
        third: '加藤産業株式会社東北FC',
        innerCode: '10000058',
      },
      {
        primaryCode: '2205',
        primary: '日本アクセス仙台営業所',
        thirdCode: '40210',
        third: '日本アクセス株式会社首都圏支社',
        innerCode: '10000063',
      },
    ],
  },
  {
    id: 'plan-3',
    planNo: 'A26100104',
    storeCode: '100003',
    store: 'セブン-イレブン',
    branch: '', // 枝番が設定されていない計画の例（「-」を表示する）
    primaryCode: '1302',
    primary: '国分北海道株式会社',
    thirdCode: '30610',
    third: '国分北海道株式会社経営FC',
    tertiaryCompany: '国分グループ本社株式会社',
  },
  ...Array.from({ length: 10 }, (_, i) => ({
    id: `plan-${i + 4}`,
    planNo: `A26${100105 + i}`,
    storeCode: '100002',
    store: 'ファミリーマート',
    branch: '道南',
    // 計画書番号の順と並べ替えた後の順が変わるよう、組み合わせを飛び飛びに割り当てる
    ...FAMILYMART_COMBINATIONS[(i * 3) % FAMILYMART_COMBINATIONS.length],
  })),
];

// ===== サマリ一覧（統括本部用） =====
// 月別のステータス件数。最終行は総件数（その列の月のステータスの行の合計）。

// サマリ一覧の X 月。モックの基準時刻（TODO_NOW_TS：2026/06/25）は第4営業日を過ぎているため当月の 6 月とする
export const SUMMARY_BASE_MONTH = 6;

// ステータスの行の下に、列ごとの合計を入れた総件数の行を足す
const withTotalRow = (rows: SummaryCountRow[]): SummaryCountRow[] => [
  ...rows,
  {
    category: SUMMARY_TOTAL_CATEGORY,
    counts: rows[0].counts.map((_, i) =>
      rows.reduce((sum, row) => sum + row.counts[i], 0)
    ),
  },
];

// 販売計画（5月・6月・7月・8月）
export const SUMMARY_PLAN_ROWS: SummaryCountRow[] = withTotalRow([
  { category: '未申請', counts: [45, 320, 540, 610] },
  { category: '承認待ち', counts: [128, 586, 1839, 2058] },
  { category: '差戻し', counts: [37, 174, 487, 495] },
  { category: '承認済', counts: [3926, 4817, 2439, 1932] },
  { category: '確定', counts: [1852, 274, 85, 63] },
  { category: '未承認確定', counts: [214, 95, 60, 41] },
]);

// 支払（6月）
export const SUMMARY_PAYMENT_ROWS: SummaryCountRow[] = withTotalRow([
  { category: '未申請', counts: [210] },
  { category: '承認待ち', counts: [2] },
  { category: '承認差戻し', counts: [13] },
  { category: '検印待ち', counts: [487] },
  { category: '検印差戻し', counts: [67] },
  { category: '検印済', counts: [556] },
  { category: '支払無し', counts: [32] },
]);
