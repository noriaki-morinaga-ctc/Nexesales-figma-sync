# Figma Make 取り込み用（main 3ea58c2d 時点の src 一式）

前回の取り込み（main 70dbcf2f）から src の 108 ファイルが変わりました（追加 14・変更 94）。
ファイルの削除・パッケージの追加・src/app の変更はありません。

Figma Make への指示：

GitHub の Nexesales-figma-sync リポジトリ（main ブランチ）の replacement/ の中身で、src の次の108ファイルを置き換えてください（無いファイルは新しく作ってください）。replacement/ の中のパスは src/ からのパスと同じです（例：replacement/components/ui/collapsible-card.tsx → src/components/ui/collapsible-card.tsx）。作業途中のエラーは無視してください。

- src/components/grid/index.ts ← replacement/components/grid/index.ts
- src/components/grid/pinnedColSpanThrough.ts ← replacement/components/grid/pinnedColSpanThrough.ts
- src/components/grid/useFilteredRowNos.ts ← replacement/components/grid/useFilteredRowNos.ts
- src/components/shared/common/CommentDraftField.tsx ← replacement/components/shared/common/CommentDraftField.tsx
- src/components/shared/common/CommentHistoryCard.tsx ← replacement/components/shared/common/CommentHistoryCard.tsx
- src/components/shared/common/CommentHistoryPane.tsx ← replacement/components/shared/common/CommentHistoryPane.tsx
- src/components/shared/common/SplitIcon.tsx ← replacement/components/shared/common/SplitIcon.tsx
- src/components/shared/common/useCommentLog.ts ← replacement/components/shared/common/useCommentLog.ts
- src/components/ui/check-circle-toggle.tsx ← replacement/components/ui/check-circle-toggle.tsx
- src/components/ui/collapsible-card.tsx ← replacement/components/ui/collapsible-card.tsx
- src/components/ui/search-card-title.tsx ← replacement/components/ui/search-card-title.tsx
- src/components/ui/search-clear-button.tsx ← replacement/components/ui/search-clear-button.tsx
- src/features/actual/sales-actual-detail/page.tsx ← replacement/features/actual/sales-actual-detail/page.tsx
- src/features/master/distribution-retailer-master/components/SearchCard.tsx ← replacement/features/master/distribution-retailer-master/components/SearchCard.tsx
- src/features/master/managed-product-list/page.tsx ← replacement/features/master/managed-product-list/page.tsx
- src/features/master/metadata-maintenance/page.tsx ← replacement/features/master/metadata-maintenance/page.tsx
- src/features/master/notice-admin/components/NoticePreview.tsx ← replacement/features/master/notice-admin/components/NoticePreview.tsx
- src/features/master/notice-admin/page.tsx ← replacement/features/master/notice-admin/page.tsx
- src/features/master/shared/MasterSearchCard.tsx ← replacement/features/master/shared/MasterSearchCard.tsx
- src/features/payment/billing-edi-detail/components/DetailViewControls.tsx ← replacement/features/payment/billing-edi-detail/components/DetailViewControls.tsx
- src/features/payment/billing-edi-list/components/SearchPane.tsx ← replacement/features/payment/billing-edi-list/components/SearchPane.tsx
- src/features/payment/billing-list/page.tsx ← replacement/features/payment/billing-list/page.tsx
- src/features/payment/location-contract-amortization-list/page.tsx ← replacement/features/payment/location-contract-amortization-list/page.tsx
- src/features/payment/payment-detail-unlinked/components/AggregationPane.tsx ← replacement/features/payment/payment-detail-unlinked/components/AggregationPane.tsx
- src/features/payment/payment-detail-unlinked/components/SearchPane.tsx ← replacement/features/payment/payment-detail-unlinked/components/SearchPane.tsx
- src/features/payment/payment-detail-unlinked/constants.ts ← replacement/features/payment/payment-detail-unlinked/constants.ts
- src/features/payment/payment-detail-unlinked/page.tsx ← replacement/features/payment/payment-detail-unlinked/page.tsx
- src/features/payment/payment-detail-vending/components/EvidenceUploadPane.tsx ← replacement/features/payment/payment-detail-vending/components/EvidenceUploadPane.tsx
- src/features/payment/payment-detail-vending/components/PaymentDetailFooter.tsx ← replacement/features/payment/payment-detail-vending/components/PaymentDetailFooter.tsx
- src/features/payment/payment-detail-vending/components/QuoteSourcePane.tsx ← replacement/features/payment/payment-detail-vending/components/QuoteSourcePane.tsx
- src/features/payment/payment-detail-vending/components/RowMenuCellRenderer.tsx ← replacement/features/payment/payment-detail-vending/components/RowMenuCellRenderer.tsx
- src/features/payment/payment-detail-vending/constants.ts ← replacement/features/payment/payment-detail-vending/constants.ts
- src/features/payment/payment-detail-vending/page.tsx ← replacement/features/payment/payment-detail-vending/page.tsx
- src/features/payment/payment-detail-vending/paymentDetailVending.types.ts ← replacement/features/payment/payment-detail-vending/paymentDetailVending.types.ts
- src/features/payment/payment-detail-vending/utilsSummary.tsx ← replacement/features/payment/payment-detail-vending/utilsSummary.tsx
- src/features/payment/payment-detail-with-invoice/components/AggregationPane.tsx ← replacement/features/payment/payment-detail-with-invoice/components/AggregationPane.tsx
- src/features/payment/payment-detail-with-invoice/components/DetailTable.tsx ← replacement/features/payment/payment-detail-with-invoice/components/DetailTable.tsx
- src/features/payment/payment-detail-with-invoice/constants.ts ← replacement/features/payment/payment-detail-with-invoice/constants.ts
- src/features/payment/payment-detail-with-invoice/page.tsx ← replacement/features/payment/payment-detail-with-invoice/page.tsx
- src/features/payment/payment-detail-without-invoice/components/AggregationPane.tsx ← replacement/features/payment/payment-detail-without-invoice/components/AggregationPane.tsx
- src/features/payment/payment-detail-without-invoice/constants.ts ← replacement/features/payment/payment-detail-without-invoice/constants.ts
- src/features/payment/payment-detail-without-invoice/page.tsx ← replacement/features/payment/payment-detail-without-invoice/page.tsx
- src/features/payment/payment-list/page.tsx ← replacement/features/payment/payment-list/page.tsx
- src/features/payment/shared/payment-detail/AllocationPane.tsx ← replacement/features/payment/shared/payment-detail/AllocationPane.tsx
- src/features/payment/shared/payment-detail/EvidenceButton.tsx ← replacement/features/payment/shared/payment-detail/EvidenceButton.tsx
- src/features/payment/shared/payment-detail/NoPaymentButton.tsx ← replacement/features/payment/shared/payment-detail/NoPaymentButton.tsx
- src/features/payment/shared/payment-detail/NonProductExpenseCellRenderers.tsx ← replacement/features/payment/shared/payment-detail/NonProductExpenseCellRenderers.tsx
- src/features/payment/shared/payment-detail/PaymentRoundBar.tsx ← replacement/features/payment/shared/payment-detail/PaymentRoundBar.tsx
- src/features/payment/shared/payment-detail/PaymentStatusIcons.tsx ← replacement/features/payment/shared/payment-detail/PaymentStatusIcons.tsx
- src/features/payment/shared/payment-detail/UnarrivedBadge.tsx ← replacement/features/payment/shared/payment-detail/UnarrivedBadge.tsx
- src/features/payment/shared/payment-detail/scrollToPaymentInfo.ts ← replacement/features/payment/shared/payment-detail/scrollToPaymentInfo.ts
- src/features/payment/shared/payment-detail/usePaymentCommentLog.ts ← replacement/features/payment/shared/payment-detail/usePaymentCommentLog.ts
- src/features/payment/shared/quote/QuoteSelectionPane.tsx ← replacement/features/payment/shared/quote/QuoteSelectionPane.tsx
- src/features/payment/transfer-detail/components/ReferenceTable.tsx ← replacement/features/payment/transfer-detail/components/ReferenceTable.tsx
- src/features/payment/transfer-detail/page.tsx ← replacement/features/payment/transfer-detail/page.tsx
- src/features/payment/unamortized-project-billing-list/components/BillingListFooter.tsx ← replacement/features/payment/unamortized-project-billing-list/components/BillingListFooter.tsx
- src/features/payment/unamortized-project-billing-list/page.tsx ← replacement/features/payment/unamortized-project-billing-list/page.tsx
- src/features/sales-plan/managed-product-plan-detail/page.tsx ← replacement/features/sales-plan/managed-product-plan-detail/page.tsx
- src/features/sales-plan/managed-product-plan-list/page.tsx ← replacement/features/sales-plan/managed-product-plan-list/page.tsx
- src/features/sales-plan/plan-detail-margin-rate-fixed/components/DetailTable.tsx ← replacement/features/sales-plan/plan-detail-margin-rate-fixed/components/DetailTable.tsx
- src/features/sales-plan/plan-detail-margin-rate-fixed/utilsDetailColumns.tsx ← replacement/features/sales-plan/plan-detail-margin-rate-fixed/utilsDetailColumns.tsx
- src/features/sales-plan/plan-detail-net-fixed/components/DetailTable.tsx ← replacement/features/sales-plan/plan-detail-net-fixed/components/DetailTable.tsx
- src/features/sales-plan/plan-detail-net-fixed/utilsDetailColumns.tsx ← replacement/features/sales-plan/plan-detail-net-fixed/utilsDetailColumns.tsx
- src/features/sales-plan/plan-detail-vending/components/AggregationPane.tsx ← replacement/features/sales-plan/plan-detail-vending/components/AggregationPane.tsx
- src/features/sales-plan/plan-detail-vending/components/BasicInfoCard.tsx ← replacement/features/sales-plan/plan-detail-vending/components/BasicInfoCard.tsx
- src/features/sales-plan/plan-detail-vending/components/PlanDetailFooter.tsx ← replacement/features/sales-plan/plan-detail-vending/components/PlanDetailFooter.tsx
- src/features/sales-plan/plan-detail-vending/page.tsx ← replacement/features/sales-plan/plan-detail-vending/page.tsx
- src/features/sales-plan/plan-detail-vending/utilsExpensePlanColumns.tsx ← replacement/features/sales-plan/plan-detail-vending/utilsExpensePlanColumns.tsx
- src/features/sales-plan/plan-list/page.tsx ← replacement/features/sales-plan/plan-list/page.tsx
- src/features/sales-plan/promotion-cost-plan-unlinked/components/NonProductExpensePane.tsx ← replacement/features/sales-plan/promotion-cost-plan-unlinked/components/NonProductExpensePane.tsx
- src/features/sales-plan/promotion-cost-plan-unlinked/components/SearchPane.tsx ← replacement/features/sales-plan/promotion-cost-plan-unlinked/components/SearchPane.tsx
- src/features/sales-plan/promotion-cost-plan-unlinked/page.tsx ← replacement/features/sales-plan/promotion-cost-plan-unlinked/page.tsx
- src/features/sales-plan/sales-plan-simulation-margin-rate-fixed/components/DetailTable.tsx ← replacement/features/sales-plan/sales-plan-simulation-margin-rate-fixed/components/DetailTable.tsx
- src/features/sales-plan/sales-plan-simulation-margin-rate-fixed/page.tsx ← replacement/features/sales-plan/sales-plan-simulation-margin-rate-fixed/page.tsx
- src/features/sales-plan/sales-plan-simulation-margin-rate-fixed/utilsDetailColumns.tsx ← replacement/features/sales-plan/sales-plan-simulation-margin-rate-fixed/utilsDetailColumns.tsx
- src/features/sales-plan/sales-plan-simulation-net-fixed/components/DetailTable.tsx ← replacement/features/sales-plan/sales-plan-simulation-net-fixed/components/DetailTable.tsx
- src/features/sales-plan/sales-plan-simulation-net-fixed/page.tsx ← replacement/features/sales-plan/sales-plan-simulation-net-fixed/page.tsx
- src/features/sales-plan/sales-plan-simulation-net-fixed/utilsDetailColumns.tsx ← replacement/features/sales-plan/sales-plan-simulation-net-fixed/utilsDetailColumns.tsx
- src/features/sales-plan/shared/plan-detail/PlanAggregationConditionBar.tsx ← replacement/features/sales-plan/shared/plan-detail/PlanAggregationConditionBar.tsx
- src/features/sales-plan/shared/plan-detail/PlanAggregationPane.tsx ← replacement/features/sales-plan/shared/plan-detail/PlanAggregationPane.tsx
- src/features/sales-plan/shared/plan-detail/PlanDetailScreen.tsx ← replacement/features/sales-plan/shared/plan-detail/PlanDetailScreen.tsx
- src/features/sales-plan/shared/plan-detail/PlanNonProductExpensePane.tsx ← replacement/features/sales-plan/shared/plan-detail/PlanNonProductExpensePane.tsx
- src/features/sales-plan/shared/plan-detail/PlanSearchPane.tsx ← replacement/features/sales-plan/shared/plan-detail/PlanSearchPane.tsx
- src/features/sales-plan/shared/plan-detail/usePlanAggPeriod.ts ← replacement/features/sales-plan/shared/plan-detail/usePlanAggPeriod.ts
- src/features/sales-plan/shared/plan-detail/usePlanCommentLog.ts ← replacement/features/sales-plan/shared/plan-detail/usePlanCommentLog.ts
- src/features/sales-plan/shared/simulation/SimulationAggregationPane.tsx ← replacement/features/sales-plan/shared/simulation/SimulationAggregationPane.tsx
- src/features/sales-plan/shared/simulation/SimulationBasicInfoPane.tsx ← replacement/features/sales-plan/shared/simulation/SimulationBasicInfoPane.tsx
- src/features/sales-plan/shared/simulation/SimulationDetailCard.tsx ← replacement/features/sales-plan/shared/simulation/SimulationDetailCard.tsx
- src/features/top/components/NoticePanel.tsx ← replacement/features/top/components/NoticePanel.tsx
- src/features/top/components/PlanListGrid.tsx ← replacement/features/top/components/PlanListGrid.tsx
- src/features/top/components/SummaryGrids.tsx ← replacement/features/top/components/SummaryGrids.tsx
- src/features/top/components/TodoPanel.tsx ← replacement/features/top/components/TodoPanel.tsx
- src/features/top/constants.ts ← replacement/features/top/constants.ts
- src/features/top/top.types.ts ← replacement/features/top/top.types.ts
- src/features/top/useScrollOpenedCardIntoView.ts ← replacement/features/top/useScrollOpenedCardIntoView.ts
- src/mocks/payment/payment-detail-vending/paymentDetail.ts ← replacement/mocks/payment/payment-detail-vending/paymentDetail.ts
- src/mocks/top.ts ← replacement/mocks/top.ts
- src/styles/commonStyles.ts ← replacement/styles/commonStyles.ts
- src/styles/globals.css ← replacement/styles/globals.css
- src/styles/grid.css ← replacement/styles/grid.css
- src/types/paymentDetail.ts ← replacement/types/paymentDetail.ts
- src/utils/payment/payment-detail/nonProductExpenseRows.ts ← replacement/utils/payment/payment-detail/nonProductExpenseRows.ts
- src/utils/payment/payment-detail/paymentFooterActions.test.ts ← replacement/utils/payment/payment-detail/paymentFooterActions.test.ts
- src/utils/payment/payment-detail/paymentFooterActions.ts ← replacement/utils/payment/payment-detail/paymentFooterActions.ts
- src/utils/sales-plan/common/aggregationCalc.test.ts ← replacement/utils/sales-plan/common/aggregationCalc.test.ts
- src/utils/sales-plan/common/aggregationCalc.ts ← replacement/utils/sales-plan/common/aggregationCalc.ts
- src/utils/sales-plan/common/planStatusAfterAction.test.ts ← replacement/utils/sales-plan/common/planStatusAfterAction.test.ts
- src/utils/sales-plan/common/planStatusAfterAction.ts ← replacement/utils/sales-plan/common/planStatusAfterAction.ts

