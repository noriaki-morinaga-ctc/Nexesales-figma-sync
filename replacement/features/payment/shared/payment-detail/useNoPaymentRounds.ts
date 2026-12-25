// 支払詳細の「支払無し」（当月は支払が発生しない伝票）の状態を、支払回数ごとに持つ共通フック。支払詳細の各画面で共用する。
// 支払一覧と同じく未申請との間を行き来する（→ 20260724_第23回_共通 決定事項8）。理由はフッターのコメントへ書く。
// 画面全体で1つの値にすると、ある回を支払無しにしたとき、切り替えたほかの回まで支払無しになるため、回ごとに持つ（UI/UX UX-279）。
import { useState } from 'react';

interface UseNoPaymentRoundsResult {
  // 表示中の支払回が支払無しか
  isNoPayment: boolean;
  // 支払回のステータス。支払無しを押した回は「支払無し」、ほかの回は渡したステータスのまま返す
  //（フッターのボタンの活性と、支払回数のタブの要約に使う）
  statusOfRound: (round: string, status: string) => string;
  // 表示中の支払回の支払無しを切り替える
  toggleNoPayment: () => void;
}

export function useNoPaymentRounds(
  // 表示中の支払回数
  activeRound: string
): UseNoPaymentRoundsResult {
  const [noPaymentRounds, setNoPaymentRounds] = useState<string[]>([]);

  return {
    isNoPayment: noPaymentRounds.includes(activeRound),
    statusOfRound: (round, status) =>
      noPaymentRounds.includes(round) ? '支払無し' : status,
    toggleNoPayment: () =>
      setNoPaymentRounds((prev) =>
        prev.includes(activeRound)
          ? prev.filter((round) => round !== activeRound)
          : [...prev, activeRound]
      ),
  };
}
