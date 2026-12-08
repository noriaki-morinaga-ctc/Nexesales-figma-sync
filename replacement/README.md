# Figma Make 取り込み用（main 60ff86f3 時点の src 一式）

前回の取り込み（main 45be48fb）から src の 161 ファイルが変わりました（追加 10・変更 138・削除 13）。
パッケージの追加はありません。★廃止の画面（支払詳細(その他)・引用一覧・支払詳細(引用)・支払詳細(引用)入力・ロケ契約料一覧・未償却案件請求）を消したため、ファイルの削除があります。

Figma Make への指示：

GitHub の Nexesales-figma-sync リポジトリ（main ブランチ）の replacement/ の中身で、src を次のとおり置き換えてください。作業途中のエラーは無視してください。

1. 次の7つのフォルダーは、中身を丸ごと replacement/ の同じフォルダーで置き換えてください（今あるファイルはいったん全部消し、replacement/ にあるファイルだけにする。replacement/ に無いファイルは残さない）。
   - src/components ← replacement/components
   - src/constants ← replacement/constants
   - src/features ← replacement/features
   - src/mocks ← replacement/mocks
   - src/styles ← replacement/styles
   - src/types ← replacement/types
   - src/utils ← replacement/utils
2. src/app は、次の2ファイルだけ置き換えてください。
   - src/app/routes.tsx ← replacement/app/routes.tsx
   - src/app/routes.test.ts ← replacement/app/routes.test.ts
3. src/app/App.tsx と src/main.tsx は置き換えないでください。AG Grid ライセンスキーと初期表示の画面（currentPage の初期値）は Figma Make 側の今のままにしてください（App.tsx の変更は★廃止の画面の説明コメントを消しただけです）。
4. 置き換えた後、次の13ファイルが src に残っていないことを確かめてください（手順1で消えるはずのファイル）。

- src/features/payment/location-contract-fee-list/page.tsx
- src/features/payment/payment-detail-other/page.tsx
- src/features/payment/payment-detail-quote-entry/page.tsx
- src/features/payment/payment-detail-quote/page.tsx
- src/features/payment/quote-list/page.tsx
- src/features/payment/shared/quote/QuoteBasicInfoPane.tsx
- src/features/payment/shared/quote/QuoteNonProductExpensePane.tsx
- src/features/payment/shared/quote/QuotePaymentDetailPane.tsx
- src/features/payment/shared/quote/QuotePlanSelectionPane.tsx
- src/features/payment/unamortized-project-billing/page.tsx
- src/mocks/common/quoteBasicInfo.ts
- src/utils/payment/quote/quoteBasicInfo.test.ts
- src/utils/payment/quote/quoteBasicInfo.ts

※ import は @/ の別名（@ = src）を使います。vite.config の alias（'@' → ./src）はそのまま残してください。
※ ファイル名の大文字小文字は replacement/ のとおりにしてください。
※ src/features/payment/shared/quote/QuoteSelectionPane.tsx は消さずに残します（支払引用追加で使う部品です）。

（replacement/ には main 60ff86f3 時点の src 一式が入っています。App.tsx のライセンスキーは公開用に伏せ字 AG_GRID_LICENSE_KEY です。）
