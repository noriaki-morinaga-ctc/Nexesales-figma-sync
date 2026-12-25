// 拡売費一覧（PaymentNonProductExpensePane）のヘッダー・セルの部品（計画対象の全選択・枝番行の開閉・行メニュー）
import { ICellRendererParams, IHeaderParams } from 'ag-grid-community';
import { ChevronDown, ListChecks, Copy, Trash2, Undo2 } from 'lucide-react';
import {
  ExpandCollapseButton,
  HEADER_BUTTON_ICON_CLASS,
  HEADER_BUTTON_SIZE_CLASS,
} from '@/components/shared/common/ExpandCollapseButton';
import { RowActions, type RowAction } from '@/components/grid';
import { BUTTON_BASE, BUTTON_STYLES } from '@/styles/commonStyles';
import type { ExpenseRow } from '@/types/paymentDetail';
import {
  isSplitDestData,
  isBranchData,
} from '@/utils/payment/payment-detail/nonProductExpenseRows';
import { SplitIcon } from '@/components/shared/common/SplitIcon';
import { RowCountPopover } from '@/components/shared/common/RowCountPopover';

// 選択チェックボックス列のヘッダー。「全選択」「全解除」のボタンを置き、
// 押下で表示中の一覧の明細を全てチェック／全て解除する
//（全てチェック済みなら解除、それ以外はすべてチェック）。
// 計画引用の下ペインが閉じている間は非活性（UI/UX UX-158）。
export const PlanTargetSelectAllHeader = (props: IHeaderParams) => {
  // ヘッダーは生成時の params を保持し続けるため、params.context では古い関数を
  // 参照することがある。AG Grid 公式の getGridOption で常に最新の context を読む。
  const { hasPlanTarget, isAllPlanTargetsSelected, onToggleAllPlanTargets } =
    props.api.getGridOption('context') ?? props.context;
  const enabled = hasPlanTarget();
  const selected = enabled && isAllPlanTargetsSelected();
  const action = `計画引用の対象を全て${selected ? '解除' : 'チェック'}`;
  // アイコンだけのボタンにせず「全選択」「全解除」の文字を出す。見た目は見出しの「全展開」「折り畳み」
  //（ExpandCollapseButton の小さい版）とそろえる（Figma 支払詳細(追加口請求書有) #97・UI/UX UX-159）。
  return (
    <div className="flex h-full w-full items-center justify-start">
      <button
        type="button"
        disabled={!enabled}
        onClick={() => onToggleAllPlanTargets()}
        className={`${enabled ? BUTTON_STYLES.cancel : BUTTON_STYLES.disabled} ${BUTTON_BASE} flex shrink-0 items-center gap-1 text-sm font-normal whitespace-nowrap ${HEADER_BUTTON_SIZE_CLASS}`}
        aria-pressed={selected}
        title={enabled ? action : '計画引用の下ペインを開くと選べます'}
      >
        <ListChecks className={HEADER_BUTTON_ICON_CLASS} />
        {selected ? '全解除' : '全選択'}
      </button>
    </div>
  );
};

// 折りたたみ機能列のヘッダー。「全展開」「折り畳み」のボタン（ExpandCollapseButton。UI/UX UX-159）を置き、
// 押下で分割の枝番行を一括開閉する（全て展開中なら全て折りたたみ、それ以外は全て展開）。
// 対象の枝番行が1件もない場合は非活性（灰）にする。
export const BranchCollapseHeader = (props: IHeaderParams) => {
  // ヘッダーは生成時の params を保持し続けるため、params.context では古い関数を
  // 参照することがある。AG Grid 公式の getGridOption で常に最新の context を読む。
  const { hasAnyBranch, isAllBranchExpanded, onToggleAllCollapse } =
    props.api.getGridOption('context') ?? props.context;
  const enabled = hasAnyBranch();
  const expanded = enabled && isAllBranchExpanded();
  const action = `分割の枝番行を全て${expanded ? '折りたたむ' : '展開'}`;
  // アイコンだけのボタンにせず「全展開」「折り畳み」の文字を出す（Figma 支払詳細(追加口請求書有) #97・UI/UX UX-159）
  return (
    <div className="flex h-full w-full items-center justify-start">
      <ExpandCollapseButton
        isCompact
        isExpanded={expanded}
        disabled={!enabled}
        onToggle={() => onToggleAllCollapse()}
        title={enabled ? action : '分割の枝番行なし'}
      />
    </div>
  );
};

// 分割の枝番行の折りたたみボタン（親行の左端）。
// アイコンはカードの折りたたみ（CollapsibleCard）と揃えて ChevronDown を使い、
// 「∨」＝折りたたみ中（枝番行を隠している）、「∧」（180度回転）＝展開中とする。
// 親行以外（枝番行・グループ合計行・総合計行）と、枝番行を持たない親行では表示しない。
export const BranchCollapseCellRenderer = (props: ICellRendererParams) => {
  const row = props.data as ExpenseRow | undefined;
  if (!row || row.isGroup || row.isTotal || isBranchData(row)) return null;
  const { hasBranch, isCollapsed, onToggleCollapse } = props.context;
  // No. は未承認NET／その他の一覧で重複するため、判定には行そのものを渡す。
  if (!hasBranch(row)) return null;
  const collapsed = isCollapsed(row);
  return (
    <div className="flex h-full items-center justify-center">
      <button
        type="button"
        onClick={() => onToggleCollapse(row)}
        className="flex h-5 w-5 items-center justify-center rounded text-gray-700 hover:bg-gray-200 focus:ring-2 focus:ring-blue-500 focus:outline-none"
        aria-expanded={!collapsed}
        aria-label={`分割の枝番行を${collapsed ? '展開' : '折りたたむ'}`}
        title={`分割の枝番行を${collapsed ? '展開' : '折りたたむ'}`}
      >
        <ChevronDown
          className={`h-4 w-4 transition-transform ${
            collapsed ? '' : 'rotate-180'
          }`}
        />
      </button>
    </div>
  );
};

