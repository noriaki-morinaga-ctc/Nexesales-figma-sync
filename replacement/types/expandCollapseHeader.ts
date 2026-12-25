// 表の左上の見出しに置く「全展開」「折り畳み」の状態の型（UI/UX UX-148）。
// 見出しの部品（ExpandCollapseHeader）・列の定義（expandCollapseHeaderDef）・状態のフック
// （useExpandCollapseHeaderStore）が共通で使う（共通部品どうしで型だけを参照しないよう types に置く → 02 §10.4）。

// 「全展開」「折り畳み」の状態と処理（表の左上の見出しの中のボタンへ渡す値）
export interface ExpandCollapseHeaderParams {
  isExpanded: boolean;
  onToggle: () => void;
  // 開閉するものが無いとき（補助項目の無い表など）はボタンを出さない
  isHidden?: boolean;
}

// 見出しの中のボタンへ状態を届ける入れ物（参照は変わらない）。
// 列の定義に状態を直接入れると、押すたびに列の定義を作り直すことになり列幅が戻るため、
// 列の定義にはこの入れ物だけを渡し、見出しは useSyncExternalStore（React 公式）で読む。
export interface ExpandCollapseHeaderStore {
  getSnapshot: () => ExpandCollapseHeaderParams;
  subscribe: (listener: () => void) => () => void;
}
