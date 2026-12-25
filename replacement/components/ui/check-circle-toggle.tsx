// チェックサークル（自作・改変可）。ToDo の完了・お知らせの既読などを切り替える、アイコンだけのボタン。
// 見た目と動きは、ASD の案（top画面_既読・完了表現_mock_v3.html の「C チェックサークル」）に合わせる。
// ・オフ（未完了・未読）：灰色の枠の丸だけを出す。マウスを載せると、丸の枠とチェックを色付きで薄く出す
// ・オン（完了・既読）：色で塗った丸に白いチェックを出す。マウスを載せると、灰色の丸に白い戻す矢印を出す
// ・マウスを載せる、またはキーボードで選ぶと、ボタンの右下にツールチップ（ui/tooltip）で押したときの操作を出す
// ・押した直後は、マウスが離れるまで、マウスを載せたときの表示とツールチップを出さない
// ・押してもカードが開いたり閉じたりしないよう、クリックの伝わりを止める
// ・OS の「視差効果を減らす」設定のときは、切り替えの動きと押したときの動きを止める
import { type MouseEvent, useRef, useState } from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';
import { cn } from './utils';

// 色（ToDo は緑、お知らせは青）
export type CheckCircleColor = 'green' | 'blue';

interface CheckCircleToggleProps {
  // オンか（完了・既読）
  checked: boolean;
  // 押したときの処理（オン・オフの切り替えは呼ぶ側で行う）
  onToggle: () => void;
  // オフのときのツールチップ（例：「完了にする」「既読にする」）
  tooltipOff: string;
  // オンのときのツールチップ（例：「未完了に戻す」「未読に戻す」）
  tooltipOn: string;
  // 読み上げの文言（例：「「タイトル」を完了にする」）
  ariaLabel: string;
  // 色（既定は緑）
  color?: CheckCircleColor;
  // 置き場所（位置・余白）の className。ボタンを包む要素に付ける
  className?: string;
}

// 色ごとのクラス（線・塗り・押したときの波紋の枠）
const ACCENT_CLASSES: Record<
  CheckCircleColor,
  { stroke: string; fill: string; ripple: string }
> = {
  green: {
    stroke: 'stroke-green-600',
    fill: 'fill-green-600',
    ripple: 'border-green-600',
  },
  blue: {
    stroke: 'stroke-brand-blue',
    fill: 'fill-brand-blue',
    ripple: 'border-brand-blue',
  },
};
// オフの枠、オンでマウスを載せたときの丸の色
const NEUTRAL_STROKE_CLASS = 'stroke-gray-400';
const NEUTRAL_FILL_CLASS = 'fill-gray-400';
// チェックの線の長さ（線を引く動きに使う。チェックを隠すときの stroke-dashoffset も同じ 14）
const CHECK_DASH = 14;

// 押したときに少し弾ませる動き・丸の外へ広げる波紋（Web Animations API）
const BOUNCE_KEYFRAMES: Keyframe[] = [
  { transform: 'scale(.93)' },
  { transform: 'scale(1.05)', offset: 0.55 },
  { transform: 'scale(1)' },
];
const BOUNCE_TIMING: KeyframeAnimationOptions = {
  duration: 260,
  easing: 'ease-out',
};
const RIPPLE_KEYFRAMES: Keyframe[] = [
  { transform: 'scale(.8)', opacity: 0.8 },
  { transform: 'scale(2.4)', opacity: 0 },
];
const RIPPLE_TIMING: KeyframeAnimationOptions = {
  duration: 360,
  easing: 'ease-out',
};

// 動きを減らす設定か
const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