// 行操作（分割・コピー・削除・追加口処理）のレンダラー（共通部品 RowActions）。
// 支払詳細(自販機) 経費項目一覧の操作列と同様。合計行・グループ合計行は非表示。
// ・分割の枝番行（分割先「1-1」等）：削除のみ活性・他は非活性。
//   ただし分割の枝番行はgrid内で編集できるため、コピーも活性にする。
// ・コピー：枝番行でない明細行と、分割の枝番行が活性（未承認NET一覧は非活性）。
// ・削除：枝番行と、その他一覧の明細行が活性（未承認NET一覧の明細行は非活性）。
//   ただし枝番行（分割・計画）を持つ親行は、先に枝番行を削除する運用のため非活性。
// ・追加口処理：その他一覧の枝番行以外で活性。未承認NET一覧では設けない
//   （未承認NET明細は追加口の「追加口NET」「支払NET」から自動連動するため、
//    追加口へ戻す操作を持たない → 20260710_第16回 決定事項18）。
// ・計画選択：設定先をチェックボックス列で選ぶ動線へ移行したため、本操作メニューに
//   は設けない（グリッド外の「販売計画選択」ボタンから開く）。
// ・振替：振替詳細画面で行うため、本操作メニューには設けない。
export const RowMenuCellRenderer = (props: ICellRendererParams) => {
  if (props.data?.isTotal || props.data?.isGroup) return null;
  const {
    onSplitCost,
    onCopyRow,
    onRevert,
    onDeleteRow,
    hasAnyBranchOfRow,
    hasNetGroup,
  } = props.context;
  // 枝番行（分割先・計画選択）は親行データの再掲のため、削除以外の操作を非活性にする。
  const isBranchRow = isBranchData(props.data);
  const disableOthers = isBranchRow;
  // コピーは「枝番行でないこと」「未承認NET一覧の行でないこと」のみで判定する
  //（No.（行番）は見ない）。
  //   分割の枝番行はgrid内で分割先ごとの値を編集できるため、複製できるよう活性にする。
  const isCopyEnabled = isSplitDestData(props.data)
    ? true
    : !disableOthers && !props.data?.isNetUnapproved;
  // 削除：枝番行（分割先・計画選択）は利用者が分割・計画選択で作成した行のため活性。
  //   明細行はその他一覧のみ活性（未承認NET一覧の明細は追加口から自動連動するため不可）。
  //   枝番行を持つ親行は、内訳の枝番行が残ってしまうため非活性とする
  //  （枝番行をすべて削除してから親行を削除する）。
  const isDeleteEnabled =
    (isBranchRow || !props.data?.isNetUnapproved) &&
    (isBranchRow || !hasAnyBranchOfRow?.(props.data));
  // 追加口処理：押下で当該行を追加口へ戻す。
  //   その他一覧の明細行のみ活性。未承認NET一覧の明細と分割先の枝番行は不可
  //   （→ 20260710_第16回 決定事項18）。
  const isRevertActive = !disableOthers && !props.data?.isNetUnapproved;
  // 分割：押下で当該行に分割の枝番行を追加する。枝番行は分割元にできないため非活性。
  const splitDisabled = isBranchRow;
  // 行の操作は共通部品 RowActions（UX-126 → 02 §7「行の操作」）。表ごとに個数を固定し、押せない操作は灰色にする。
  //   追加口処理は追加口と拡売費の間で明細を移す操作のため、拡売費処理を持たない画面（請求書無）では設けない。
  //   請求書有＝4個（︙のメニュー）、請求書無・商流販売店紐づけなし＝3個（並べる）。
  const actions: RowAction[] = [
    {
      label: '分割',
      icon: SplitIcon,
      tone: 'blue',
      onClick: () => onSplitCost?.(props.data, 1),
      // 押すと「分割先の行数」の小さい窓を出し、入れた数だけ分割先の行を足す（UI/UX分科会 第4回 決定1。UX-273）
      popover: (close) => (
        <RowCountPopover
          label="分割先の行数"
          onSubmit={(count) => {
            close();
            onSplitCost?.(props.data, count);
          }}
        />
      ),
      disabled: splitDisabled,
    },
    {
      label: 'コピー',
      icon: Copy,
      tone: 'green',
      onClick: () => onCopyRow?.(props.data),
      disabled: !isCopyEnabled,
    },
    {
      label: '削除',
      icon: Trash2,
      tone: 'red',
      onClick: () => onDeleteRow?.(props.data),
      disabled: !isDeleteEnabled,
    },
  ];
  if (hasNetGroup) {
    // 追加口処理：押下で当該行を追加口へ戻す（onRevert）。
    actions.push({
      label: '追加口処理',
      icon: Undo2,
      tone: 'blue',
      onClick: () => onRevert?.(props.data),
      disabled: !isRevertActive,
    });
  }
  return <RowActions actions={actions} />;
};
