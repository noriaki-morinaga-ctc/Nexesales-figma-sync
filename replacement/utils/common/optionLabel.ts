// 選択肢から、選んでいる値（value）の表示名（label）を引く（入力欄に出ている名前と同じ）。
// 選んでいない・選択肢に無い値は空文字（表示側で「-」にする）。
// 例：カードを閉じたときの見出しの要約（BasicInfoCollapsedSummary）に、入力欄で選んだ値を出す
export const optionLabelOf = (
  options: readonly { value: string; label: string }[],
  value: string
): string => options.find((option) => option.value === value)?.label ?? '';
