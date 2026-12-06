# BrowserCore

Chrome および Microsoft Edge に対応した、**Manifest V3** の多機能型ブラウザ拡張機能です。
**AI機能なし・外部APIなし・クラウド/Firebaseなし・アカウント不要・端末内保存・テレメトリーなし・日本語標準**。

## 技術構成

- Manifest V3
- React 18
- TypeScript（strict）
- Vite
- Tailwind CSS
- Chrome Extensions API / Chrome Storage API（`chrome.storage.local` / `chrome.storage.sync`）
- Service Worker（MV3）
- Content Script

> 注: サービスワーカー（`public/background.js`）とコンテンツスクリプト（`public/content.js`）は、
> ビルド不要で確実に動かすため軽量な JavaScript で実装しています。アプリ本体（ポップアップ・サイドパネル・ダッシュボード・設定・新規タブ）は React + TypeScript です。

## 実装済み（中核）

- **ひな型（Manifest V3）**: `manifest.json`、CSP、Service Worker、Content Script。
- **端末内保存**: メモ・ToDo・設定を `chrome.storage.local` / `chrome.storage.sync` に保存。外部送信なし。
- **ポップアップ**: 現在のタブ情報・タブ数・クイックアクション・サイト別メモ・ToDo連携・サイドパネル/ダッシュボード/設定リンク。
- **サイドパネル**: クイックメモ・ToDoリスト・開発者ツールへの導線（`chrome.sidePanel`）。
- **ダッシュボード**: 概要（タブ数・メモ数・ToDo数）・セクション・最近のメモ。
- **右クリックメニュー拡張**: `contextMenus` で「選択範囲をメモとして保存」。
- **サイト別メモ / 選択テキストの保存**: ページURLに紐づけて保存。
- **URL追跡パラメーター削除（クリーンURL）**: `utm_*`, `fbclid`, `gclid`, `ref`, `spm` 等を除去してコピー。
- **ページタイトル・URLのコピー** / **Markdown形式でのリンクコピー**。
- **Content Script**: ページメタデータ（title/url/canonical/description/OGP/lang）取得メッセージに応答。外部送信なし。
- **設定ページ**: ライト/ダーク/システムテーマ、アクセントカラー、日本語、データ削除、設定JSONコピー。
- **独自の新しいタブは作らない**: `chrome_url_overrides` を使用しない。Chrome/Edgeの新規タブをそのまま利用。
- **データ管理**: 全データ削除。アクセス解析・テレメトリー非搭載。

## 未実装・代替（段階的に追加）

BrowserCore の全機能を一度に完了済みとしません。以下は **未実装** です（今後の改善点）。

- ブラウザ管理の全機能: タブ検索・タブグループ管理・一括操作・重複タブ検出・未使用タブ休止・タブ保存/復元・セッション管理・自動更新・閲覧時間計測/ランキング・日別週別月別統計・ダウンロード履歴・ブックマーク管理・重複ブックマーク検出。
- Webページ操作の残り: ダークモード注入・スクリーンショット（全体/範囲）・QRコード生成・リーダーモード・画像一括保存・リンク抽出・フォント/文字サイズ/配色変更・OGP確認などのUI化。
- 開発者ツールの残り: カラーピッカー・パレット生成・JSONフォーマッター/バリデーター・APIテスター（GET/POST/PUT/PATCH/DELETE、ヘッダー/ボディ/レスポンス/応答時間）・Cookie管理・LocalStorage/SessionStorage管理・Base64・URLエンコード/デコード・HTMLエンティティ・正規表現テスター・UUID・SHA-256等・Unix時間変換・Web技術分析・レスポンシブ確認・メタデータ確認UI。
- セキュリティ機能の残り: HTTPS確認・パスワード生成・サイト権限確認・サイト単位削除・ブロック統計・権限一覧表示。学校モードのドメインブロック・カスタムブロックリスト・ホワイトリストは実装済み。広告/トラッカー向けの大規模ブラックリスト（`public/rules/blacklist.json`）も同梱。
  - Manifest V3 で取得できない情報を表示したり、安全性を保証する表示は行いません。
