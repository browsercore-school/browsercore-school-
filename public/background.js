// BrowserCore — Manifest V3 サービスワーカー
// 右クリックメモ + 学校モード/アクセス制限 + 先生認証 + リクエスト承認 + ワーク制限

'use strict';

// ---- 右クリックメニュー ----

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

  chrome.alarms.create('browsercore-apply-access', { periodInMinutes: 1 });
  applyAccessRules();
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

const UNLOCK_REQUESTS_KEY = 'browsercore.unlockRequests';
const UNLOCK_APPROVALS_KEY = 'browsercore.unlockApprovals';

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

const DOMAIN_RE = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

function normalizeDomain(d) {
  let x = String(d || '').trim().toLowerCase();
  if (!x) return '';
  try {
    if (x.includes('://')) x = new URL(x).hostname;
  } catch (e) {}
  x = x
    .replace(/^www\./, '')
    .replace(/^\*\./, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .replace(/\.$/, '');
  if (x.startsWith('*.')) x = x.slice(2);
  // 無効ドメイン（`example.com`, `social.example` など実体のない入力を含むユーザー誤入力は除外しませんが、
  // `drive.google.`, `www.google.co`, `www.google.com` は `drive.google`, `google.co`, `google.com` に正規化します）
  if (!DOMAIN_RE.test(x) && !x.endsWith('.onion')) return '';
  return x;
}

function unique(list) {
  return Array.from(new Set(list.filter(Boolean)));
}

function asDomainList(v) {
  return Array.isArray(v) ? v.map(normalizeDomain).filter(Boolean) : [];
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

// ---- ワーク制限 ----

function pad2(n) { return String(n).padStart(2, '0'); }

function zonedNowParts(timeZone) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone || 'Asia/Tokyo',
      hour12: false,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit'
    }).formatToParts(new Date());

    const map = {};
    for (const p of parts) map[p.type] = p.value;
    const dayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return {
      day: dayMap[map.weekday] ?? new Date().getDay(),
      minutes: (parseInt(map.hour || '0', 10) % 24) * 60 + parseInt(map.minute || '0', 10)
    };
  } catch (e) {
    const d = new Date();
    return { day: d.getDay(), minutes: d.getHours() * 60 + d.getMinutes() };
  }
}

function parseTime(s) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '').trim());
  if (!m) return null;
  const h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function isWorkRestrictionActive(workRestriction) {
  if (!workRestriction || !workRestriction.enabled) return false;
  const days = Array.isArray(workRestriction.days) ? workRestriction.days : [1, 2, 3, 4, 5];
  const start = parseTime(workRestriction.startTime) ?? 9 * 60;
  const end = parseTime(workRestriction.endTime) ?? 16 * 60;
  const now = zonedNowParts(workRestriction.timezone);

  if (!days.includes(now.day)) return false;

  // 日跨ぎ対応
  if (end <= start) return now.minutes >= start || now.minutes < end;
  return now.minutes >= start && now.minutes < end;
}

// ---- 先生認証 ----

async function verifyTeacher(credentials) {
  const managed = await readManaged();
  const policy = await readSchoolPolicy(managed);
  const auth = policy.teacherAuth || {};
  const password = String(credentials && (credentials.password || credentials.teacherPassword || credentials.pin) || '');
  const id = String(credentials && (credentials.id || credentials.teacherId || credentials.teacher) || '');

  if (!password) return false;

  // 先生共通パスワード。安全な運用では chrome.storage.managed の teacherSharedPassword を使用。
  const shared =
    managed.teacherSharedPassword ??
    managed.teacherPin ??
    auth.teacherSharedPassword ??
    auth.sharedPassword ??
    (auth.sharedPasswordManagedKey ? managed[auth.sharedPasswordManagedKey] : undefined) ??
    (auth.teacherSharedPasswordManagedKey ? managed[auth.teacherSharedPasswordManagedKey] : undefined);

  if (shared && password === String(shared)) return true;

  const teachers = Array.isArray(managed.teachers) ? managed.teachers : (Array.isArray(auth.teachers) ? auth.teachers : []);
  for (const t of teachers) {
    const role = String(t.role || 'teacher');
    if (role !== 'teacher' && role !== 'admin') continue;
    const tid = String(t.id || t.teacherId || t.name || '');
    if (tid && id && tid !== id) continue;
    const key = t.passwordManagedKey;
    const pw = key ? managed[key] : (t.password ?? t.teacherPassword ?? t.pin);
    if (pw && password === String(pw)) return true;
  }

  return false;
}

// ---- リクエスト解除 ----

async function readUnlockRequests() {
  const data = await chrome.storage.local.get(UNLOCK_REQUESTS_KEY);
  return Array.isArray(data[UNLOCK_REQUESTS_KEY]) ? data[UNLOCK_REQUESTS_KEY] : [];
}

async function writeUnlockRequests(list) {
  await chrome.storage.local.set({ [UNLOCK_REQUESTS_KEY]: list });
}

async function readUnlockApprovals() {
  const data = await chrome.storage.local.get(UNLOCK_APPROVALS_KEY);
  const a = data[UNLOCK_APPROVALS_KEY];
  return Array.isArray(a) ? a : [];
}

async function writeUnlockApprovals(list) {
  await chrome.storage.local.set({ [UNLOCK_APPROVALS_KEY]: list });
}

