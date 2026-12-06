import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { addTodo, loadSettings, loadTodos, toggleTodo, removeTodo, uid } from './storage';
import type { Todo } from './types';
import { applyTheme } from './theme';

const MEMO_KEY = 'browsercore.newtab.memo';
const FAVORITES_KEY = 'browsercore.newtab.favorites';

const WORK_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;

type Favorite = { id: string; title: string; url: string };
type TimerMode = 'work' | 'break';

const SEARCH_ENGINES = [
  { id: 'google', name: 'Google', url: 'https://www.google.com/search?q=' },
  { id: 'bing', name: 'Bing', url: 'https://www.bing.com/search?q=' },
  { id: 'duckduckgo', name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=' },
  { id: 'youtube', name: 'YouTube', url: 'https://www.youtube.com/results?search_query=' },
  { id: 'wikipedia', name: 'Wikipedia', url: 'https://ja.wikipedia.org/w/index.php?search=' },
] as const;

function pad(n: number): string {
  return n.toString().padStart(2, '0');
}

function greeting(hour: number): string {
  if (hour < 5) return 'おやすみなさい';
  if (hour < 11) return 'おはようございます';
  if (hour < 17) return 'こんにちは';
  if (hour < 22) return 'こんばんは';
  return 'おやすみなさい';
}

function formatTimer(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${pad(m)}:${pad(s)}`;
}

function normalizeUrl(raw: string): string {
  const v = raw.trim();
  if (!v) return '';
  try {
    return new URL(v.includes('://') ? v : `https://${v}`).toString();
  } catch {
    return '';
  }
}

