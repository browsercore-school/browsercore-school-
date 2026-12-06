// BrowserCore — Manifest V3 サービスワーカー（JavaScript）
// 右クリックメニューで選択テキストを端末内ストレージに保存します。

'use strict';

const NOTES_KEY = 'browsercore.notes';
const MENU_ID = 'browsercore-save-selection';

function uid() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

async function saveQuote(tab, text) {
  const pageUrl = (tab && tab.url) || '';
  const t = String(text || '').trim();
  if (!pageUrl || !t) return;

  const data = await chrome.storage.local.get(NOTES_KEY);
  const notes = Array.isArray(data[NOTES_KEY]) ? data[NOTES_KEY] : [];

  notes.unshift({
    id: uid(),
    kind: 'quote',
    text: t,
    pageUrl: pageUrl,
    pageTitle: (tab && tab.title) || '',
    createdAt: Date.now(),
    updatedAt: Date.now()
  });

  await chrome.storage.local.set({ [NOTES_KEY]: notes });
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: 'BrowserCore: 選択範囲をメモとして保存',
      contexts: ['selection']
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === MENU_ID && info.selectionText) {
    saveQuote(tab, info.selectionText);
  }
});

// ---- 学校モード / アクセス制限（Manifest V3 Declarative Net Request） ----

const SETTINGS_KEY = 'browsercore.settings';
const SCHOOL_BLOCK_ALL_RULE = 910000;
const SCHOOL_ALLOW_RULE_BASE = 920000;
const SCHOOL_BLOCK_RULE_BASE = 930000;

const RESOURCE_TYPES = [
  'main_frame', 'sub_frame', 'stylesheet', 'script', 'image', 'font',
  'object', 'xmlhttprequest', 'ping', 'media', 'websocket', 'other'
];

const DEFAULT_ALLOWED_DOMAINS = [
  'google.co.jp',
  'google.com',
  'accounts.google.com',
  'classroom.google.com',
  'docs.google.com',
  'drive.google.com',
  'mail.google.com',
  'chrome.google.com'
];

const GITHUB_POLICY_URL = 'https://raw.githubusercontent.com/browsercore-school/browsercore-school-/main/public/school-policy.json';

function normalizeDomain(d) {
  let x = String(d || '').trim().toLowerCase();
  if (!x) return '';
  try {
    if (x.includes('://')) x = new URL(x).hostname;
  } catch (e) {}
  x = x.replace(/^www\./, '').replace(/^\*\./, '').replace(/\/.*$/, '');
  return x;
}

function unique(list) {
  return Array.from(new Set(list.filter(Boolean)));
}

async function readManaged() {
  try {
    return await chrome.storage.managed.get(null);
  } catch (e) {
    return {};
  }
}

async function readJson(url) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return {};
    return await res.json();
  } catch (e) {
    return {};
  }
}

async function readSchoolPolicy(managed) {
  // 同梱された school-policy.json をフォールバックにしつつ、GitHubから最新の全制御ポリシーを取得します。
  const bundled = await readJson(chrome.runtime.getURL('school-policy.json'));
  const remoteUrl = (managed && typeof managed.policyUrl === 'string' && managed.policyUrl) || GITHUB_POLICY_URL;
  const remote = await readJson(remoteUrl);
  return { ...bundled, ...remote };
}

async function applyAccessRules() {
  if (!chrome.declarativeNetRequest) return;

  const data = await chrome.storage.sync.get(SETTINGS_KEY);
  const s = (data && data[SETTINGS_KEY]) || {};
  const managed = await readManaged();
  const policy = await readSchoolPolicy(managed);

  // 底修正: 学校モード/許可リスト方式は拡張機能内で無効化不可。管理者ポリシーも上書きしない。
  const schoolMode = true;
  const allowlistOnly = true;

  const blockedDomains = unique([
    ...(Array.isArray(policy.blockedDomains) ? policy.blockedDomains : []),
    ...(Array.isArray(s.blockedDomains) ? s.blockedDomains : []),
    ...(Array.isArray(managed.blockedDomains) ? managed.blockedDomains : [])
  ].map(normalizeDomain));

  const allowedDomains = unique([
    ...(Array.isArray(policy.allowedDomains) ? policy.allowedDomains : []),
    ...(Array.isArray(s.allowedDomains) ? s.allowedDomains : []),
    ...(Array.isArray(managed.allowedDomains) ? managed.allowedDomains : []),
    ...DEFAULT_ALLOWED_DOMAINS
  ].map(normalizeDomain));

  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existing.map((r) => r.id);
  const addRules = [];

  if (schoolMode) {
    if (allowlistOnly) {
      // 許可リスト方式: http/https を基本ブロックし、許可ドメインを優先許可
      addRules.push({
        id: SCHOOL_BLOCK_ALL_RULE,
        priority: 1,
        action: { type: 'block' },
        condition: { regexFilter: '^https?://', resourceTypes: RESOURCE_TYPES }
      });

      allowedDomains.forEach((domain, i) => {
        addRules.push({
          id: SCHOOL_ALLOW_RULE_BASE + i,
          priority: 2,
          action: { type: 'allow' },
          condition: { requestDomains: [domain], resourceTypes: RESOURCE_TYPES }
        });
      });
    }

    // 明示ブロックは許可より強い
    blockedDomains.forEach((domain, i) => {
      addRules.push({
        id: SCHOOL_BLOCK_RULE_BASE + i,
        priority: 3,
        action: { type: 'block' },
        condition: { requestDomains: [domain], resourceTypes: RESOURCE_TYPES }
      });
    });
  }

  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules });
}

chrome.runtime.onInstalled.addListener(() => { applyAccessRules(); });

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes[SETTINGS_KEY]) applyAccessRules();
  if (area === 'managed') applyAccessRules();
});

applyAccessRules();
