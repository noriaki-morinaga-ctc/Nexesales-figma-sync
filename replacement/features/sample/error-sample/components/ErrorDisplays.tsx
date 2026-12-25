// エラー表示の見本で使う、エラーの表示の部品
//（メッセージの枠・取得の失敗・入力欄の下のエラー・「ページが見つかりません」のページ・権限なしのエラーダイアログ）。
import { CircleAlert, SearchX, X } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { RequiredBadge } from '@/components/ui/required-badge';
import { useAppNavigation } from '@/components/ui/use-app-navigation';
import { CARD_TITLE_CLASS, FORM_LABEL_CLASS } from '@/styles/commonStyles';

// 赤いメッセージの枠（枠・背景は赤、文字は値と同じほぼ黒、アイコンは赤）
const ERROR_ALERT_CLASS =
  'border-red-300 bg-red-50 text-gray-900 [&>svg]:text-red-600';

interface ErrorBannerProps {
  /** 出すメッセージ（複数のときは改行して並べる） */
  messages: readonly string[];
  /** × を押したとき */
  onClose: () => void;
}

// サーバーのチェックエラーのメッセージ。画面上部・一覧の上部・右ペインの上部に出し、× で消せる
export function ErrorBanner({ messages, onClose }: ErrorBannerProps) {
  return (
    <Alert className={`${ERROR_ALERT_CLASS} mb-3 pr-12`}>
      <CircleAlert aria-hidden="true" />
      <AlertDescription className="text-gray-900">
        {messages.map((message) => (
          <p key={message}>{message}</p>
        ))}
      </AlertDescription>
      <button
        type="button"
        aria-label="メッセージを閉じる"
        title="メッセージを閉じる"
        className="absolute top-2.5 right-3 rounded text-gray-700 hover:text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
        onClick={onClose}
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </Alert>
  );
}

interface FetchErrorProps {
  /** 「再試行」を押したとき */
  onRetry: () => void;
}

// 明細の取得の失敗。画面全体はエラーにせず、一覧の場所に再試行と一緒に出す
export function FetchError({ onRetry }: FetchErrorProps) {
  return (
    <Alert className={ERROR_ALERT_CLASS}>
      <CircleAlert aria-hidden="true" />
      <AlertTitle>明細の取得に失敗しました</AlertTitle>
      <AlertDescription className="text-gray-900">
        <p>時間をおいて、もう一度お試しください。</p>
        <button type="button" className="btn-toolbar-outline" onClick={onRetry}>
          再試行
        </button>
      </AlertDescription>
    </Alert>
  );
}

interface FieldWithErrorProps {
  /** 入力欄の id（エラーの id は `${id}-error`） */
  id: string;
  label: string;
  required?: boolean;
  /** 入力チェックエラー（無いときは null） */
  error: string | null;
  /** 入力欄 */
  children: React.ReactNode;
}

// 項目名・入力欄と、入力欄の下の入力チェックエラー
export function FieldWithError({
  id,
  label,
  required = false,
  error,
  children,
}: FieldWithErrorProps) {
  return (
    <div>
      <label
        htmlFor={id}
        className={`mb-1 flex items-center ${FORM_LABEL_CLASS}`}
      >
        {required && <RequiredBadge />}
        {label}
      </label>
      {children}
      {error !== null && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1 text-xs text-red-600"
        >
          {error}
        </p>
      )}
    </div>
  );
}

// 「ページが見つかりません」のページ。URL を直接指定して、存在しないページを開いたときに出す
export function NotFoundPage() {
  const navigate = useAppNavigation();
  return (
    <section
      aria-labelledby="not-found-heading"
      className="mx-auto flex min-h-80 w-full max-w-2xl flex-col items-center justify-center gap-4 px-6 py-12 text-center"
    >
      <SearchX className="h-8 w-8 text-gray-500" aria-hidden="true" />
      <h2 id="not-found-heading" className={CARD_TITLE_CLASS}>
        ページが見つかりません
      </h2>
      <div className="grid gap-1 text-sm text-gray-700">
        <p>
          お探しのページは、移動または削除されたか、URL
          が正しくない可能性があります。
        </p>
        <p>URL をご確認のうえ、TOP画面からもう一度お探しください。</p>
      </div>
      <button
        type="button"
        className="btn-action-base btn-action-blue"
        onClick={() => navigate('top')}
      >
        TOP画面へ戻る
      </button>
    </section>
  );
}

// 画面を開く権限が無いときのエラーダイアログ。後ろの画面は出さない。
// ボタンのほか、×・Esc で閉じたときも TOP画面へ移る（移動は onOpenChange の 1 か所だけで行う）
export function ForbiddenDialog() {
  const navigate = useAppNavigation();
  return (
    <ConfirmDialog
      open
      acknowledgeOnly
      title="このページを表示する権限がありません"
      description="このページを利用できる権限が付与されていません。利用が必要な場合は、システム管理者へお問い合わせください。"
      confirmLabel="TOP画面へ戻る"
      onConfirm={() => undefined}
      onOpenChange={(open) => {
        if (!open) navigate('top');
      }}
    />
  );
}