- 生産性機能の残り: ポモドーロ・ストップウォッチ・カウントダウン・集中モード・サイト利用時間制限・電卓・単位変換・定型文管理・キーボードショートカット管理・お気に入り・学習時間・活動統計。
- 画面構成の残り: 新規タブの検索バー・ウィジェット配置変更。
- 新規タブの置き換えは行わない。`chrome_url_overrides` 未使用。Chrome/Edgeの新規タブをそのまま利用。
- i18n: `_locales`（ja/en）の骨組みのみ。全UI文言の `__MSG__` 化は未対応。既定は日本語。
- IndexedDB: 現状 `chrome.storage` のみ。大量データ向けに IndexedDB への移行は未実装。
- 機能単位の有効化/無効化・初回セットアップ・設定JSONインポート/復元・データ使用量・データ保存期間・通知設定・権限管理・バージョン移行・CHANGELOG UI は未実装（設定保存と全削除・設定コピーのみ）。
- Lucide Icons は未導入（依存を増やさず標準UIで実装）。
- Chrome Web Store / Microsoft Edge Add-ons 公開パッケージングは未実施。
- 実ブラウザでの動作確認は未実施（ビルド/型チェックのみ）。

## ビルド・テスト手順

```bash
# 依存関係のインストール
npm install

# 型チェック
npm run typecheck

# 本番ビルド（出力: dist/）
npm run build
```

## Chrome へのインストール

1. `npm run build` で `dist/` を生成します。
2. Chrome で `chrome://extensions` を開きます。
3. **デベロッパーモード** をオンにします。
4. **パッケージ化されていない拡張機能を読み込む** で **`dist` フォルダ** を選択します。
5. ツールバーに固定して利用します。設定は `chrome://extensions` → BrowserCore → オプション。

## Microsoft Edge へのインストール

1. `npm run build` で `dist/` を生成します。
2. Edge で `edge://extensions` を開きます。
3. **開発者モード** をオンにします。
4. **展開して読み込む** で **`dist` フォルダ** を選択します。

## ディレクトリ構成

```
manifest (public/manifest.json)
public/                 静的アセット（manifest / background.js / content.js / _locales）
  background.js         MV3 サービスワーカー（右クリックメニュー）
  content.js            コンテンツスクリプト（メタデータ取得）
  _locales/{ja,en}      i18n 骨組み
popup.html              ポップアップ入口
sidepanel.html          サイドパネル入口
dashboard.html          ダッシュボード入口
options.html            設定ページ入口
newtab.html             新規タブ入口
src/
  main-popup.tsx / main-sidepanel.tsx / main-dashboard.tsx / main-options.tsx / main-newtab.tsx   各ページのエントリ
  Popup.tsx / SidePanel.tsx / Dashboard.tsx / Options.tsx / NewTab.tsx  Reactコンポーネント
  storage.ts            chrome.storage ラッパー（メモ/ToDo/設定/データ削除/エクスポート）
  browser.ts            タブ・クリップボード・URLクリーンアップ・Markdown・サイドパネル
  theme.ts              テーマ/アクセント適用
  types.ts              型定義
dist/                   ビルド成果物（Chrome/Edge に読み込むフォルダ）
```

## 必要なブラウザ権限

- `storage`: メモ・ToDo・設定の保存。
- `contextMenus`: 右クリックメニュー。
- `activeTab`: 現在のタブ操作（ユーザー操作時）。
- `tabs`: タブ数・タブ情報・URL/タイトル取得。
- `scripting`: 将来のページ操作/メタデータ取得。
- `sidePanel`: サイドパネル表示。
- `clipboardWrite`: クリップボードへのコピー。
- `declarativeNetRequest`: 学校モードのアクセス制限（ドメインブロック/許可リスト方式）。
- `host_permissions`（`http/https`）: コンテンツスクリプト注入。

`declarativeNetRequest` 権限は学校モードのアクセス制限と大規模ブラックリストのため要求します。静的ルールセット `school_blacklist`（`rules/blacklist.json`）を同梱します。

## セキュリティ・プライバシー

- CSP: `script-src 'self'; object-src 'none'`。
- 外部スクリプトの動的読み込みなし。
- ユーザーデータの外部送信なし。テレメトリー/広告/アクセス解析なし。
- メモ・ToDoは `chrome.storage.local`、設定は `chrome.storage.sync`。機密情報は保存しません。
- 詳細は [PRIVACY_POLICY.md](./PRIVACY_POLICY.md)。
