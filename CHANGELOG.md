# Changelog

## 1.0.1

- 新規タブをBrowserCoreに置き換える: manifest に `"chrome_url_overrides": { "newtab": "newtab.html" }` を追加。設定ページの説明を更新。

## 1.0.0

- BrowserCore 初版（Manifest V3 + React + TypeScript + Vite + Tailwind CSS）。
- 中核実装: ひな型、端末内保存、ポップアップ、サイドパネル、ダッシュボード、設定、新規タブ、サービスワーカー、コンテンツスクリプト、右クリックメニュー、サイト別メモ、選択テキスト保存、クリーンURL、Markdownリンクコピー、テーマ/アクセント、データ削除、設定エクスポート。
- 未実装機能は README に明記。
