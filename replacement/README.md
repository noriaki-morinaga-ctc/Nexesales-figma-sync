# Figma Make 取り込み用（main 45be48fb 時点の src 一式）

前回の取り込み（main 2d1d162c）から 21 ファイルが変わりました（追加 1・変更 20）。
削除したファイルとパッケージの追加はありません。変わったファイルだけ置き換えてください。

Figma Make への指示：

GitHub の Nexesales-figma-sync リポジトリ（main ブランチ）の replacement/ にある次の 21 ファイルで、
src の同じ場所のファイルを置き換えてください（「追加」は新しく作ってください）。ほかのファイルは変えないでください。
作業途中のエラーは無視してください。

| 種類 | 取り込み元 | 置き換え先 |
|---|---|---|
| 変更 | replacement/components/grid/index.ts | src/components/grid/index.ts |
| 追加 | replacement/components/grid/useFitColumnsToGridWidth.ts | src/components/grid/useFitColumnsToGridWidth.ts |
| 変更 | replacement/features/actual/sales-actual-detail/page.tsx | src/features/actual/sales-actual-detail/page.tsx |
| 変更 | replacement/features/payment/payment-detail-unlinked/components/AggregationPane.tsx | src/features/payment/payment-detail-unlinked/components/AggregationPane.tsx |
| 変更 | replacement/features/payment/payment-detail-unlinked/components/SearchPane.tsx | src/features/payment/payment-detail-unlinked/components/SearchPane.tsx |
| 変更 | replacement/features/payment/payment-detail-vending/constants.ts | src/features/payment/payment-detail-vending/constants.ts |
| 変更 | replacement/features/payment/payment-detail-vending/page.tsx | src/features/payment/payment-detail-vending/page.tsx |
| 変更 | replacement/features/payment/payment-detail-vending/paymentDetailVending.types.ts | src/features/payment/payment-detail-vending/paymentDetailVending.types.ts |
| 変更 | replacement/features/payment/payment-detail-vending/utilsDetailColumns.tsx | src/features/payment/payment-detail-vending/utilsDetailColumns.tsx |
| 変更 | replacement/features/payment/payment-detail-vending/utilsRows.ts | src/features/payment/payment-detail-vending/utilsRows.ts |
| 変更 | replacement/features/payment/payment-detail-vending/utilsSummary.tsx | src/features/payment/payment-detail-vending/utilsSummary.tsx |
| 変更 | replacement/features/payment/payment-detail-with-invoice/components/AggregationPane.tsx | src/features/payment/payment-detail-with-invoice/components/AggregationPane.tsx |
| 変更 | replacement/features/payment/payment-detail-without-invoice/components/AggregationPane.tsx | src/features/payment/payment-detail-without-invoice/components/AggregationPane.tsx |
| 変更 | replacement/features/payment/shared/billing/BillingBasicInfoPane.tsx | src/features/payment/shared/billing/BillingBasicInfoPane.tsx |
| 変更 | replacement/features/payment/shared/payment-detail/PaymentAmountBreakdownTable.tsx | src/features/payment/shared/payment-detail/PaymentAmountBreakdownTable.tsx |
| 変更 | replacement/features/payment/shared/payment-detail/PaymentInfoFields.tsx | src/features/payment/shared/payment-detail/PaymentInfoFields.tsx |
| 変更 | replacement/features/payment/shared/payment-detail/PaymentRoundBar.tsx | src/features/payment/shared/payment-detail/PaymentRoundBar.tsx |
| 変更 | replacement/features/sales-plan/plan-detail-vending/page.tsx | src/features/sales-plan/plan-detail-vending/page.tsx |
| 変更 | replacement/mocks/payment/payment-detail-vending/paymentDetail.ts | src/mocks/payment/payment-detail-vending/paymentDetail.ts |
| 変更 | replacement/styles/commonStyles.ts | src/styles/commonStyles.ts |
| 変更 | replacement/utils/common/orgCascade.ts | src/utils/common/orgCascade.ts |

※ 今回は src/app/App.tsx を置き換えません。AG Grid ライセンスキーと初期表示の画面（currentPage の初期値）は Figma Make 側の今のままにしてください。
※ src/components/grid/index.ts に useFitColumnsToGridWidth の export が1行増えています。新しく作る src/components/grid/useFitColumnsToGridWidth.ts と一緒に置き換えてください。
※ import は @/ の別名（@ = src）を使います。vite.config の alias（'@' → ./src）はそのまま残してください。

（replacement/ には main 45be48fb 時点の src 一式が入っています。App.tsx のライセンスキーは公開用に伏せ字 AG_GRID_LICENSE_KEY です。）
