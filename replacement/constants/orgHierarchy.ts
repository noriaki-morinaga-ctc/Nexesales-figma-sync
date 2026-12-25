import type { OrgItem, OrgLevel } from '@/types/organization';

// 商流販売店マスタのモック用に、現行 A-FRAME の実データの組織・営業担当を後ろに足している（orgHierarchyAframeSample.ts）。
import {
  AFRAME_DEPARTMENTS,
  AFRAME_OFFICES,
  AFRAME_SALES_REPS,
  AFRAME_TERMINAL_ORGS,
} from './orgHierarchyAframeSample';

// 上位から下位の順（左ほど上位）
export const ORG_LEVELS: readonly OrgLevel[] = [
  'office',
  'department',
  'terminalOrg',
  'salesRep',
];
// 事業場
const OFFICES: OrgItem[] = [
  { value: 'hokkaido', code: '10000621', name: '北海道支社' },
  { value: 'tohoku', code: '10000622', name: '東北支社' },
  { value: 'shutoken', code: '10000623', name: '首都圏支社' },
  { value: 'kinki', code: '10000624', name: '近畿圏支社' },
  { value: 'shikoku', code: '10000625', name: '四国支社' },
  { value: 'kyushu', code: '10000626', name: '九州支社' },
];

// 部署
const DEPARTMENTS: OrgItem[] = [
  {
    value: 'hokkaido-sales-1',
    code: '10002984',
    name: '北海道営業一部',
    parent: 'hokkaido',
  },
  {
    value: 'hokkaido-sales-2',
    code: '10002990',
    name: '北海道営業二部',
    parent: 'hokkaido',
  },
  {
    value: 'tohoku-sales-1',
    code: '10002985',
    name: '東北営業一部',
    parent: 'tohoku',
  },
  {
    value: 'shutoken-sales-1',
    code: '10002986',
    name: '首都圏営業一部',
    parent: 'shutoken',
  },
  {
    value: 'kinki-sales-1',
    code: '10002987',
    name: '近畿圏営業一部',
    parent: 'kinki',
  },
  {
    value: 'shikoku-sales-1',
    code: '10002988',
    name: '四国営業一部',
    parent: 'shikoku',
  },
  {
    value: 'kyushu-sales-1',
    code: '10002989',
    name: '九州営業一部',
    parent: 'kyushu',
  },
];

// 末端組織（＝採算組織第6階層。部署配下の営業所単位）
const TERMINAL_ORGS: OrgItem[] = [
  {
    value: 'sapporo-1',
    code: '10005001',
    name: '札幌第一営業所',
    parent: 'hokkaido-sales-1',
  },
  {
    value: 'sapporo-2',
    code: '10005002',
    name: '札幌第二営業所',
    parent: 'hokkaido-sales-1',
  },
  {
    value: 'asahikawa-1',
    code: '10005006',
    name: '旭川営業所',
    parent: 'hokkaido-sales-2',
  },
  {
    value: 'sendai-1',
    code: '10005003',
    name: '仙台営業所',
    parent: 'tohoku-sales-1',
  },
  {
    value: 'tokyo-1',
    code: '10005004',
    name: '東京第一営業所',
    parent: 'shutoken-sales-1',
  },
  {
    value: 'osaka-1',
    code: '10005005',
    name: '大阪営業所',
    parent: 'kinki-sales-1',
  },
  {
    value: 'takamatsu-1',
    code: '10005007',
    name: '高松営業所',
    parent: 'shikoku-sales-1',
  },
  {
    value: 'fukuoka-1',
    code: '10005008',
    name: '福岡営業所',
    parent: 'kyushu-sales-1',
  },
];

// 担当者（作成者・営業担当者・申請者）
const SALES_REPS: OrgItem[] = [
  {
    value: 'yamada-taro',
    code: '5172733',
    name: '山田 太郎',
    parent: 'sapporo-1',
  },
  {
    value: 'sato-hanako',
    code: '5172734',
    name: '佐藤 花子',
    parent: 'sapporo-2',
  },
  {
    value: 'ito-makoto',
    code: '5172738',
    name: '伊藤 誠',
    parent: 'asahikawa-1',
  },
  {
    value: 'suzuki-ichiro',
    code: '5172735',
    name: '鈴木 一郎',
    parent: 'sendai-1',
  },
  {
    value: 'tanaka-misaki',
    code: '5172736',
    name: '田中 美咲',
    parent: 'tokyo-1',
  },
  {
    value: 'takahashi-kenta',
    code: '5172737',
    name: '高橋 健太',
    parent: 'osaka-1',
  },
  {
    value: 'nakamura-yuko',
    code: '5172739',
    name: '中村 優子',
    parent: 'takamatsu-1',
  },
  {
    value: 'kobayashi-sho',
    code: '5172740',
    name: '小林 翔',
    parent: 'fukuoka-1',
  },
];

// 事業場の表示順（採算組織マスタの表示順の番号の代わり。北から、本社系は最後で手売り→自販機）。
// 画面は並べ替えず、この並びのまま選択肢に出す（→ 02 §9 選択肢の並び。UI/UX分科会 第4回 決定17）
const OFFICE_DISPLAY_ORDER = [
  '北海道',
  '東北',
  '首都圏',
  '関東',
  '中部',
  '近畿',
  '中四国',
  '四国',
  '九州',
  '本社広域量販',
  '本社広域自販機',
];
const officeRankOf = (item: OrgItem): number =>
  OFFICE_DISPLAY_ORDER.findIndex((prefix) => item.name.startsWith(prefix));

// 階層ごとの一覧（表示順＝この並び）
// 商流販売店マスタのモックの組織・営業担当（現行 A-FRAME の実データから写したもの）も足す。
// 事業場は上の表示順で2つを混ぜる（同じ地域では先の一覧が先）
export const ORG_ITEMS: Record<OrgLevel, readonly OrgItem[]> = {
  office: [...OFFICES, ...AFRAME_OFFICES].sort(
    (a, b) => officeRankOf(a) - officeRankOf(b)
  ),
  department: [...DEPARTMENTS, ...AFRAME_DEPARTMENTS],
  terminalOrg: [...TERMINAL_ORGS, ...AFRAME_TERMINAL_ORGS],
  salesRep: [...SALES_REPS, ...AFRAME_SALES_REPS],
};

// value → 項目（階層ごと）
export const ITEM_BY_VALUE: Record<OrgLevel, Map<string, OrgItem>> = {
  office: new Map(ORG_ITEMS.office.map((o) => [o.value, o])),
  department: new Map(ORG_ITEMS.department.map((o) => [o.value, o])),
  terminalOrg: new Map(ORG_ITEMS.terminalOrg.map((o) => [o.value, o])),
  salesRep: new Map(ORG_ITEMS.salesRep.map((o) => [o.value, o])),
};
