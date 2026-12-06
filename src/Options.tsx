import { useEffect, useState } from 'react';
import type { Settings, Theme } from './types';
import { loadSettings, saveSettings, clearAllData, exportSettings } from './storage';
import { DEFAULT_SETTINGS } from './types';
import { applyTheme } from './theme';

export default function Options() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState('');

  useEffect(() => {
    void (async () => {
      const s = await loadSettings();
      setSettings(s);
      applyTheme(s.theme, s.accent);
    })();
  }, []);

  async function persist(next: Settings) {
    setSettings(next);
    await saveSettings(next);
    applyTheme(next.theme, next.accent);
  }

  async function handleSave() {
    await saveSettings(settings);
    setStatus('保存しました。');
  }

  async function handleReset() {
    const next = { ...DEFAULT_SETTINGS };
    await persist(next);
    setStatus('既定に戻しました。');
  }

  async function handleClear() {
    await clearAllData();
    setStatus('すべてのデータを削除しました。');
  }

  async function handleExport() {
    const json = await exportSettings();
    try {
      await navigator.clipboard.writeText(json);
      setStatus('設定JSONをクリップボードにコピーしました。');
    } catch {
      setStatus('コピーできませんでした。');
    }
  }

  return (
    <div className="mx-auto max-w-2xl p-6 text-sm">
      <h1 className="mb-4 text-xl font-semibold">BrowserCore 設定</h1>

      <section className="bc-card mb-4 p-4">
        <h2 className="mb-3 font-semibold">外観</h2>

        <label className="mb-2 block">
          テーマ
          <select
            className="bc-input mt-1"
            value={settings.theme}
            onChange={(e) => void persist({ ...settings, theme: e.target.value as Theme })}
          >
            <option value="system">システムに合わせる</option>
            <option value="light">ライト</option>
            <option value="dark">ダーク</option>
          </select>
        </label>

        <label className="mb-2 block">
          アクセントカラー
          <input
            type="color"
            className="mt-1 h-9 w-16 rounded border border-gray-300 bg-white"
            value={settings.accent}
            onChange={(e) => void persist({ ...settings, accent: e.target.value })}
          />
        </label>

        <label className="block">
          言語
          <select className="bc-input mt-1" value={settings.language} onChange={() => { /* 日本語標準。拡張は将来対応 */ }}>
            <option value="ja">日本語</option>
          </select>
        </label>
      </section>

      <section className="bc-card mb-4 p-4">
        <h2 className="mb-3 font-semibold">新規タブ</h2>
        <p className="text-gray-500">
          独自の新しいタブは作らず、<b>Chrome/Edgeの新規タブをそのまま利用</b>します。
          manifest の <code>chrome_url_overrides</code> は使用していません。
        </p>
      </section>

      <section className="bc-card mb-4 p-4">
        <h2 className="mb-3 font-semibold">学校モード / アクセス制限</h2>
        <p className="mb-3 text-gray-500">
          Chrome本体は置き換えません。Chromeの上に乗る拡張機能として、
          <b>Manifest V3 Declarative Net Request</b> でサイト単位のアクセス制限を行います。
          完全なネットワーク隔離・OS管理・保護者アカウントの代替ではありません。
        </p>

        <p className="mb-3 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
          <b>学校モード / アクセス制限: 常時ON</b><br />
          拡張機能内で無効化できません。ただし、Chrome/Edge本体で拡張機能自体を無効化することはブロックできません。
          完全な不可逆化には <b>Chrome/Edge マネージドポリシー + 管理者権限 + OS/ネットワーク制限</b> が必要です。
        </p>

        <label className="mb-2 block">
          ブロックするサイト（1行1ドメイン。例: `example.com`, `*.example.com` は `example.com` として扱う）
          <textarea
            className="bc-input mt-1 min-h-[80px] resize-y"
            value={settings.blockedDomains.join('\n')}
            onChange={(e) =>
              void persist({ ...settings, blockedDomains: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean) })
            }
            placeholder={'example.com\nsocial.example'}
          />
        </label>

        <p className="mb-3 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
          <b>許可リスト方式: 常時ON</b><br />
          下の許可サイト + 管理者ポリシー + 既定Google学習系以外をブロックします。拡張機能内で無効化できません。
        </p>

        <label className="block">
          許可するサイト（1行1ドメイン。許可リスト方式で使用）
          <textarea
            className="bc-input mt-1 min-h-[80px] resize-y"
            value={settings.allowedDomains.join('\n')}
            onChange={(e) =>
              void persist({ ...settings, allowedDomains: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean) })
            }
            placeholder={'classroom.example.edu\nschool.example'}
          />
        </label>
      </section>

      <section className="bc-card mb-4 p-4">
        <h2 className="mb-3 font-semibold">データ管理</h2>
        <div className="flex flex-wrap gap-2">
          <button className="bc-btn" type="button" onClick={() => void handleExport()}>
            設定JSONをコピー
          </button>
          <button className="bc-btn bc-danger" type="button" onClick={() => void handleClear()}>
            すべてのデータを削除
          </button>
        </div>
      </section>

      <div className="flex gap-2">
        <button className="bc-btn-accent" type="button" onClick={() => void handleSave()}>
          保存
        </button>
        <button className="bc-btn" type="button" onClick={() => void handleReset()}>
          既定に戻す
        </button>
      </div>

      <p className="mt-3 min-h-[1em] text-gray-500" role="status">
        {status}
      </p>
    </div>
  );
}
