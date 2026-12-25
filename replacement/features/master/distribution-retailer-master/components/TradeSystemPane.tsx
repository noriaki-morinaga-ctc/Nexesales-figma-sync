// 商流販売店マスタ：取引制度・閾値設定ペイン（右ペイン。計画単位ビューから開く）。期間の 1 行は TradeSystemPeriodRow。
// ・計画単位ごとに、行で期間を持つ（適用開始月・適用終了月・取引制度区分・実販EDI実績・納価閾値）。保存すると、構成する商流販売店すべてに効く
// ・実販EDI実績・納価閾値は片側の幅（円。0〜99999.99）。マージン率固定で、適用開始月が操作時点の年月より後の行だけ入力できる
// ・「期間を追加」は、空いている期間があればその期間、無ければ適用開始月・適用終了月とも空で足す
// ・足した行の適用開始月がほかの行の期間の途中に入るときは、その行の適用終了月を前月に自動で直し、直したことを知らせる
// ・適用開始月が操作時点の年月より前の行は、適用終了月だけ（前月以降の範囲で）変えられる。削除はできない
// ・未設定の月があってもよい。保存の前に、未設定になる期間を表示する

import { useRef, useState } from 'react';
import { Plus, Save } from 'lucide-react';
import { MASTER_MESSAGES } from '@/constants/masterMessages';
import { RequiredBadge } from '@/components/ui/required-badge';
import { RightPane } from '@/components/ui/right-pane';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { FORM_LABEL_CLASS } from '@/styles/commonStyles';
import type {
  MonthRange,
  PlanUnit,
  TradeSystemPeriodDraft,
} from '@/features/master/distribution-retailer-master/distributionRetailer.types';
import {
  OPERATION_MONTH,
  THRESHOLD_FIELD_LABEL,
  TRADE_SYSTEM_SETTING_LABEL,
  lockedReasonMessage,
} from '@/features/master/distribution-retailer-master/constants';
import {
  formatMonthRange,
  formatMonthRanges,
  isValidRange,
} from '@/features/master/distribution-retailer-master/utilsMonthRanges';
import { unsetRangesOf } from '@/features/master/distribution-retailer-master/utilsPlanUnit';
import {
  adjustmentNotices,
  defaultNewPeriodRange,
  isPastPeriod,
  patchPeriodDraft,
  resolvePeriodDrafts,
} from '@/features/master/distribution-retailer-master/utilsTradeSystemPeriods';
import { TradeSystemPeriodRow } from './TradeSystemPeriodRow';

interface TradeSystemPaneProps {
  open: boolean;
  /** 設定する計画単位（閉じている間は null でよい） */
  planUnit: PlanUnit | null;
  /** 計画単位のキーの表示（販売店／三次店企業／部署／枝番） */
  planUnitKeyText: string;
  /** 計画単位の計画期間 */
  unitRange: MonthRange | null;
  /** 構成する商流販売店の件数 */
  memberCount: number;
  /** 入力した行（自動で直す前の値） */
  rows: TradeSystemPeriodDraft[];
  /** 未保存の入力があるか（RightPane の破棄の確認に渡す） */
  dirty: boolean;
  errors: string[];
  onRowsChange: (rows: TradeSystemPeriodDraft[]) => void;
  onSubmit: () => void;
  onClose: () => void;
}

