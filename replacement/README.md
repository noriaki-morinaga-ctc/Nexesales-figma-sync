# Figma Make 取り込み用（main d1565508 時点の src 一式）

前回の取り込み（main a6ee2370）から src の 117 ファイルが変わりました（追加 12・変更 105）。
ファイルの削除・パッケージの追加はありません。

Figma Make への指示：

GitHub の Nexesales-figma-sync リポジトリ（main ブランチ）の replacement/ の中身で、src の次の117ファイルを追加・置き換えしてください。無いフォルダーは作ってください。「追加」のファイルがすでにあるときは置き換えてください。replacement/ の中のパスは src/ からのパスと同じです。作業途中のエラーは無視してください。

- （置き換え）src/app/routes.test.ts ← replacement/app/routes.test.ts
- （置き換え）src/app/routes.tsx ← replacement/app/routes.tsx
- （置き換え）src/components/grid/GridComponents.tsx ← replacement/components/grid/GridComponents.tsx
- （置き換え）src/components/grid/LegendHeader.tsx ← replacement/components/grid/LegendHeader.tsx
- （置き換え）src/components/grid/RowActions.tsx ← replacement/components/grid/RowActions.tsx
- （置き換え）src/components/grid/gridCommon.ts ← replacement/components/grid/gridCommon.ts
- （置き換え）src/components/grid/gridSetup.ts ← replacement/components/grid/gridSetup.ts
- （置き換え）src/components/grid/index.ts ← replacement/components/grid/index.ts
- （置き換え）src/components/grid/mirroredDetailGrid.ts ← replacement/components/grid/mirroredDetailGrid.ts
- （追加）src/components/grid/useCenterGridToColumns.ts ← replacement/components/grid/useCenterGridToColumns.ts
- （置き換え）src/components/layout/Header.tsx ← replacement/components/layout/Header.tsx
- （置き換え）src/components/shared/common/ExpandArea.tsx ← replacement/components/shared/common/ExpandArea.tsx
- （置き換え）src/components/shared/common/FormulaGuideToggle.tsx ← replacement/components/shared/common/FormulaGuideToggle.tsx
- （置き換え）src/components/shared/common/ScreenLinkButton.tsx ← replacement/components/shared/common/ScreenLinkButton.tsx
- （置き換え）src/components/shared/common/SegmentToggle.tsx ← replacement/components/shared/common/SegmentToggle.tsx
- （置き換え）src/components/ui/bottom-pane.tsx ← replacement/components/ui/bottom-pane.tsx
- （置き換え）src/components/ui/check-circle-toggle.tsx ← replacement/components/ui/check-circle-toggle.tsx
- （置き換え）src/components/ui/collapsible-card.tsx ← replacement/components/ui/collapsible-card.tsx
- （置き換え）src/components/ui/date-time-picker.tsx ← replacement/components/ui/date-time-picker.tsx
- （置き換え）src/components/ui/editable-combobox.tsx ← replacement/components/ui/editable-combobox.tsx
- （置き換え）src/components/ui/month-strip-picker.tsx ← replacement/components/ui/month-strip-picker.tsx
- （置き換え）src/components/ui/multi-combobox.tsx ← replacement/components/ui/multi-combobox.tsx
- （置き換え）src/components/ui/radio-group.tsx ← replacement/components/ui/radio-group.tsx
- （置き換え）src/components/ui/right-pane.tsx ← replacement/components/ui/right-pane.tsx
- （置き換え）src/components/ui/single-combobox.tsx ← replacement/components/ui/single-combobox.tsx
- （置き換え）src/features/actual/sales-actual-detail/page.tsx ← replacement/features/actual/sales-actual-detail/page.tsx
- （置き換え）src/features/master/distribution-retailer-master/components/BranchNumberPane.tsx ← replacement/features/master/distribution-retailer-master/components/BranchNumberPane.tsx
- （置き換え）src/features/master/distribution-retailer-master/components/MonthBar.tsx ← replacement/features/master/distribution-retailer-master/components/MonthBar.tsx
- （置き換え）src/features/master/distribution-retailer-master/utilsListColumns.tsx ← replacement/features/master/distribution-retailer-master/utilsListColumns.tsx
- （置き換え）src/features/master/managed-product-list/components/ActionsCellRenderer.tsx ← replacement/features/master/managed-product-list/components/ActionsCellRenderer.tsx
- （置き換え）src/features/master/metadata-maintenance/page.tsx ← replacement/features/master/metadata-maintenance/page.tsx
- （置き換え）src/features/master/notice-admin/components/NoticeBody.tsx ← replacement/features/master/notice-admin/components/NoticeBody.tsx
- （置き換え）src/features/master/notice-admin/components/NoticeUi.tsx ← replacement/features/master/notice-admin/components/NoticeUi.tsx
- （置き換え）src/features/master/notice-admin/page.tsx ← replacement/features/master/notice-admin/page.tsx
- （置き換え）src/features/master/shared/MasterListCard.tsx ← replacement/features/master/shared/MasterListCard.tsx
- （置き換え）src/features/payment/billing-detail-edi/components/DetailTable.tsx ← replacement/features/payment/billing-detail-edi/components/DetailTable.tsx
- （置き換え）src/features/payment/billing-edi-detail/components/BillingDetailList.tsx ← replacement/features/payment/billing-edi-detail/components/BillingDetailList.tsx
- （置き換え）src/features/payment/billing-edi-list/components/ResultList.tsx ← replacement/features/payment/billing-edi-list/components/ResultList.tsx
- （置き換え）src/features/payment/billing-list/page.tsx ← replacement/features/payment/billing-list/page.tsx
- （置き換え）src/features/payment/location-contract-amortization-list/page.tsx ← replacement/features/payment/location-contract-amortization-list/page.tsx
- （置き換え）src/features/payment/payment-detail-unlinked/components/AggregationPane.tsx ← replacement/features/payment/payment-detail-unlinked/components/AggregationPane.tsx
- （置き換え）src/features/payment/payment-detail-unlinked/components/PaymentDetailPane.tsx ← replacement/features/payment/payment-detail-unlinked/components/PaymentDetailPane.tsx
- （置き換え）src/features/payment/payment-detail-unlinked/page.tsx ← replacement/features/payment/payment-detail-unlinked/page.tsx
- （置き換え）src/features/payment/payment-detail-vending/components/BasicInfoCard.tsx ← replacement/features/payment/payment-detail-vending/components/BasicInfoCard.tsx
- （置き換え）src/features/payment/payment-detail-vending/components/EvidenceUploadPane.tsx ← replacement/features/payment/payment-detail-vending/components/EvidenceUploadPane.tsx
- （置き換え）src/features/payment/payment-detail-vending/components/EvidenceViewerPane.tsx ← replacement/features/payment/payment-detail-vending/components/EvidenceViewerPane.tsx
- （置き換え）src/features/payment/payment-detail-vending/page.tsx ← replacement/features/payment/payment-detail-vending/page.tsx
- （置き換え）src/features/payment/payment-detail-vending/utilsRows.ts ← replacement/features/payment/payment-detail-vending/utilsRows.ts
- （置き換え）src/features/payment/payment-detail-with-invoice/components/AggregationPane.tsx ← replacement/features/payment/payment-detail-with-invoice/components/AggregationPane.tsx
- （置き換え）src/features/payment/payment-detail-with-invoice/components/DetailTable.tsx ← replacement/features/payment/payment-detail-with-invoice/components/DetailTable.tsx
- （置き換え）src/features/payment/payment-detail-with-invoice/components/PaymentDetailPane.tsx ← replacement/features/payment/payment-detail-with-invoice/components/PaymentDetailPane.tsx
- （置き換え）src/features/payment/payment-detail-with-invoice/page.tsx ← replacement/features/payment/payment-detail-with-invoice/page.tsx
- （置き換え）src/features/payment/payment-detail-without-invoice/components/AggregationPane.tsx ← replacement/features/payment/payment-detail-without-invoice/components/AggregationPane.tsx
- （置き換え）src/features/payment/payment-detail-without-invoice/components/DetailTable.tsx ← replacement/features/payment/payment-detail-without-invoice/components/DetailTable.tsx
- （置き換え）src/features/payment/payment-detail-without-invoice/components/PaymentDetailPane.tsx ← replacement/features/payment/payment-detail-without-invoice/components/PaymentDetailPane.tsx
- （置き換え）src/features/payment/payment-detail-without-invoice/page.tsx ← replacement/features/payment/payment-detail-without-invoice/page.tsx
- （置き換え）src/features/payment/payment-list/page.tsx ← replacement/features/payment/payment-list/page.tsx
- （置き換え）src/features/payment/shared/payment-detail/AddDetailFields.tsx ← replacement/features/payment/shared/payment-detail/AddDetailFields.tsx
- （置き換え）src/features/payment/shared/payment-detail/AdditionalPaymentBasicInfoPane.tsx ← replacement/features/payment/shared/payment-detail/AdditionalPaymentBasicInfoPane.tsx
- （置き換え）src/features/payment/shared/payment-detail/CollapsibleBreakdownTable.tsx ← replacement/features/payment/shared/payment-detail/CollapsibleBreakdownTable.tsx
- （置き換え）src/features/payment/shared/payment-detail/NonProductExpenseCellRenderers.tsx ← replacement/features/payment/shared/payment-detail/NonProductExpenseCellRenderers.tsx
- （置き換え）src/features/payment/shared/payment-detail/PaymentAmountBreakdownTable.tsx ← replacement/features/payment/shared/payment-detail/PaymentAmountBreakdownTable.tsx
- （置き換え）src/features/payment/shared/payment-detail/PaymentInfoFields.tsx ← replacement/features/payment/shared/payment-detail/PaymentInfoFields.tsx
- （置き換え）src/features/payment/shared/payment-detail/PaymentNonProductExpensePane.tsx ← replacement/features/payment/shared/payment-detail/PaymentNonProductExpensePane.tsx
- （置き換え）src/features/payment/shared/payment-detail/PaymentPlanSelectionPane.tsx ← replacement/features/payment/shared/payment-detail/PaymentPlanSelectionPane.tsx
- （置き換え）src/features/payment/shared/payment-detail/PaymentRoundBar.tsx ← replacement/features/payment/shared/payment-detail/PaymentRoundBar.tsx
- （置き換え）src/features/payment/shared/payment-detail/nonProductExpenseConstants.ts ← replacement/features/payment/shared/payment-detail/nonProductExpenseConstants.ts
- （追加）src/features/payment/shared/payment-detail/useNoPaymentRounds.ts ← replacement/features/payment/shared/payment-detail/useNoPaymentRounds.ts
- （置き換え）src/features/payment/shared/quote/QuoteSelectionPane.tsx ← replacement/features/payment/shared/quote/QuoteSelectionPane.tsx
- （置き換え）src/features/payment/transfer-detail/components/ReferenceTable.tsx ← replacement/features/payment/transfer-detail/components/ReferenceTable.tsx
- （置き換え）src/features/payment/unamortized-project-billing-list/page.tsx ← replacement/features/payment/unamortized-project-billing-list/page.tsx
- （置き換え）src/features/sales-plan/managed-product-plan-list/page.tsx ← replacement/features/sales-plan/managed-product-plan-list/page.tsx
- （置き換え）src/features/sales-plan/plan-detail-margin-rate-fixed/components/DetailTable.tsx ← replacement/features/sales-plan/plan-detail-margin-rate-fixed/components/DetailTable.tsx
- （置き換え）src/features/sales-plan/plan-detail-net-fixed/components/DetailTable.tsx ← replacement/features/sales-plan/plan-detail-net-fixed/components/DetailTable.tsx
- （置き換え）src/features/sales-plan/plan-detail-net-fixed/utilsDetailColumns.tsx ← replacement/features/sales-plan/plan-detail-net-fixed/utilsDetailColumns.tsx
- （置き換え）src/features/sales-plan/plan-detail-vending/components/AggregationPane.tsx ← replacement/features/sales-plan/plan-detail-vending/components/AggregationPane.tsx
- （置き換え）src/features/sales-plan/plan-detail-vending/page.tsx ← replacement/features/sales-plan/plan-detail-vending/page.tsx
- （置き換え）src/features/sales-plan/plan-list/storeDetailGrid.ts ← replacement/features/sales-plan/plan-list/storeDetailGrid.ts
- （置き換え）src/features/sales-plan/plan-list/utilsColumns.tsx ← replacement/features/sales-plan/plan-list/utilsColumns.tsx
- （置き換え）src/features/sales-plan/promotion-cost-plan-unlinked/components/NonProductExpensePane.tsx ← replacement/features/sales-plan/promotion-cost-plan-unlinked/components/NonProductExpensePane.tsx
- （置き換え）src/features/sales-plan/promotion-cost-plan-unlinked/page.tsx ← replacement/features/sales-plan/promotion-cost-plan-unlinked/page.tsx
- （置き換え）src/features/sales-plan/sales-plan-simulation-margin-rate-fixed/utilsDetailColumns.tsx ← replacement/features/sales-plan/sales-plan-simulation-margin-rate-fixed/utilsDetailColumns.tsx
- （置き換え）src/features/sales-plan/sales-plan-simulation-net-fixed/utilsDetailColumns.tsx ← replacement/features/sales-plan/sales-plan-simulation-net-fixed/utilsDetailColumns.tsx
- （置き換え）src/features/sales-plan/shared/common/AggregationItemTreeTable.tsx ← replacement/features/sales-plan/shared/common/AggregationItemTreeTable.tsx
- （置き換え）src/features/sales-plan/shared/common/StoreTierFields.tsx ← replacement/features/sales-plan/shared/common/StoreTierFields.tsx
- （置き換え）src/features/sales-plan/shared/plan-detail/AnnualTotalTab.tsx ← replacement/features/sales-plan/shared/plan-detail/AnnualTotalTab.tsx
- （置き換え）src/features/sales-plan/shared/plan-detail/CostAxisToggle.tsx ← replacement/features/sales-plan/shared/plan-detail/CostAxisToggle.tsx
- （置き換え）src/features/sales-plan/shared/plan-detail/PlanAggregationConditionBar.tsx ← replacement/features/sales-plan/shared/plan-detail/PlanAggregationConditionBar.tsx
- （置き換え）src/features/sales-plan/shared/plan-detail/PlanCopyPane.tsx ← replacement/features/sales-plan/shared/plan-detail/PlanCopyPane.tsx
- （置き換え）src/features/sales-plan/shared/plan-detail/PlanDetailScreen.tsx ← replacement/features/sales-plan/shared/plan-detail/PlanDetailScreen.tsx
- （置き換え）src/features/sales-plan/shared/plan-detail/PlanNonProductExpensePane.tsx ← replacement/features/sales-plan/shared/plan-detail/PlanNonProductExpensePane.tsx
- （置き換え）src/features/sales-plan/shared/plan-detail/PromotionCostTotalTab.tsx ← replacement/features/sales-plan/shared/plan-detail/PromotionCostTotalTab.tsx
- （置き換え）src/features/sales-plan/shared/simulation/SimulationAggregationPane.tsx ← replacement/features/sales-plan/shared/simulation/SimulationAggregationPane.tsx
- （置き換え）src/features/sales-plan/shared/simulation/SimulationCampaignSummaryTable.tsx ← replacement/features/sales-plan/shared/simulation/SimulationCampaignSummaryTable.tsx
- （置き換え）src/features/sales-plan/shared/simulation/SimulationDetailCard.tsx ← replacement/features/sales-plan/shared/simulation/SimulationDetailCard.tsx
- （追加）src/features/sample/error-sample/components/ErrorDisplays.tsx ← replacement/features/sample/error-sample/components/ErrorDisplays.tsx
- （追加）src/features/sample/error-sample/components/ErrorSampleGrid.tsx ← replacement/features/sample/error-sample/components/ErrorSampleGrid.tsx
- （追加）src/features/sample/error-sample/components/ErrorSamplePane.tsx ← replacement/features/sample/error-sample/components/ErrorSamplePane.tsx
- （追加）src/features/sample/error-sample/page.tsx ← replacement/features/sample/error-sample/page.tsx
- （追加）src/features/sample/error-sample/utils.test.ts ← replacement/features/sample/error-sample/utils.test.ts
- （追加）src/features/sample/error-sample/utils.ts ← replacement/features/sample/error-sample/utils.ts
- （置き換え）src/features/top/components/PlanListGrid.tsx ← replacement/features/top/components/PlanListGrid.tsx
- （置き換え）src/features/top/components/SummaryGrids.tsx ← replacement/features/top/components/SummaryGrids.tsx
- （置き換え）src/features/top/components/TodoPanel.tsx ← replacement/features/top/components/TodoPanel.tsx
- （置き換え）src/features/top/constants.ts ← replacement/features/top/constants.ts
- （置き換え）src/features/top/useScrollOpenedCardIntoView.ts ← replacement/features/top/useScrollOpenedCardIntoView.ts
- （追加）src/mocks/actual/sales-actual-detail.ts ← replacement/mocks/actual/sales-actual-detail.ts
- （追加）src/mocks/sample/error-sample.ts ← replacement/mocks/sample/error-sample.ts
- （置き換え）src/styles/commonStyles.ts ← replacement/styles/commonStyles.ts
- （置き換え）src/styles/globals.css ← replacement/styles/globals.css
- （置き換え）src/styles/grid.css ← replacement/styles/grid.css
- （置き換え）src/styles/gridStyles.ts ← replacement/styles/gridStyles.ts
- （置き換え）src/utils/common/yearMonth.ts ← replacement/utils/common/yearMonth.ts
- （置き換え）src/utils/payment/payment-detail/additionalEntrySplit.test.ts ← replacement/utils/payment/payment-detail/additionalEntrySplit.test.ts
- （置き換え）src/utils/payment/payment-detail/additionalEntrySplit.ts ← replacement/utils/payment/payment-detail/additionalEntrySplit.ts
- （追加）src/utils/payment/payment-detail/expenseOnlyRound.test.ts ← replacement/utils/payment/payment-detail/expenseOnlyRound.test.ts
- （追加）src/utils/payment/payment-detail/expenseOnlyRound.ts ← replacement/utils/payment/payment-detail/expenseOnlyRound.ts

※ 上に無いファイルは変えないでください。src/app/App.tsx と src/main.tsx は置き換えません。

（replacement/ には main d1565508 時点の src 一式が入っています。App.tsx のライセンスキーは公開用に伏せ字 AG_GRID_LICENSE_KEY です。）
