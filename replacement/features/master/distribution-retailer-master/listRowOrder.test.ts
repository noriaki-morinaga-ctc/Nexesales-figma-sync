// 一覧の初期の並び順のテスト（販売店コード → 三次店コード → 一次店コードの昇順。本番は SQL の ORDER BY で付ける）。
// 初期データ（モックのデータファイル）には頼らず、このファイルの中の小さな入力で確かめる。
import { describe, expect, it } from 'vitest';
import type {
  DistributionRetailer,
  ListCriteria,
  MasterState,
} from './distributionRetailer.types';
import { buildListRows, sortListRows } from './utils';

// 並び順に関わらない項目は同じ値にする
const retailer = (
  id: string,
  retailerCode: string,
  tertiaryWholesalerCode: string,
  primaryWholesalerCode: string
): DistributionRetailer => ({
  id,
  retailerCode,
  tertiaryWholesalerCode,
  primaryWholesalerCode,
  channelCode: '',
  tradeRouteCode: '',
  officeCode: '',
  departmentCode: '',
  terminalOrgCode: '',
  salesRepCode: '',
  branchNumberCode: '',
  hasAdditionalBilling: false,
  isCenterFeeTarget: false,
  isKeyCustomer: false,
  beverageBusiness: 'common',
  planStartMonth: '2026/04',
  planEndMonth: '',
  isInUse: false,
  createdBy: '',
  createdAt: '',
  updatedBy: '',
  updatedAt: '',
});

const criteria: ListCriteria = {
  baseMonth: '',
  isAllPeriods: true,
  retailerCodes: [],
  tertiaryWholesalerCodes: [],
  primaryWholesalerCodes: [],
  channelCodes: [],
  officeCodes: [],
  departmentCodes: [],
  salesRepCodes: [],
  tradeSystemKeys: [],
};

const rowsOf = (retailers: DistributionRetailer[]) => {
  const state: MasterState = {
    retailers,
    planUnits: [],
    ownersByPlanUnit: {},
    privateCodeChannels: {},
  };
  return buildListRows(state, [], criteria);
};

describe('一覧の初期の並び順（データの取得で付ける）', () => {
  it('販売店コード → 三次店コード → 一次店コードの昇順に並ぶ', () => {
    const rows = rowsOf([
      retailer('a', '200', '20', '2'),
      retailer('b', '100', '20', '1'),
      retailer('c', '200', '10', '3'),
      retailer('d', '100', '10', '2'),
      retailer('e', '100', '20', '0'),
      retailer('f', '200', '10', '1'),
    ]);
    expect(rows.map((row) => row.id)).toEqual(['d', 'e', 'b', 'f', 'c', 'a']);
  });

  it('3 つのコードが同じ行は、元の順を保つ', () => {
    const rows = rowsOf([
      retailer('x', '300', '30', '3'),
      retailer('p', '100', '10', '1'),
      retailer('y', '300', '30', '3'),
      retailer('q', '100', '10', '1'),
    ]);
    expect(rows.map((row) => row.id)).toEqual(['p', 'q', 'x', 'y']);
  });

  it('コードは文字列として比べる（桁数が違えば先頭の文字から）', () => {
    const rows = rowsOf([
      retailer('a', '9', '1', '1'),
      retailer('b', '10', '1', '1'),
    ]);
    expect(rows.map((row) => row.id)).toEqual(['b', 'a']);
  });

  it('sortListRows は渡した配列を変えない', () => {
    const input = [
      {
        retailerCode: '2',
        tertiaryWholesalerCode: '',
        primaryWholesalerCode: '',
      },
      {
        retailerCode: '1',
        tertiaryWholesalerCode: '',
        primaryWholesalerCode: '',
      },
    ];
    const sorted = sortListRows(input);
    expect(sorted.map((row) => row.retailerCode)).toEqual(['1', '2']);
    expect(input.map((row) => row.retailerCode)).toEqual(['2', '1']);
  });
});
