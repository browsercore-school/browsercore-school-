import { useEffect, useState } from 'react';
import type { Note, Todo } from './types';
import { addNote, addTodo, loadNotes, loadTodos, removeNote, removeTodo, toggleTodo, loadSettings } from './storage';
import { applyTheme } from './theme';
import { getActiveTab } from './browser';

export default function SidePanel() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [noteDraft, setNoteDraft] = useState('');
  const [todoDraft, setTodoDraft] = useState('');
  const [page, setPage] = useState<{ url: string; title: string }>({ url: '', title: '' });

  useEffect(() => {
    void (async () => {
      const settings = await loadSettings();
      applyTheme(settings.theme, settings.accent);
      const tab = await getActiveTab();
      setPage({ url: tab?.url ?? '', title: tab?.title ?? '' });
      setNotes(await loadNotes());
      setTodos(await loadTodos());
    })();
  }, []);

  async function handleAddNote() {
    if (!noteDraft.trim()) return;
    const next = await addNote({ text: noteDraft, pageUrl: page.url, pageTitle: page.title, kind: 'note' });
    setNotes(next);
    setNoteDraft('');
  }

  async function handleAddTodo() {
    if (!todoDraft.trim()) return;
    setTodos(await addTodo(todoDraft));
    setTodoDraft('');
  }

  return (
    <div className="p-3 text-sm">
      <h1 className="mb-3 text-base font-semibold">BrowserCore サイドパネル</h1>

      <section className="bc-card mb-3 p-2">
        <h2 className="mb-2 font-semibold">クイックメモ</h2>
        <textarea
          className="bc-input mb-2 min-h-[56px] resize-y"
          placeholder="メモ…"
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
        />
        <button className="bc-btn-accent" type="button" onClick={() => void handleAddNote()}>
          追加
        </button>
        <ul className="mt-2 list-none space-y-1 p-0">
          {notes.slice(0, 8).map((n) => (
            <li key={n.id} className="flex items-start justify-between gap-2 rounded border border-gray-200 p-1 dark:border-gray-800">
              <span className="break-words">{n.text}</span>
              <button className="bc-btn bc-danger" type="button" onClick={() => void removeNote(n.id).then(setNotes)}>
                削除
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="bc-card mb-3 p-2">
        <h2 className="mb-2 font-semibold">ToDoリスト</h2>
        <div className="mb-2 flex gap-2">
          <input
            className="bc-input"
            placeholder="タスク…"
            value={todoDraft}
            onChange={(e) => setTodoDraft(e.target.value)}
          />
          <button className="bc-btn-accent" type="button" onClick={() => void handleAddTodo()}>
            追加
          </button>
        </div>
        <ul className="list-none space-y-1 p-0">
          {todos.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-2 rounded border border-gray-200 p-1 dark:border-gray-800">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={t.done} onChange={() => void toggleTodo(t.id).then(setTodos)} />
                <span className={t.done ? 'text-gray-400 line-through' : ''}>{t.text}</span>
              </label>
              <button className="bc-btn bc-danger" type="button" onClick={() => void removeTodo(t.id).then(setTodos)}>
                削除
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="bc-card p-2">
        <h2 className="mb-1 font-semibold">開発者ツール</h2>
        <p className="text-gray-500">ページ上のメタデータはコンテンツスクリプト経由で取得できます（ポップアップのコピー機能も参照）。</p>
      </section>
    </div>
  );
}