async function addUnlockRequest(payload) {
  const domain = normalizeDomain(payload && payload.domain);
  if (!domain) return { ok: false, error: 'invalid_domain' };
  const kind = payload && payload.kind === 'unblock' ? 'unblock' : 'allow';
  const reason = String(payload && payload.reason || '').slice(0, 500);
  const req = {
    id: uid(),
    kind,
    domain,
    reason,
    status: 'pending',
    requestedAt: Date.now(),
    requestedBy: String(payload && payload.requestedBy || 'student').slice(0, 100)
  };
  const list = await readUnlockRequests();
  await writeUnlockRequests([req, ...list].slice(0, 200));
  return { ok: true, request: req };
}

async function approveUnlockRequest(id, credentials) {
  if (!await verifyTeacher(credentials)) return { ok: false, error: 'teacher_auth_failed' };
  const list = await readUnlockRequests();
  const req = list.find((r) => r.id === id);
  if (!req) return { ok: false, error: 'not_found' };

  const next = list.map((r) => (r.id === id ? { ...r, status: 'approved', approvedAt: Date.now() } : r));
  await writeUnlockRequests(next);

  const approvals = await readUnlockApprovals();
  await writeUnlockApprovals([...approvals, { ...req, status: 'approved', approvedAt: Date.now() }]);
  await applyAccessRules();
  return { ok: true };
}

async function rejectUnlockRequest(id, credentials) {
  if (!await verifyTeacher(credentials)) return { ok: false, error: 'teacher_auth_failed' };
  const list = await readUnlockRequests();
  const next = list.map((r) => (r.id === id ? { ...r, status: 'rejected', rejectedAt: Date.now() } : r));
  await writeUnlockRequests(next);
  return { ok: true };
}

// ---- 適用 ----

async function applyAccessRules() {
  if (!chrome.declarativeNetRequest) return;

  const data = await chrome.storage.sync.get(SETTINGS_KEY);
  const s = (data && data[SETTINGS_KEY]) || {};
  const managed = await readManaged();
  const policy = await readSchoolPolicy(managed);

  const approvals = await readUnlockApprovals();
  const approvedUnblock = unique(approvals.filter((a) => a.kind === 'unblock' && a.status === 'approved').map((a) => normalizeDomain(a.domain)));
  const approvedAllow = unique(approvals.filter((a) => a.kind === 'allow' && a.status === 'approved').map((a) => normalizeDomain(a.domain)));

  const restrictionMode = policy.restrictionMode || (policy.allowlistOnly ? 'strict' : 'balanced');
  const workActive = isWorkRestrictionActive(policy.workRestriction || {});
  const effectiveMode = workActive ? 'strict' : restrictionMode;

  // 学校モードは拡張機能内で無効化不可。GitHub/管理者ポリシーが正。
  const schoolMode = true;
  const allowlistOnly = effectiveMode === 'strict';

  const blockedDomains = unique([
    ...asDomainList(policy.blockedDomains),
    ...asDomainList(managed.blockedDomains)
  ]).filter((d) => !approvedUnblock.includes(d));

  const allowedDomains = unique([
    ...asDomainList(policy.allowedDomains),
    ...asDomainList(managed.allowedDomains),
    ...approvedAllow,
    ...DEFAULT_ALLOWED_DOMAINS
  ]);

  // 生徒側 school fields は読みません。chrome.storage.sync の blockedDomains/allowedDomains は無視します。
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existing.map((r) => r.id);
  const addRules = [];

  if (schoolMode) {
    if (allowlistOnly) {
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

    // 明示ブロックは許可より強い。ただし先生承認済み解除は除外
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

// ---- イベント ----

chrome.runtime.onStartup.addListener(() => { applyAccessRules(); });

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'browsercore-apply-access') applyAccessRules();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'managed') applyAccessRules();
  if (area === 'local' && (changes[UNLOCK_REQUESTS_KEY] || changes[UNLOCK_APPROVALS_KEY])) applyAccessRules();
  if (area === 'sync' && changes[SETTINGS_KEY]) {
    // 生徒側 school fields は無視するが、変更時も再適用して一貫性を保つ
    applyAccessRules();
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const type = message && message.type;

  if (type === 'BROWSERCORE_TEACHER_VERIFY') {
    verifyTeacher(message.credentials || {}).then((ok) => sendResponse({ ok }));
    return true;
  }

  if (type === 'BROWSERCORE_REQUEST_UNLOCK') {
    addUnlockRequest(message.payload || {}).then(sendResponse);
    return true;
  }

  if (type === 'BROWSERCORE_GET_UNLOCK_REQUESTS') {
    readUnlockRequests().then((requests) => sendResponse({ ok: true, requests }));
    return true;
  }

  if (type === 'BROWSERCORE_TEACHER_APPROVE_REQUEST') {
    approveUnlockRequest(message.id, message.credentials || {}).then(sendResponse);
    return true;
  }

  if (type === 'BROWSERCORE_TEACHER_REJECT_REQUEST') {
    rejectUnlockRequest(message.id, message.credentials || {}).then(sendResponse);
    return true;
  }

  if (type === 'BROWSERCORE_APPLY_ACCESS_RULES') {
    applyAccessRules().then(() => sendResponse({ ok: true })).catch(() => sendResponse({ ok: false }));
    return true;
  }

  return false;
});

applyAccessRules();
