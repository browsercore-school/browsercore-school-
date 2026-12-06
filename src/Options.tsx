import { useEffect, useState } from 'react';
import type { Settings, Theme } from './types';
import { loadSettings, saveSettings, clearAllData, exportSettings } from './storage';
import { DEFAULT_SETTINGS } from './types';
import { applyTheme } from './theme';

type UnlockRequest = {
  id: string;
  kind: 'allow' | 'unblock';
  domain: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: number;
  requestedBy: string;
};

export default function Options() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState('');

  // 先生/管理者
  const [teacherMode, setTeacherMode] = useState(false);
  const [teacherId, setTeacherId] = useState('');
  const [teacherPassword, setTeacherPassword] = useState('');
  const [teacherStatus, setTeacherStatus] = useState('');

  // 生徒リクエスト
  const [unlockRequests, setUnlockRequests] = useState<UnlockRequest[]>([]);
  const [requestKind, setRequestKind] = useState<'allow' | 'unblock'>('allow');
  const [requestDomain, setRequestDomain] = useState('');
  const [requestReason, setRequestReason] = useState('');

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

  function teacherCredentials() {
    return { id: teacherId, password: teacherPassword };
  }

  async function verifyTeacher() {
    const res = await chrome.runtime.sendMessage({
      type: 'BROWSERCORE_TEACHER_VERIFY',
      credentials: teacherCredentials(),
    });
    const ok = !!(res && res.ok);
    setTeacherMode(ok);
    setTeacherStatus(ok ? '先生/管理者として認証されました。' : '共通パスワードまたはID/パスワードが違います。');
    if (ok) await refreshRequests(true);
  }

  async function refreshRequests(force = false) {
    if (!teacherMode && !force) return;
    const res = await chrome.runtime.sendMessage({ type: 'BROWSERCORE_GET_UNLOCK_REQUESTS' });
    if (res && res.ok) setUnlockRequests(res.requests || []);
  }

  async function handleSave() {
    if (!teacherMode) {
      setStatus('保存は先生/管理者のみ可能です。');
      return;
    }
    await saveSettings(settings);
    setStatus('保存しました。');
  }

  async function handleReset() {
    if (!teacherMode) {
      setStatus('既定に戻すのは先生/管理者のみ可能です。');
      return;
    }
    const next = { ...DEFAULT_SETTINGS };
    await persist(next);
    setStatus('既定に戻しました。');
  }

  async function handleClear() {
    if (!teacherMode) {
      setStatus('全データ削除は先生/管理者のみ可能です。');
      return;
    }
    await clearAllData();
    setStatus('すべてのデータを削除しました。');
  }

  async function handleExport() {
    if (!teacherMode) {
      setStatus('設定エクスポートは先生/管理者のみ可能です。');
      return;
    }
    const json = await exportSettings();
    try {
      await navigator.clipboard.writeText(json);
      setStatus('設定JSONをクリップボードにコピーしました。');
    } catch {
      setStatus('コピーできませんでした。');
    }
  }

  async function submitUnlockRequest() {
    const domain = requestDomain.trim();
    if (!domain) return;
    const res = await chrome.runtime.sendMessage({
      type: 'BROWSERCORE_REQUEST_UNLOCK',
      payload: { kind: requestKind, domain, reason: requestReason, requestedBy: 'student' },
    });
    if (res && res.ok) {
      setRequestDomain('');
      setRequestReason('');
      setStatus('リクエストを送信しました。先生の承認待ちです。');
    } else {
      setStatus('リクエストできませんでした。ドメインを確認してください。');
    }
  }

  async function approveRequest(id: string) {
    const res = await chrome.runtime.sendMessage({
      type: 'BROWSERCORE_TEACHER_APPROVE_REQUEST',
      id,
      credentials: teacherCredentials(),
    });
    setTeacherStatus(res && res.ok ? '承認しました。' : '先生認証に失敗しました。');
    await refreshRequests(true);
  }

  async function rejectRequest(id: string) {
    const res = await chrome.runtime.sendMessage({
      type: 'BROWSERCORE_TEACHER_REJECT_REQUEST',
      id,
      credentials: teacherCredentials(),
    });
    setTeacherStatus(res && res.ok ? '却下しました。' : '先生認証に失敗しました。');
    await refreshRequests(true);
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
          Chrome本体は置き換えません。<b>Manifest V3 Declarative Net Request</b> でサイト単位のアクセス制限を行います。
          完全なネットワーク隔離・OS管理・保護者アカウントの代替ではありません。
        </p>

        <p className="mb-3 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
          <b>学校モード / アクセス制限: 常時ON</b><br />
          <b>ブロック/許可サイトは生徒側で編集できません。</b>
          GitHub <code>public/school-policy.json</code> + <code>chrome.storage.managed</code> が正です。
          表示は現在の実効値。変更は先生/管理者ポリシー経由。
        </p>

        <p className="mb-3 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
          <b>許可リスト方式（strict / 学校時間中）</b><br />
          許可サイト + 管理者ポリシー + 既定Google学習系 + 先生承認済み以外をブロックします。
          `restrictionMode=balanced` では明示ブロック方式になります。
        </p>

        <label className="mb-2 block">
          ブロックするサイト（read-only。GitHub/管理者ポリシーで変更）
          <textarea
            className="bc-input mt-1 min-h-[80px] resize-y"
            value={settings.blockedDomains.join('\n')}
            readOnly
            placeholder={'example.com\nsocial.example'}
          />
        </label>

        <label className="block">
          許可するサイト（read-only。GitHub/管理者ポリシーで変更）
          <textarea
            className="bc-input mt-1 min-h-[80px] resize-y"
            value={settings.allowedDomains.join('\n')}
            readOnly
            placeholder={'google.co.jp\ngoogle.com\naccounts.google.com\nclassroom.google.com\ndocs.google.com\ndrive.google.com\nmail.google.com\nchrome.google.com'}
          />
        </label>
      </section>

      {/* 先生/管理者 */}
      <section className="bc-card mb-4 p-4">
        <h2 className="mb-3 font-semibold">先生 / 管理者</h2>
        <p className="mb-3 text-gray-500">
          データ管理・ポリシー変更・リクエスト承認は先生/管理者のみ。
          <b>共通パスワード</b>または <b>ID + パスワード</b>。
          安全な運用では `teacherSharedPassword` / `teacher*Password` を `chrome.storage.managed` で管理してください。
        </p>

        <div className="grid gap-2">
          <input
            className="bc-input"
            placeholder="先生ID（任意）"
            value={teacherId}
            onChange={(e) => setTeacherId(e.target.value)}
          />
          <input
            className="bc-input"
            type="password"
            placeholder="共通パスワード または 先生パスワード"
            value={teacherPassword}
            onChange={(e) => setTeacherPassword(e.target.value)}
          />
          <button className="bc-btn-accent" type="button" onClick={() => void verifyTeacher()}>
            先生として認証
          </button>
        </div>

        <p className="mt-2 text-gray-500" role="status">{teacherStatus}</p>
        <p className="mt-1 text-xs text-gray-500">teacherMode: {teacherMode ? 'ON' : 'OFF'}</p>
      </section>

      {/* 生徒リクエスト */}
      <section className="bc-card mb-4 p-4">
        <h2 className="mb-3 font-semibold">リクエスト（先生承認が必要）</h2>
        <p className="mb-3 text-gray-500">
          生徒は直接解除できません。リクエストを送り、先生が認証して承認/却下します。
        </p>

        <div className="grid gap-2">
          <select className="bc-input" value={requestKind} onChange={(e) => setRequestKind(e.target.value as 'allow' | 'unblock')}>
            <option value="allow">許可サイト追加リクエスト</option>
            <option value="unblock">ブロック解除リクエスト</option>
          </select>
          <input className="bc-input" placeholder="example.com" value={requestDomain} onChange={(e) => setRequestDomain(e.target.value)} />
          <input className="bc-input" placeholder="理由（任意）" value={requestReason} onChange={(e) => setRequestReason(e.target.value)} />
          <button className="bc-btn" type="button" onClick={() => void submitUnlockRequest()}>
            リクエストを送信
          </button>
        </div>

        {teacherMode ? (
          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between">
              <b>リクエスト一覧</b>
              <button className="bc-btn" type="button" onClick={() => void refreshRequests(true)}>更新</button>
            </div>
            <ul className="list-none space-y-2 p-0">
              {unlockRequests.map((r) => (
                <li key={r.id} className="rounded border border-gray-200 p-2 dark:border-gray-800">
                  <div><b>{r.kind}</b> {r.domain} <span className="text-gray-500">[{r.status}]</span></div>
                  {r.reason ? <div className="text-gray-500">{r.reason}</div> : null}
                  {r.status === 'pending' ? (
                    <div className="mt-2 flex gap-2">
                      <button className="bc-btn-accent" type="button" onClick={() => void approveRequest(r.id)}>承認</button>
                      <button className="bc-btn bc-danger" type="button" onClick={() => void rejectRequest(r.id)}>却下</button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {/* データ管理: 先生のみ */}
      <section className="bc-card mb-4 p-4">
        <h2 className="mb-3 font-semibold">データ管理（先生/管理者のみ）</h2>
        {!teacherMode ? (
          <p className="text-gray-500">データ管理はロックされています。先生/管理者認証が必要です。</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button className="bc-btn" type="button" onClick={() => void handleExport()}>
              設定JSONをコピー
            </button>
            <button className="bc-btn bc-danger" type="button" onClick={() => void handleClear()}>
              すべてのデータを削除
            </button>
          </div>
        )}
      </section>

      <div className="flex gap-2">
        <button className="bc-btn-accent" type="button" onClick={() => void handleSave()}>
          保存（先生）
        </button>
        <button className="bc-btn" type="button" onClick={() => void handleReset()}>
          既定に戻す（先生）
        </button>
      </div>

      <p className="mt-3 min-h-[1em] text-gray-500" role="status">
        {status}
      </p>
    </div>
  );
}
