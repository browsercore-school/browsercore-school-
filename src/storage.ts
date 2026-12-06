import type { Note, Settings, Todo } from './types';
import { DEFAULT_SETTINGS } from './types';

const NOTES_KEY = 'browsercore.notes';
const TODOS_KEY = 'browsercore.todos';
const SETTINGS_KEY = 'browsercore.settings';

export function uid(): string {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

// ---- メモ ----

export async function loadNotes(): Promise<Note[]> {
  const data = await chrome.storage.local.get(NOTES_KEY);
  const notes = data[NOTES_KEY];
  return Array.isArray(notes) ? (notes as Note[]) : [];
}

export async function saveNotes(notes: Note[]): Promise<void> {
  await chrome.storage.local.set({ [NOTES_KEY]: notes });
}

export async function addNote(input: { text: string; pageUrl: string; pageTitle: string; kind?: Note['kind'] }): Promise<Note[]> {
  const text = input.text.trim();
  const notes = await loadNotes();
  if (!text) return notes;
  const now = Date.now();
  const note: Note = {
    id: uid(),
    kind: input.kind ?? 'note',
    text,
    pageUrl: input.pageUrl,
    pageTitle: input.pageTitle,
    createdAt: now,
    updatedAt: now,
  };
  const next = [note, ...notes];
  await saveNotes(next);
  return next;
}

export async function removeNote(id: string): Promise<Note[]> {
  const notes = await loadNotes();
  const next = notes.filter((n) => n.id !== id);
  await saveNotes(next);
  return next;
}

// ---- ToDo ----

export async function loadTodos(): Promise<Todo[]> {
  const data = await chrome.storage.local.get(TODOS_KEY);
  const todos = data[TODOS_KEY];
  return Array.isArray(todos) ? (todos as Todo[]) : [];
}

export async function saveTodos(todos: Todo[]): Promise<void> {
  await chrome.storage.local.set({ [TODOS_KEY]: todos });
}

export async function addTodo(text: string): Promise<Todo[]> {
  const t = text.trim();
  const todos = await loadTodos();
  if (!t) return todos;
  const now = Date.now();
  const todo: Todo = { id: uid(), text: t, done: false, createdAt: now, updatedAt: now };
  const next = [todo, ...todos];
  await saveTodos(next);
  return next;
}

export async function toggleTodo(id: string): Promise<Todo[]> {
  const todos = await loadTodos();
  const next = todos.map((t) => (t.id === id ? { ...t, done: !t.done, updatedAt: Date.now() } : t));
  await saveTodos(next);
  return next;
}

export async function removeTodo(id: string): Promise<Todo[]> {
  const todos = await loadTodos();
  const next = todos.filter((t) => t.id !== id);
  await saveTodos(next);
  return next;
}

// ---- 設定 ----

export async function loadSettings(): Promise<Settings> {
  const data = await chrome.storage.sync.get(SETTINGS_KEY);
  const s = data[SETTINGS_KEY] as Partial<Settings> | undefined;
  return { ...DEFAULT_SETTINGS, ...(s ?? {}) };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.sync.set({ [SETTINGS_KEY]: settings });
}

// ---- データ管理 ----

export async function clearAllData(): Promise<void> {
  await chrome.storage.local.clear();
  await chrome.storage.sync.clear();
}

export async function exportSettings(): Promise<string> {
  const settings = await loadSettings();
  return JSON.stringify(settings, null, 2);
}
