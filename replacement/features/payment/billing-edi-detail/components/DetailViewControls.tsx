// 「請求EDI明細」カードのタイトル行の左に置く表示の切替（→ 02 §6）。
// 前のエラー／次のエラー（未修正の入力可セル〔データ不正の項目〕を表示順に辿る）と、エラー行のみの絞り込み。
// どちらも値は変えず見え方だけを変える。
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { HeaderDivider } from '@/components/shared/common/HeaderDivider';
import {
  BUTTON_STYLES,
  BUTTON_BASE,
  CARD_HEADER_BUTTON_HEIGHT_CLASS,
} from '@/styles/commonStyles';

// 未修正の入力可セルの件数、フォーカス中のセルが何件目か（0始まり。対象外なら -1）、前後に移動先があるか
export interface ErrorCellNavState {
  total: number;
  current: number;
  hasPrev: boolean;
  hasNext: boolean;
}

interface DetailViewControlsProps {
  errorCellNav: ErrorCellNavState;
  onJumpError: (direction: 'prev' | 'next') => void;
  isErrorRowsOnly: boolean;
  onErrorRowsOnlyChange: (checked: boolean) => void;
  // エラーサマリで絞り込み中は、エラー行のみの切替を非活性にする（絞り込みが優先）
  isErrorRowsOnlyDisabled: boolean;
}

export function DetailViewControls({
  errorCellNav,
  onJumpError,
  isErrorRowsOnly,
  onErrorRowsOnlyChange,
  isErrorRowsOnlyDisabled,
}: DetailViewControlsProps) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      {/* 移動先が無い側のボタンは非活性にする */}
      <button
        type="button"
        onClick={() => onJumpError('prev')}
        disabled={!errorCellNav.hasPrev}
        className={`${CARD_HEADER_BUTTON_HEIGHT_CLASS} flex items-center gap-1 px-2 whitespace-nowrap text-sm ${errorCellNav.hasPrev ? BUTTON_STYLES.outline : BUTTON_STYLES.disabled} ${BUTTON_BASE}`}
        aria-label="前のエラー"
      >
        <ChevronLeft className="h-4 w-4" />
        前のエラー
      </button>
      <span className="min-w-20 text-center text-sm text-gray-700">
        {errorCellNav.current >= 0 ? errorCellNav.current + 1 : '-'} /{' '}
        {errorCellNav.total} 件
      </span>
      <button
        type="button"
        onClick={() => onJumpError('next')}
        disabled={!errorCellNav.hasNext}
        className={`${CARD_HEADER_BUTTON_HEIGHT_CLASS} flex items-center gap-1 px-2 whitespace-nowrap text-sm ${errorCellNav.hasNext ? BUTTON_STYLES.outline : BUTTON_STYLES.disabled} ${BUTTON_BASE}`}
        aria-label="次のエラー"
      >
        次のエラー
        <ChevronRight className="h-4 w-4" />
      </button>
      <HeaderDivider />
      <label className="flex items-center gap-1 text-sm whitespace-nowrap text-gray-700">
        <input
          type="checkbox"
          className="h-4 w-4"
          checked={isErrorRowsOnly}
          disabled={isErrorRowsOnlyDisabled}
          onChange={(e) => onErrorRowsOnlyChange(e.target.checked)}
        />
        エラー行のみ
      </label>
    </div>
  );
}