export function TradeSystemPane({
  open,
  planUnit,
  planUnitKeyText,
  unitRange,
  memberCount,
  rows,
  dirty,
  errors,
  onRowsChange,
  onSubmit,
  onClose,
}: TradeSystemPaneProps) {
  // 足した行の ID に使う連番
  const addedCountRef = useRef(0);
  const [addMessage, setAddMessage] = useState('');

  // 足した行に合わせて適用終了月を直した後の行（表示・チェック・保存はこちらを使う）
  const { rows: resolvedRows, adjustments } = resolvePeriodDrafts(rows);
  // 始まっている期間（適用開始月が操作時点の年月より前）があるか。あるときだけ、操作できない理由を出す
  const hasPastPeriod = resolvedRows.some((row) =>
    isPastPeriod(row, OPERATION_MONTH)
  );
  const notices = adjustmentNotices(adjustments);
  const unsetRanges = unsetRangesOf(
    unitRange,
    resolvedRows.filter(isValidRange)
  );

  // 行の入力を変える（閾値が入力できなくなった行は閾値を空に、空で足した行の適用開始月を入れたら適用終了月を入れる）
  const patchRow = (id: string, patch: Partial<TradeSystemPeriodDraft>) => {
    setAddMessage('');
    onRowsChange(patchPeriodDraft(rows, id, patch, unitRange, OPERATION_MONTH));
  };
  const handleDeleteRow = (id: string) => {
    setAddMessage('');
    onRowsChange(rows.filter((row) => row.id !== id));
  };
  const handleAddRow = () => {
    const range = defaultNewPeriodRange(
      resolvedRows,
      unitRange,
      OPERATION_MONTH
    );
    if (!range) {
      setAddMessage(
        '計画単位の計画期間が操作時点の年月より前に終わっているため、期間を追加できません。'
      );
      return;
    }
    setAddMessage('');
    addedCountRef.current += 1;
    onRowsChange([
      ...rows,
      {
        id: `added-${addedCountRef.current}`,
        startMonth: range.startMonth,
        endMonth: range.endMonth,
        tradeSystem: '',
        threshold: '',
        isNew: true,
        savedStartMonth: '',
        savedEndMonth: '',
      },
    ]);
  };

  return (
    <RightPane
      open={open}
      onClose={onClose}
      title={TRADE_SYSTEM_SETTING_LABEL}
      initialWidth={44}
      dirty={dirty}
      footer={
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onSubmit}
            className="btn-action-base btn-action-blue"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            保存
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {errors.length > 0 && (
          <div
            role="alert"
            className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700"
          >
            <p className="font-bold">{MASTER_MESSAGES['MSG-E-007']}</p>
            <ul className="mt-1 list-disc pl-5">
              {errors.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          </div>
        )}

        {/* 設定する計画単位 */}
        <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm text-gray-900">
          <dt className={FORM_LABEL_CLASS}>計画単位コード</dt>
          <dd>{planUnit?.code ?? '-'}</dd>
          <dt className={FORM_LABEL_CLASS}>計画単位のキー</dt>
          <dd>{planUnitKeyText}</dd>
          <dt className={FORM_LABEL_CLASS}>計画期間</dt>
          <dd>{unitRange ? formatMonthRange(unitRange) : '-'}</dd>
          {/* 保存した内容は、この計画単位を構成する商流販売店すべてに効く（件数を出す） */}
          <dt className={FORM_LABEL_CLASS}>構成する商流販売店</dt>
          <dd>{memberCount}件</dd>
        </dl>
        {/* 説明文は置かない。始まっている期間があるときだけ、操作できない理由を出す */}
        {hasPastPeriod && (
          <p className="text-xs text-gray-500">
            {lockedReasonMessage(
              `適用開始月が操作時点の年月（${OPERATION_MONTH}）より前`,
              `その期間の適用開始月・取引制度区分・${THRESHOLD_FIELD_LABEL}`
            )}
          </p>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                適用開始月
                <RequiredBadge position="after" />
              </TableHead>
              <TableHead>
                適用終了月
                <RequiredBadge position="after" />
              </TableHead>
              <TableHead>
                取引制度区分
                <RequiredBadge position="after" />
              </TableHead>
              {/* 見出しが長いため折り返し、入力欄の幅に収める */}
              <TableHead className="whitespace-normal">
                {THRESHOLD_FIELD_LABEL}
              </TableHead>
              <TableHead>
                <span className="sr-only">削除</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {resolvedRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-gray-600">
                  期間がありません（取引制度区分は未設定です）。
                </TableCell>
              </TableRow>
            )}
            {resolvedRows.map((row, i) => (
              <TradeSystemPeriodRow
                key={row.id}
                row={row}
                lineNumber={i + 1}
                onPatch={(patch) => patchRow(row.id, patch)}
                onDelete={() => handleDeleteRow(row.id)}
              />
            ))}
          </TableBody>
        </Table>

        <div className="flex flex-col gap-2">
          <div>
            <button
              type="button"
              className="btn-toolbar-outline"
              onClick={handleAddRow}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              期間を追加
            </button>
          </div>
          {addMessage && <p className="text-sm text-red-700">{addMessage}</p>}
          {/* 足した行に合わせて、前の期間の適用終了月を自動で直したことを知らせる */}
          {notices.map((notice) => (
            <p
              key={notice}
              className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-gray-900"
              data-adjustment-notice
            >
              {notice}
            </p>
          ))}
        </div>

        {/* 未設定になる期間（未設定の月があっても保存できる） */}
        <p
          className={
            unsetRanges.length > 0
              ? 'rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-gray-900'
              : 'text-sm text-gray-700'
          }
          data-unset-ranges
        >
          {unsetRanges.length > 0
            ? `未設定になる期間：${formatMonthRanges(unsetRanges)}（未設定のままでも保存できます）`
            : '未設定になる期間はありません。'}
        </p>
      </div>
    </RightPane>
  );
}
