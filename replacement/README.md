# Figma Make 取り込み用（main 70dbcf2f 時点の src 一式）

前回の取り込み（main eadb9d5b）から src の 39 ファイルが変わりました（追加 1・変更 38）。
ファイルの削除・パッケージの追加・src/app の変更はありません。

Figma Make への指示：

GitHub の Nexesales-figma-sync リポジトリ（main ブランチ）の replacement/ の中身で、src の次の39ファイルを置き換えてください（無いファイルは新しく作ってください）。replacement/ の中のパスは src/ からのパスと同じです（例：replacement/components/ui/collapsible-card.tsx → src/components/ui/collapsible-card.tsx）。作業途中のエラーは無視してください。

- src/components/grid/GridComponents.tsx ← replacement/components/grid/GridComponents.tsx
- src/components/grid/useRevealNewRows.ts ← replacement/components/grid/useRevealNewRows.ts
- src/components/ui/collapsible-card.tsx ← replacement/components/ui/collapsible-card.tsx
- src/features/actual/sales-actual-detail/page.tsx ← replacement/features/actual/sales-actual-detail/page.tsx
- src/features/master/distribution-retailer-master/components/PlanUnitView.tsx ← replacement/features/master/distribution-retailer-master/components/PlanUnitView.tsx
- src/features/master/distribution-retailer-master/constants.ts ← replacement/features/master/distribution-retailer-master/constants.ts
- src/features/master/distribution-retailer-master/utilsPlanUnitColumns.tsx ← replacement/features/master/distribution-retailer-master/utilsPlanUnitColumns.tsx
- src/features/payment/payment-detail-unlinked/components/AggregationPane.tsx ← replacement/features/payment/payment-detail-unlinked/components/AggregationPane.tsx
- src/features/payment/payment-detail-unlinked/components/PaymentDetailPane.tsx ← replacement/features/payment/payment-detail-unlinked/components/PaymentDetailPane.tsx
- src/features/payment/payment-detail-unlinked/page.tsx ← replacement/features/payment/payment-detail-unlinked/page.tsx
- src/features/payment/payment-detail-vending/components/EvidenceUploadPane.tsx ← replacement/features/payment/payment-detail-vending/components/EvidenceUploadPane.tsx
- src/features/payment/payment-detail-vending/components/EvidenceViewerPane.tsx ← replacement/features/payment/payment-detail-vending/components/EvidenceViewerPane.tsx
- src/features/payment/payment-detail-vending/evidenceUnarrived.ts ← replacement/features/payment/payment-detail-vending/evidenceUnarrived.ts
- src/features/payment/payment-detail-vending/page.tsx ← replacement/features/payment/payment-detail-vending/page.tsx
- src/features/payment/payment-detail-with-invoice/components/AggregationPane.tsx ← replacement/features/payment/payment-detail-with-invoice/components/AggregationPane.tsx
- src/features/payment/payment-detail-with-invoice/components/DetailTable.tsx ← replacement/features/payment/payment-detail-with-invoice/components/DetailTable.tsx
- src/features/payment/payment-detail-with-invoice/components/PaymentDetailPane.tsx ← replacement/features/payment/payment-detail-with-invoice/components/PaymentDetailPane.tsx
- src/features/payment/payment-detail-with-invoice/page.tsx ← replacement/features/payment/payment-detail-with-invoice/page.tsx
- src/features/payment/payment-detail-without-invoice/components/AggregationPane.tsx ← replacement/features/payment/payment-detail-without-invoice/components/AggregationPane.tsx
- src/features/payment/payment-detail-without-invoice/components/DetailTable.tsx ← replacement/features/payment/payment-detail-without-invoice/components/DetailTable.tsx
- src/features/payment/payment-detail-without-invoice/components/PaymentDetailPane.tsx ← replacement/features/payment/payment-detail-without-invoice/components/PaymentDetailPane.tsx
- src/features/payment/payment-detail-without-invoice/page.tsx ← replacement/features/payment/payment-detail-without-invoice/page.tsx
- src/features/payment/payment-list/page.tsx ← replacement/features/payment/payment-list/page.tsx
- src/features/payment/shared/payment-detail/AdditionalPaymentBasicInfoPane.tsx ← replacement/features/payment/shared/payment-detail/AdditionalPaymentBasicInfoPane.tsx
- src/features/payment/shared/payment-detail/EvidenceButton.tsx ← replacement/features/payment/shared/payment-detail/EvidenceButton.tsx
- src/features/payment/shared/payment-detail/PaymentNonProductExpensePane.tsx ← replacement/features/payment/shared/payment-detail/PaymentNonProductExpensePane.tsx
- src/features/payment/shared/payment-detail/PaymentPlanSelectionPane.tsx ← replacement/features/payment/shared/payment-detail/PaymentPlanSelectionPane.tsx
- src/features/payment/transfer-detail/components/NonProductExpensePane.tsx ← replacement/features/payment/transfer-detail/components/NonProductExpensePane.tsx
- src/features/payment/unamortized-project-billing-list/page.tsx ← replacement/features/payment/unamortized-project-billing-list/page.tsx
- src/features/sales-plan/plan-detail-margin-rate-fixed/components/DetailTable.tsx ← replacement/features/sales-plan/plan-detail-margin-rate-fixed/components/DetailTable.tsx
- src/features/sales-plan/plan-detail-net-fixed/components/DetailTable.tsx ← replacement/features/sales-plan/plan-detail-net-fixed/components/DetailTable.tsx
- src/features/sales-plan/shared/plan-detail/PlanDetailScreen.tsx ← replacement/features/sales-plan/shared/plan-detail/PlanDetailScreen.tsx
- src/features/sales-plan/shared/simulation/SimulationDetailCard.tsx ← replacement/features/sales-plan/shared/simulation/SimulationDetailCard.tsx
- src/features/top/components/PlanListGrid.tsx ← replacement/features/top/components/PlanListGrid.tsx
- src/features/top/components/SummaryGrids.tsx ← replacement/features/top/components/SummaryGrids.tsx
- src/mocks/payment/payment-detail-vending/paymentDetail.ts ← replacement/mocks/payment/payment-detail-vending/paymentDetail.ts
- src/styles/commonStyles.ts ← replacement/styles/commonStyles.ts
- src/styles/grid.css ← replacement/styles/grid.css
- src/styles/gridStyles.ts ← replacement/styles/gridStyles.ts

上のうち、次のファイルは新しいファイルです。
- src/features/payment/shared/payment-detail/EvidenceButton.tsx

※ 上に無いファイルは変えないでください。src/app/App.tsx と src/main.tsx は置き換えません（AG Grid ライセンスキーと初期表示の画面〔currentPage の初期値〕は Figma Make 側の今のまま）。
※ import は @/ の別名（@ = src）を使います。vite.config の alias（'@' → ./src）はそのまま残してください。
※ ファイル名の大文字小文字は replacement/ のとおりにしてください。

（replacement/ には main 70dbcf2f 時点の src 一式が入っています。App.tsx のライセンスキーは公開用に伏せ字 AG_GRID_LICENSE_KEY です。）
