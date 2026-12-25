// アップロード用シート（決定 Q-17・修正仕様 A §3.8）。初期データには頼らず、このファイルの中の小さな入力で確かめる
import { describe, expect, it } from 'vitest';
import type {
  DistributionRetailer,
  ListCriteria,
  MasterState,
} from './distributionRetailer.types';
import { buildListRows } from './utils';
import {
  UPLOAD_SHEET_COLUMNS,
  uploadSheetFileName,
  uploadSheetRows,
} from './utilsUploadSheet';

const retailer = (
  id: string,
  patch: Partial<DistributionRetailer> = {}
): DistributionRetailer => ({
  id,
  retailerCode: `R${id}`,
  tertiaryWholesalerCode: `T${id}`,
  primaryWholesalerCode: `P${id}`,
  channelCode: 'CH1',
  tradeRouteCode: `TR${id}`,
  officeCode: 'OF1',
  departmentCode: 'DP1',
  terminalOrgCode: 'TO1',
  salesRepCode: 'SR1',
  branchNumberCode: '',
  hasAdditionalBilling: true,
  isCenterFeeTarget: false,
  isKeyCustomer: true,
  beverageBusiness: 'asahi',
  planStartMonth: '2026/04',
  planEndMonth: '4000/12',
  isInUse: false,
  createdBy: '',
  createdAt: '',
  updatedBy: '',
  updatedAt: '',
  ...patch,
});

const criteria: ListCriteria = {
  baseMonth: '2026/11',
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

const stateOf = (retailers: DistributionRetailer[]): MasterState => ({
  retailers,
  planUnits: [],
  ownersByPlanUnit: {},
  privateCodeChannels: {},
});

describe('アップロード用シート', () => {
  it('列はいまの 17 列の並び・見出しのまま', () => {
    expect(UPLOAD_SHEET_COLUMNS.map((c) => c.header)).toEqual([
      '販売店コード',
      'チャネルコード',
      '三次店コード',
      '一次店コード',
      '商流コード',
      '事業場コード',
      '部署コード',
      '末端組織コード',
      '営業担当コード',
      '枝番コード',
      '追加口請求有無',
      'センターフィ対象',
      '重点顧客',
      '飲料事業区分',
      '計画開始月',
      '計画終了月',
      '取引制度区分',
    ]);
  });

  it('更新できない列は 販売店・三次店・一次店・商流・事業場・部署・計画開始月・取引制度区分', () => {
    expect(
      UPLOAD_SHEET_COLUMNS.filter((c) => !c.editable).map((c) => c.header)
    ).toEqual([
      '販売店コード',
      '三次店コード',
      '一次店コード',
      '商流コード',
      '事業場コード',
      '部署コード',
      '計画開始月',
      '取引制度区分',
    ]);
  });

  it('渡した行を、その並びのまま現在の値で出す（値は一覧の表示と同じ文字）', () => {
    const retailers = [
      retailer('1', { branchNumberCode: '02' }),
      retailer('2', { planEndMonth: '2027/03', isKeyCustomer: false }),
    ];
    const listRows = buildListRows(stateOf(retailers), [], criteria);
    const sheet = uploadSheetRows([listRows[1], listRows[0]], retailers);
    expect(sheet).toHaveLength(3);
    // 自販機ではない計画単位なしの行は、取引制度区分が「対象外」
    expect(sheet[1]).toEqual([
      'R2',
      'CH1',
      'T2',
      'P2',
      'TR2',
      'OF1',
      'DP1',
      'TO1',
      'SR1',
      '',
      '有',
      '対象外',
      '通常',
      'アサヒ',
      '2026/04',
      '2027/03',
      '対象外',
    ]);
    expect(sheet[2][0]).toBe('R1');
    expect(sheet[2][9]).toBe('02');
  });

  it('0 件のときは見出し行だけ', () => {
    expect(uploadSheetRows([], [])).toEqual([
      UPLOAD_SHEET_COLUMNS.map((c) => c.header),
    ]);
  });

  it('ファイル名は画面名から作る', () => {
    expect(uploadSheetFileName('商流販売店関連マスタ', '202611291530')).toBe(
      '商流販売店関連マスタ_アップロード用シート_202611291530.xlsx'
    );
  });
});
