// エラー表示の見本：右ペイン。ペインの中の操作で起きたエラーは、ペインの中に出す
//（サーバーのチェックエラーはペインの上部、入力チェックエラーは入力欄の下）。
import { useState } from 'react';

import { NumericInput } from '@/components/ui/numeric-input';
import { RightPane } from '@/components/ui/right-pane';
import { PANE_OUT_OF_RANGE_QTY, PANE_QTY } from '@/mocks/sample/error-sample';
import { TEXT_INPUT_CLASS } from '@/styles/commonStyles';
import {
  errorWhileTyping,
  qtyTextError,
} from '@/features/sample/error-sample/utils';
import { ErrorBanner, FieldWithError } from './ErrorDisplays';

/** 場面の種類（server はサーバーのチェックエラー、input は入力チェックエラー） */
export type PaneMode = 'server' | 'input';

const QTY_INPUT_ID = 'error-sample-pane-qty';

interface ErrorSamplePaneProps {
  mode: PaneMode;
  /** ペインの上部に出すサーバーのチェックエラー */
  messages: readonly string[];
  /** メッセージの × を押したとき */
  onMessagesClose: () => void;
  onClose: () => void;
}

export function ErrorSamplePane({
  mode,
  messages,
  onMessagesClose,
  onClose,
}: ErrorSamplePaneProps) {
  // 入力チェックエラーの場面は、範囲の外の値を入れてフォーカスを外したあとの状態から始める
  const [qty, setQty] = useState(
    mode === 'input' ? PANE_OUT_OF_RANGE_QTY : PANE_QTY
  );
  const [qtyMessage, setQtyMessage] = useState<string | null>(
    mode === 'input' ? qtyTextError(PANE_OUT_OF_RANGE_QTY) : null
  );
  return (
    <RightPane
      open
      onClose={onClose}
      title="明細の編集（見本）"
      // 見本の入力は保存の対象にしないため、閉じるときの破棄の確認は出さない
      disableDiscardConfirm
    >
      {messages.length > 0 && (
        <ErrorBanner messages={messages} onClose={onMessagesClose} />
      )}
      <FieldWithError
        id={QTY_INPUT_ID}
        label="数量"
        required
        error={qtyMessage}
      >
        <NumericInput
          id={QTY_INPUT_ID}
          value={qty}
          onChange={(e) => {
            const { value } = e.target;
            setQty(value);
            setQtyMessage((shown) =>
              errorWhileTyping(shown, qtyTextError(value))
            );
          }}
          onBlur={(e) => setQtyMessage(qtyTextError(e.target.value))}
          aria-required="true"
          aria-invalid={qtyMessage !== null}
          aria-describedby={
            qtyMessage === null ? undefined : `${QTY_INPUT_ID}-error`
          }
          className={`${TEXT_INPUT_CLASS} text-right`}
        />
      </FieldWithError>
    </RightPane>
  );
}
