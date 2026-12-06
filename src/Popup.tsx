import { useEffect, useState } from 'react';
import type { Note } from './types';
import { addNote, loadNotes, removeNote } from './storage';
import { cleanUrl, copyText, getActiveTab, listTabs, markdownLink, openDashboard, openSidePanel } from './browser';
import { applyTheme } from './theme';
import { loadSettings } from './storage';

export default function Popup() {
  const [tab, setTab] = useState<chrome.tabs.Tab | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [tabCount, setTabCount] = useState(0);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState('');

  const pageUrl = tab?.url ?? '';
  const pageTitle = tab?.title ?? '';
  const pageNotes = notes.filter((n) => n.pageUrl === pageUrl);

  useEffect(() => {
    void (async () => {
      const settings = await loadSettings();
      applyTheme(settings.theme, settings.accent);
      const active = await getActiveTab();
      setTab(active);
      setNotes(await loadNotes());
      setTabCount((await listTabs()).length);
    })();
  }, []);

  async function handleAdd() {
    if (!draft.trim()) return;
    const next = await addNote({ text: draft, pageUrl, pageTitle, kind: 'note' });
    setNotes(next);
    setDraft('');
    setStatus('メモを追加しました。');
  }

  async function handleRemove(id: string) {
    setNotes(await removeNote(id));
  }

  async function handleCopyClean() {
    const ok = await copyText(cleanUrl(pageUrl));
    setStatus(ok ? 'クリーンURLをコピーしました。' : 'コピーできませんでした。');
  }

  async function handleCopyMarkdown() {
    const ok = await copyText(markdownLink(pageTitle, cleanUrl(pageUrl)));
    setStatus(ok ? 'Markdownリンクをコピーしました。' : 'コピーできませんでした。');
  }

  return (
    <div className="w-[340px] p-3 text-sm">
      <header className="mb-3 flex items-center justify-between">
        <h1 className="text-base font-semibold">BrowserCore</h1>
        <div className="flex gap-1">
          <button className="bc-btn" type="button" onClick={() => void openSidePanel()} title="サイドパネル">
            ▤
          </button>
          <button className="bc-btn" type="button" onClick={openDashboard} title="ダッシュボード">
            ⌗
          </button>
          <button
            className="bc-btn"
            type="button"
            title="設定"
            onClick={() => chrome.runtime.openOptionsPage()}
          >
            ⚙
          </button>
        </div>
      </header>

      <div className="bc-card mb-3 p-2">
        <div className="font-medium break-words">{pageTitle || '(タイトルなし)'}</div>
        <div className="mt-1 break-all text-xs text-gray-500">{pageUrl || '(URLなし)'}</div>
        <div className="mt-2 text-xs text-gray-500">開いているタブ: {tabCount}</div>
      </div>

      <textarea
        className="bc-input mb-2 min-h-[64px] resize-y"
        placeholder="このページのメモ…"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />

      <div className="mb-2 flex flex-wrap gap-2">
        <button className="bc-btn-accent" type="button" onClick={() => void handleAdd()}>
          メモを追加
        </button>
        <button className="bc-btn" type="button" onClick={() => void handleCopyClean()}>
          クリーンURLをコピー
        </button>
        <button className="bc-btn" type="button" onClick={() => void handleCopyMarkdown()}>
          Markdownリンク
        </button>
      </div>

      <ul className="max-h-[240px] list-none space-y-2 overflow-y-auto p-0">
        {pageNotes.length === 0 ? (
          <li className="rounded border border-gray-200 p-2 text-gray-500 dark:border-gray-800">
            このページのメモはまだありません
          </li>
        ) : (
          pageNotes.map((n) => (
            <li key={n.id} className="bc-card p-2">
              <div className="flex items-start justify-between gap-2">
                <span className="whitespace-pre-wrap break-words">{n.text}</span>
                <button className="bc-btn bc-danger" type="button" onClick={() => void handleRemove(n.id)}>
                  削除
                </button>
              </div>
              {n.kind === 'quote' ? <span className="text-xs text-gray-500">引用</span> : null}
            </li>
          ))
        )}
      </ul>

      <p className="mt-2 min-h-[1em] text-xs text-gray-500" role="status">
        {status}
      </p>
    </div>
  );
}
