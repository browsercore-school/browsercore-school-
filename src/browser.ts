// ブラウザAPIの薄いラッパー。Manifest V3 の Chrome/Edge を対象にします。

export async function getActiveTab(): Promise<chrome.tabs.Tab | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab ?? null;
}

export async function listTabs(): Promise<chrome.tabs.Tab[]> {
  return chrome.tabs.query({});
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // フォールバック: 一時的な textarea を使ってコピーを試みます。
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

const TRACKING_PARAMS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id',
  'fbclid', 'gclid', 'gclsrc', 'dclid', 'msclkid', 'mc_cid', 'mc_eid',
  'igshid', 'ref', 'ref_src', '_hsenc', '_hsmi', 'yclid', 'wbraid', 'gbraid', 'spm',
];

export function cleanUrl(u: string): string {
  try {
    const x = new URL(u);
    for (const p of TRACKING_PARAMS) x.searchParams.delete(p);
    x.hash = '';
    return x.toString();
  } catch {
    return u;
  }
}

export function markdownLink(title: string, url: string): string {
  const t = title.replace(/\s+/g, ' ').trim() || url;
  return `[${t}](${url})`;
}

export function openDashboard(): void {
  chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
}

export async function openSidePanel(): Promise<void> {
  const tab = await getActiveTab();
  // sidePanel API が利用可能な環境でのみ動作します。
  const sp = (chrome as unknown as { sidePanel?: { open: (opts: { windowId?: number }) => Promise<void> } }).sidePanel;
  if (sp && tab && typeof tab.windowId === 'number') {
    await sp.open({ windowId: tab.windowId });
  }
}
