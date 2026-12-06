import { useEffect, useState } from 'react';
import type { Note, Todo } from './types';
import { loadNotes, loadSettings, loadTodos, removeNote } from './storage';
import { applyTheme } from './theme';

export default function Dashboard() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [tabCount, setTabCount] = useState(0);

  useEffect(() => {
    void (async () => {
      const settings = await loadSettings();
      applyTheme(settings.theme, settings.accent);
      setNotes(await loadNotes());
      setTodos(await loadTodos());
      setTabCount((await chrome.tabs.query({})).length);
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
