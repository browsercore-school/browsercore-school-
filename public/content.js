// BrowserCore — コンテンツスクリプト（JavaScript）
// 外部送信は行いません。ページのメタデータ取得要求に応答します。

'use strict';

function getPageMetadata() {
  return {
    title: document.title || '',
    url: location.href,
    canonical: (document.querySelector('link[rel="canonical"]') || {}).href || '',
    description: (document.querySelector('meta[name="description"]') || {}).content || '',
    ogTitle: (document.querySelector('meta[property="og:title"]') || {}).content || '',
    ogImage: (document.querySelector('meta[property="og:image"]') || {}).content || '',
    language: document.documentElement.lang || ''
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message && message.type === 'BROWSERCORE_GET_PAGE_METADATA') {
    sendResponse(getPageMetadata());
  }
  return false;
});

document.documentElement.setAttribute('data-browsercore', 'ready');