export default function NewTab() {
  const [now, setNow] = useState(new Date());
  const [memo, setMemo] = useState('');
  const [todos, setTodos] = useState<Todo[]>([]);
  const [todoDraft, setTodoDraft] = useState('');

  const [query, setQuery] = useState('');
  const [engineId, setEngineId] = useState<(typeof SEARCH_ENGINES)[number]['id']>('google');

  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [favTitle, setFavTitle] = useState('');
  const [favUrl, setFavUrl] = useState('');

  const [timerMode, setTimerMode] = useState<TimerMode>('work');
  const [timerSeconds, setTimerSeconds] = useState(WORK_SECONDS);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerRounds, setTimerRounds] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    void (async () => {
      const settings = await loadSettings();
      applyTheme(settings.theme, settings.accent);
      const data = await chrome.storage.local.get([MEMO_KEY, FAVORITES_KEY]);
      setMemo(typeof data[MEMO_KEY] === 'string' ? data[MEMO_KEY] : '');
      setFavorites(Array.isArray(data[FAVORITES_KEY]) ? (data[FAVORITES_KEY] as Favorite[]) : []);
      setTodos(await loadTodos());
    })();
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setTimerRounds((r) => r + 1);
          const nextMode: TimerMode = timerMode === 'work' ? 'break' : 'work';
          setTimerMode(nextMode);
          return nextMode === 'work' ? WORK_SECONDS : BREAK_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerMode]);

  const engine = useMemo(() => SEARCH_ENGINES.find((e) => e.id === engineId) ?? SEARCH_ENGINES[0], [engineId]);

  async function saveMemo(text: string) {
    setMemo(text);
    await chrome.storage.local.set({ [MEMO_KEY]: text });
  }

  async function persistFavorites(next: Favorite[]) {
    setFavorites(next);
    await chrome.storage.local.set({ [FAVORITES_KEY]: next });
  }

  async function addFavorite() {
    const url = normalizeUrl(favUrl);
    const title = favTitle.trim() || (url ? new URL(url).hostname.replace(/^www\./, '') : '');
    if (!url) return;
    const fav: Favorite = { id: uid(), title, url };
    await persistFavorites([fav, ...favorites.filter((f) => f.url !== url)]);
    setFavTitle('');
    setFavUrl('');
  }

  async function removeFavorite(id: string) {
    await persistFavorites(favorites.filter((f) => f.id !== id));
  }

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    window.location.href = engine.url + encodeURIComponent(q);
  }

  function toggleTimer() {
    setTimerRunning((r) => !r);
  }

  function resetTimer() {
    setTimerRunning(false);
    setTimerMode('work');
    setTimerSeconds(WORK_SECONDS);
  }

  return (
    <div className="bc-page">
      <div className="bc-hero">
        <div className="bc-kicker">BrowserCore</div>
        <h1 className="bc-hero-title">{greeting(now.getHours())}</h1>
        <div className="bc-hero-time">
          {pad(now.getHours())}:{pad(now.getMinutes())}<span className="bc-hero-sec">:{pad(now.getSeconds())}</span>
        </div>
        <div className="bc-muted">
          {now.getFullYear()}-{pad(now.getMonth() + 1)}-{pad(now.getDate())}
        </div>
      </div>

      <form className="bc-search" onSubmit={handleSearch}>
        <select className="bc-input bc-search-engine" value={engineId} onChange={(e) => setEngineId(e.target.value as (typeof SEARCH_ENGINES)[number]['id'])}>
          {SEARCH_ENGINES.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <input
          className="bc-input bc-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`${engine.name}で検索…`}
        />
        <button className="bc-btn-accent" type="submit">検索</button>
      </form>

      <div className="bc-grid">
        <section className="bc-panel">
          <div className="bc-panel-head">
            <h2>お気に入りサイト</h2>
            <span className="bc-badge">{favorites.length}</span>
          </div>
          <div className="bc-fav-add">
            <input className="bc-input" placeholder="名前" value={favTitle} onChange={(e) => setFavTitle(e.target.value)} />
            <input className="bc-input" placeholder="https://…" value={favUrl} onChange={(e) => setFavUrl(e.target.value)} />
            <button className="bc-btn-accent" type="button" onClick={() => void addFavorite()}>追加</button>
          </div>
          <ul className="bc-list">
            {favorites.length === 0 ? (
              <li className="bc-muted">お気に入りがありません。上から追加できます。</li>
            ) : (
              favorites.map((f) => (
                <li key={f.id} className="bc-row">
                  <a className="bc-link" href={f.url}>{f.title || f.url}</a>
                  <button className="bc-btn bc-danger" type="button" onClick={() => void removeFavorite(f.id)}>削除</button>
                </li>
              ))
            )}
          </ul>
        </section>

        <section className="bc-panel">
          <div className="bc-panel-head">
            <h2>ポモドーロ</h2>
            <span className="bc-badge">{timerMode === 'work' ? '作業' : '休憩'} · {timerRounds}回</span>
          </div>
          <div className="bc-timer">{formatTimer(timerSeconds)}</div>
          <div className="bc-actions">
            <button className="bc-btn-accent" type="button" onClick={toggleTimer}>{timerRunning ? '一時停止' : '開始'}</button>
            <button className="bc-btn" type="button" onClick={resetTimer}>リセット</button>
          </div>
          <p className="bc-muted">25分作業 / 5分休憩。自動で切り替えます。</p>
        </section>

        <section className="bc-panel">
          <div className="bc-panel-head"><h2>ToDo</h2><span className="bc-badge">{todos.filter((t) => !t.done).length}</span></div>
          <div className="bc-fav-add">
            <input className="bc-input" value={todoDraft} onChange={(e) => setTodoDraft(e.target.value)} placeholder="タスク…" />
            <button className="bc-btn-accent" type="button" onClick={() => void addTodo(todoDraft).then((t) => { setTodos(t); setTodoDraft(''); })}>追加</button>
          </div>
          <ul className="bc-list">
            {todos.map((t) => (
              <li key={t.id} className="bc-row">
                <label className="bc-todo">
                  <input type="checkbox" checked={t.done} onChange={() => void toggleTodo(t.id).then(setTodos)} />
                  <span className={t.done ? 'bc-todo-done' : ''}>{t.text}</span>
                </label>
                <button className="bc-btn bc-danger" type="button" onClick={() => void removeTodo(t.id).then(setTodos)}>削除</button>
              </li>
            ))}
          </ul>
        </section>

        <section className="bc-panel">
          <div className="bc-panel-head"><h2>メモ</h2></div>
          <textarea className="bc-input bc-memo" value={memo} onChange={(e) => void saveMemo(e.target.value)} placeholder="メモ…" />
        </section>
      </div>
    </div>
  );
}