上のうち、次のファイルは新しいファイルです。
- src/components/grid/pinnedColSpanThrough.ts
- src/components/grid/useFilteredRowNos.ts
- src/components/shared/common/SplitIcon.tsx
- src/components/shared/common/useCommentLog.ts
- src/components/ui/check-circle-toggle.tsx
- src/components/ui/search-card-title.tsx
- src/features/payment/shared/payment-detail/NoPaymentButton.tsx
- src/features/payment/shared/payment-detail/UnarrivedBadge.tsx
- src/features/payment/shared/payment-detail/usePaymentCommentLog.ts
- src/features/payment/unamortized-project-billing-list/components/BillingListFooter.tsx
- src/features/sales-plan/shared/plan-detail/usePlanAggPeriod.ts
- src/features/sales-plan/shared/plan-detail/usePlanCommentLog.ts
- src/utils/sales-plan/common/planStatusAfterAction.test.ts
- src/utils/sales-plan/common/planStatusAfterAction.ts

※ 上に無いファイルは変えないでください。src/app/App.tsx と src/main.tsx は置き換えません（AG Grid ライセンスキーと初期表示の画面〔currentPage の初期値〕は Figma Make 側の今のまま）。
※ import は @/ の別名（@ = src）を使います。vite.config の alias（'@' → ./src）はそのまま残してください。
※ ファイル名の大文字小文字は replacement/ のとおりにしてください。

（replacement/ には main 3ea58c2d 時点の src 一式が入っています。App.tsx のライセンスキーは公開用に伏せ字 AG_GRID_LICENSE_KEY です。）
