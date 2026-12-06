import { useEffect, useState } from 'react';
import type { Note, Todo } from './types';
import { loadNotes, loadSettings, loadTodos, removeNote } from './storage';
import { applyTheme } from './theme';

type FeedItem = {
  id: string;
  type: 'github' | 'teacher' | 'policy';
  title: string;
  body: string;
  createdAt: string;
  url?: string;
};

type PolicyChange = { key: string; value: string };

const FEED_URL = 'https://raw.githubusercontent.com/browsercore-school/browsercore-school-/main/public/feed.json';
const POLICY_URL = 'https://raw.githubusercontent.com/browsercore-school/browsercore-school-/main/public/school-policy.json';

async function fetchJson(url: string): Promise<unknown> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export default function Dashboard() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [tabCount, setTabCount] = useState(0);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [policyChangelog, setPolicyChangelog] = useState<PolicyChange[]>([]);

  useEffect(() => {
    void (async () => {
      const settings = await loadSettings();
      applyTheme(settings.theme, settings.accent);
      setNotes(await loadNotes());
      setTodos(await loadTodos());
      setTabCount((await chrome.tabs.query({})).length);

      // Feed = GitHubお知らせ + 先生通知 + ポリシー変更履歴。リクエストは使いません。
      const bundledFeed = await fetchJson(chrome.runtime.getURL('feed.json'));
      const remoteFeed = await fetchJson(FEED_URL);
      const localFeed = (bundledFeed as { feed?: FeedItem[] } | null)?.feed ?? [];
      const githubFeed = (remoteFeed as { feed?: FeedItem[] } | null)?.feed ?? [];
      const merged = [...githubFeed, ...localFeed]
        .filter((x): x is FeedItem => !!x && typeof x.id === 'string' && typeof x.title === 'string')
        .filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      setFeed(merged);

      const policy = (await fetchJson(POLICY_URL)) as Record<string, unknown> | null;
      const keys = ['schoolMode', 'restrictionMode', 'allowlistOnly', 'blockedDomains', 'allowedDomains', 'workRestriction', 'teacherAuth'];
      setPolicyChangelog(keys.map((key) => ({
        key,
        value: JSON.stringify(policy?.[key] ?? null),
      })));
    })();
  }, []);

  const sections = [
    { title: '概要', desc: 'タブ・メモ・ToDoの状況を表示します。' },
    { title: 'ブラウザ管理', desc: 'タブ一覧・検索・グループ・重複検出などは拡張段階で追加します（現状はタブ数表示のみ）。' },
    { title: 'Webページ操作', desc: 'サイト別メモ・URLクリーンアップ・Markdownコピーは実装済み。スクリーンショット等は未実装。' },
    { title: '開発者ツール', desc: 'コンテンツスクリプトのメタデータ取得を実装。JSON整形等は未実装。' },
    { title: 'セキュリティ', desc: '端末内保存・テレメトリーなし。広告ブロック等は未実装。' },
    { title: '生産性', desc: 'ToDo・クイックメモを実装。タイマー等は未実装。' },
  ];

  return (
    <div className="mx-auto max-w-5xl p-6">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">BrowserCore ダッシュボード</h1>
          <p className="text-gray-500">Manifest V3 ・端末内保存 ・AIなし ・クラウドなし</p>
        </div>
        <button className="bc-btn" type="button" onClick={() => chrome.runtime.openOptionsPage()}>
          設定
        </button>
      </header>

      <section className="mb-6 grid grid-cols-3 gap-3">
        <div className="bc-card p-4">
          <div className="text-xs text-gray-500">開いているタブ</div>
          <div className="text-2xl font-semibold">{tabCount}</div>
        </div>
        <div className="bc-card p-4">
          <div className="text-xs text-gray-500">メモ</div>
          <div className="text-2xl font-semibold">{notes.length}</div>
        </div>
        <div className="bc-card p-4">
          <div className="text-xs text-gray-500">ToDo</div>
          <div className="text-2xl font-semibold">{todos.length}</div>
        </div>
      </section>

      <section className="mb-6 grid grid-cols-2 gap-3">
        {sections.map((s) => (
          <div key={s.title} className="bc-card p-4">
            <h2 className="mb-1 font-semibold">{s.title}</h2>
            <p className="text-gray-500">{s.desc}</p>
          </div>
        ))}
      </section>

      {/* Feed: GitHubお知らせ + 先生通知 + ポリシー変更履歴。リクエストなし。 */}
      <section className="mb-6 bc-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Feed</h2>
          <span className="text-xs text-gray-500">GitHub + 先生通知 + ポリシー変更履歴</span>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <h3 className="mb-2 font-semibold">お知らせ</h3>
            <ul className="list-none space-y-2 p-0">
              {feed.length === 0 ? (
                <li className="text-gray-500">お知らせはありません。</li>
              ) : (
                feed.map((item) => (
                  <li key={item.id} className="rounded border border-gray-200 p-2 dark:border-gray-800">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="rounded bg-gray-100 px-2 py-0.5 text-xs dark:bg-gray-800">{item.type}</span>
                      <b className="break-words">{item.title}</b>
                    </div>
                    <p className="break-words text-gray-500">{item.body}</p>
                    <div className="mt-1 text-xs text-gray-500">{item.createdAt}</div>
                    {item.url ? (
                      <a className="mt-1 inline-block text-xs underline" href={item.url} target="_blank" rel="noreferrer">
                        開く
                      </a>
                    ) : null}
                  </li>
                ))
              )}
            </ul>
          </div>

          <div>
            <h3 className="mb-2 font-semibold">ポリシー変更履歴</h3>
            <ul className="list-none space-y-1 p-0">
              {policyChangelog.map((p) => (
                <li key={p.key} className="rounded border border-gray-200 p-2 dark:border-gray-800">
                  <b>{p.key}</b>
                  <div className="mt-1 break-all text-xs text-gray-500">{p.value}</div>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-gray-500">リクエストは使用しません。</p>
          </div>
        </div>
      </section>

      <section className="bc-card p-4">
        <h2 className="mb-3 font-semibold">最近のメモ</h2>
        <ul className="list-none space-y-2 p-0">
          {notes.length === 0 ? (
            <li className="text-gray-500">メモはまだありません。</li>
          ) : (
            notes.slice(0, 10).map((n) => (
              <li key={n.id} className="rounded border border-gray-200 p-2 dark:border-gray-800">
                <div className="flex items-start justify-between gap-2">
                  <div className="break-words">
                    <div>{n.text}</div>
                    <div className="mt-1 break-all text-xs text-gray-500">{n.pageTitle || n.pageUrl}</div>
                  </div>
                  <button className="bc-btn bc-danger" type="button" onClick={() => void removeNote(n.id).then(setNotes)}>
                    削除
                  </button>
                </div>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}