export function CheckCircleToggle({
  checked,
  onToggle,
  tooltipOff,
  tooltipOn,
  ariaLabel,
  color = 'green',
  className,
}: CheckCircleToggleProps) {
  const [isHovered, setIsHovered] = useState(false);
  // 押した直後（マウスが離れるまで、またはフォーカスが外れるまで）
  const [isJustToggled, setIsJustToggled] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const rippleRef = useRef<HTMLSpanElement>(null);

  const accent = ACCENT_CLASSES[color];
  const showHover = isHovered && !isJustToggled;

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    // カードの開閉に伝わらないようにする
    e.stopPropagation();
    setIsJustToggled(true);
    if (!prefersReducedMotion()) {
      buttonRef.current?.animate(BOUNCE_KEYFRAMES, BOUNCE_TIMING);
      rippleRef.current?.animate(RIPPLE_KEYFRAMES, RIPPLE_TIMING);
    }
    onToggle();
  };
  const handleMouseEnter = () => setIsHovered(true);
  const handleMouseLeave = () => {
    setIsHovered(false);
    setIsJustToggled(false);
  };
  const handleBlur = () => setIsJustToggled(false);

  return (
    <span className={cn('inline-flex', className)}>
      {/* ツールチップは押すと閉じ、マウスが離れるまで出し直さない（Radix の Tooltip の動き） */}
      <Tooltip disableHoverableContent>
        <TooltipTrigger asChild>
          <button
            ref={buttonRef}
            type="button"
            aria-pressed={checked}
            aria-label={ariaLabel}
            onClick={handleClick}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            onBlur={handleBlur}
            className="relative inline-flex size-7.5 cursor-pointer items-center justify-center rounded-full border border-transparent bg-transparent p-0 transition-transform duration-80 ease-out select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 active:scale-93 motion-reduce:transition-none"
          >
            <svg
              viewBox="0 0 20 20"
              className="size-6 overflow-visible"
              aria-hidden="true"
            >
              {/* 枠の丸 */}
              <circle
                cx={10}
                cy={10}
                r={8.6}
                fill="none"
                strokeWidth={1.6}
                className={cn(
                  checked === showHover ? NEUTRAL_STROKE_CLASS : accent.stroke,
                  'transition-colors duration-120 motion-reduce:transition-none'
                )}
              />
              {/* 塗った丸（オンのとき）。丸の中心（viewBox の中心）から大きくする */}
              <circle
                cx={10}
                cy={10}
                r={9.4}
                className={cn(
                  checked && showHover ? NEUTRAL_FILL_CLASS : accent.fill,
                  checked ? 'scale-100' : 'scale-0',
                  'origin-center [transition:scale_180ms_cubic-bezier(.3,1.6,.5,1),fill_120ms] motion-reduce:transition-none'
                )}
              />
              {/* チェック */}
              <path
                d="M6 10.4l2.7 2.7L14.2 7.4"
                fill="none"
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={CHECK_DASH}
                className={cn(
                  checked ? 'stroke-white' : accent.stroke,
                  checked || showHover
                    ? '[stroke-dashoffset:0]'
                    : '[stroke-dashoffset:14]',
                  checked
                    ? showHover
                      ? 'opacity-0'
                      : 'opacity-100'
                    : showHover
                      ? 'opacity-55'
                      : 'opacity-0',
                  '[transition:stroke-dashoffset_180ms_ease_40ms,opacity_100ms,stroke_120ms] motion-reduce:transition-none'
                )}
              />
              {/* 戻す矢印（オンでマウスを載せたとき） */}
              <path
                d="M7 8.2h4.6a2.6 2.6 0 010 5.2H8.5M7 8.2l2-2M7 8.2l2 2"
                fill="none"
                strokeWidth={1.9}
                strokeLinecap="round"
                strokeLinejoin="round"
                className={cn(
                  'stroke-white transition-opacity duration-120 motion-reduce:transition-none',
                  checked && showHover ? 'opacity-100' : 'opacity-0'
                )}
              />
            </svg>
            {/* 押したときの波紋 */}
            <span
              ref={rippleRef}
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute inset-0 m-auto size-6 rounded-full border-2 opacity-0',
                accent.ripple
              )}
            />
          </button>
        </TooltipTrigger>
        {/* ツールチップ（押したときの操作）。ボタンの右下に、矢印なしの濃い灰色で出す。
            ui/tooltip の矢印は Radix が display を inline style で指定するため、大きさを 0 にして消す
            （矢印の高さがボタンとの間に足されないようにする） */}
        <TooltipContent
          side="bottom"
          align="end"
          sideOffset={5}
          className="rounded-md bg-gray-800 px-2 py-1 leading-normal font-medium whitespace-nowrap text-white [&_svg]:size-0"
        >
          {checked ? tooltipOn : tooltipOff}
        </TooltipContent>
      </Tooltip>
    </span>
  );
}
