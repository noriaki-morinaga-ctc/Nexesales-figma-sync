# Figma Make 取り込み用（main 895601d2 時点の src 一式）

前回の取り込み（main e050d452）から 161 ファイルが変わりました（追加 35・削除 2・変更 124）。
削除したファイルがあるため、フォルダーごと完全置換してください。また、パッケージが 3 つ増えています。

Figma Make への指示：

1. 次のパッケージを追加してください（バージョンはこのとおり）。
   - @radix-ui/react-accordion 1.2.3
   - @radix-ui/react-toggle 1.1.2
   - @radix-ui/react-toggle-group 1.1.2

2. GitHub の Nexesales-figma-sync リポジトリ（main ブランチ）にある次のフォルダー・ファイルで、src の同じ名前のものを置き換えてください。
   対象フォルダーは完全置換（中にあるファイルをすべて消してから入れ直す）し、作業途中のエラーは無視してください。

| replacement/ | 置き換え先 |
|---|---|
| app/ | src/app/ |
| features/ | src/features/ |
| components/ | src/components/ |
| constants/ | src/constants/ |
| types/ | src/types/ |
| utils/ | src/utils/ |
| mocks/ | src/mocks/ |
| styles/ | src/styles/ |
| main.tsx | src/main.tsx |

※ 上の表にない src の中のもの（src/assets など Figma Make 側のファイル）は、消さずにそのまま残してください。
※ src/app/App.tsx の AG Grid ライセンスキーは公開用に伏せています（AG_GRID_LICENSE_KEY）。
   取り込み後、置き換える前の App.tsx にあった本物のキーに戻してください。
※ 初期表示の画面（App.tsx の currentPage の初期値）は、GitHub 側の値で上書きせず、Figma Make 側の今の設定のままにしてください。
※ src/styles/grid.css のプルダウンの ▼ は枠線（clip-path）で描く形です。文字の ▼ に戻さないでください。
※ src/components/grid/gridSetup.ts の setupAgGrid() の中で applyGridColorVariables() を呼んでいます。この呼び出しを消さないでください。
※ import は @/ の別名（@ = src）を使います。vite.config の alias（'@' → ./src）はそのまま残してください。
