export type NoteKind = 'note' | 'quote';

export interface Note {
  id: string;
  kind: NoteKind;
  text: string;
  pageUrl: string;
  pageTitle: string;
  createdAt: number;
  updatedAt: number;
}

export interface Todo {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
  updatedAt: number;
}

export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  theme: Theme;
  accent: string;
  language: 'ja';
  replaceNewTab: boolean;
  featureFlags: Record<string, boolean>;
  /** 学校モード: アクセス制限を有効化 */
  schoolMode: boolean;
  /** ブロックするドメイン（例: example.com, *.example.com は example.com として扱う） */
  blockedDomains: string[];
  /** 許可するドメイン。allowlistOnly=true のとき、これ以外をブロック */
  allowedDomains: string[];
  /** 許可リスト方式（アローリストのみ許可） */
  allowlistOnly: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  accent: '#4f46e5',
  language: 'ja',
  replaceNewTab: true,
  featureFlags: {},
  schoolMode: true,
  blockedDomains: [],
  allowedDomains: [
    'google.co.jp',
    'www.google.co.jp',
    'google.com',
    'www.google.com',
    'accounts.google.com',
    'classroom.google.com',
    'docs.google.com',
    'drive.google.com',
    'mail.google.com',
    'chrome.google.com',
  ],
  allowlistOnly: true,
};
