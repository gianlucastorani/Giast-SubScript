(() => {
  'use strict';

  const POST_ACTIONS_ID = 'giast-subscript-post-actions';
  const POST_DOWNLOAD_BTN_ID = 'giast-subscript-post-btn';
  const POST_COPY_BTN_ID = 'giast-subscript-post-copy-btn';
  const CARD_ACTIONS_CLASS = 'giast-subscript-card-actions';
  const CARD_DOWNLOAD_BTN_CLASS = 'giast-subscript-card-btn';
  const CARD_COPY_BTN_CLASS = 'giast-subscript-card-copy-btn';
  const TOAST_ID = 'giast-subscript-toast';
  const STYLE_ID = 'giast-subscript-style';
  const STORAGE_KEY_TIMESTAMPS = 'includeTimestamps';

  const COPY_ICON_SVG =
    '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5"></rect><path d="M10.5 5.5V3.5A1.5 1.5 0 0 0 9 2H3.5A1.5 1.5 0 0 0 2 3.5V9a1.5 1.5 0 0 0 1.5 1.5h2"></path></svg>';

  const DOWNLOAD_ICON_SVG =
    '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.5v7.5"></path><path d="M4.8 7.2 8 10.5l3.2-3.3"></path><path d="M3 13.2h10"></path></svg>';

  const TIMESTAMP_ONLY_REGEX = /^\[?\(?\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d+)?\)?\]?$/;
  const LEADING_TIMESTAMP_CAPTURE_REGEX = /^\s*\[?\(?(\d{1,2}:\d{2}(?::\d{2})?)\)?\]?(?:\s*[-–—|·•:]\s*|\s+)/;
  const SPEAKER_WITH_TIMESTAMP_REGEX = /^([A-ZÀ-ÖØ-Ýa-zà-öø-ÿ0-9 _.'-]{1,45}?)\s+\[?\(?(\d{1,2}:\d{2}(?::\d{2})?)\)?\]?\s*:?\s+/;
  const DURATION_BADGE_REGEX = /^(?:\d{1,2}:\d{2}(?::\d{2})?|\d+\s*(?:min|mins|m|hr|hrs|h|sec|s))$/i;
  const DEDICATED_MEDIA_PATH_REGEX = /\/(dirette|diretta|live|podcast|podcasts|video|videos)(\/|$)/i;
  const LIST_VIEW_PATH_REGEX = /\/(dirette|diretta|live|podcast|podcasts|video|videos|archive|s)(\/|$)/i;

  const TRANSCRIPT_LABELS = new Set([
    'transcript',
    'trascrizione',
    'transcripts',
    'read transcript',
    'show transcript',
    'view transcript',
    'full transcript',
    'mostra trascrizione',
    'leggi trascrizione'
  ]);

  const EXPAND_LABELS = [
    'read full transcript',
    'show full transcript',
    'view full transcript',
    'expand transcript',
    'show more',
    'read more',
    'mostra tutto',
    'leggi tutto',
    'espandi'
  ];

  let lastHref = location.href;
  let debounceTimer = null;
  let observerStarted = false;
  let includeTimestampsPref = false;

  // Cache in-memory per evitare doppie fetch quando si clicca "Copia" e poi "Scarica" (o si cambia l'opzione timestamp)
  const postDataCache = new Map();

  // ============================================================================
  // PREFERENZE UTENTE (chrome.storage.local)
  // ============================================================================

  function initSettingsSync() {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) return;

    chrome.storage.local.get({ [STORAGE_KEY_TIMESTAMPS]: false }, (res) => {
      includeTimestampsPref = Boolean(res?.[STORAGE_KEY_TIMESTAMPS]);
    });

    chrome.storage.onChanged?.addListener((changes, area) => {
      if (area === 'local' && changes[STORAGE_KEY_TIMESTAMPS]) {
        includeTimestampsPref = Boolean(changes[STORAGE_KEY_TIMESTAMPS].newValue);
      }
    });
  }

  function getIncludeTimestampsSetting() {
    return new Promise((resolve) => {
      if (typeof chrome === 'undefined' || !chrome.storage?.local) {
        resolve(includeTimestampsPref);
        return;
      }
      chrome.storage.local.get({ [STORAGE_KEY_TIMESTAMPS]: false }, (res) => {
        includeTimestampsPref = Boolean(res?.[STORAGE_KEY_TIMESTAMPS]);
        resolve(includeTimestampsPref);
      });
    });
  }

  // ============================================================================
  // RILEVAMENTO SUBSTACK (ANCHE SU DOMINI PERSONALIZZATI)
  // ============================================================================

  function isSubstackPage() {
    const host = location.hostname.toLowerCase();
    if (host === 'substack.com' || host.endsWith('.substack.com')) {
      return true;
    }

    // Rileva newsletter Substack ospitate su dominio personalizzato (es. newsletter.nomesito.it)
    return Boolean(
      document.querySelector(
        'link[href*="substackcdn.com"], ' +
        'script[src*="substackcdn.com"], ' +
        'img[src*="substackcdn.com"], ' +
        'img[srcset*="substackcdn.com"], ' +
        'meta[content*="substack.com"], ' +
        'meta[name="generator"][content*="Substack" i], ' +
        'a[href*="substack.com/sign-in"], ' +
        'a[href*="substack.com/app"], ' +
        '.substack-video-embed, ' +
        '[data-substack-embed]'
      )
    );
  }

  function isSinglePostPage() {
    return /\/p\/[^/?#]+/.test(location.pathname);
  }

  function isDedicatedMediaListPage() {
    return !isSinglePostPage() && DEDICATED_MEDIA_PATH_REGEX.test(location.pathname);
  }

  function isArchiveOrFeedPage() {
    if (isSinglePostPage()) return false;
    if (LIST_VIEW_PATH_REGEX.test(location.pathname)) return true;
    return location.pathname === '/' || location.pathname.startsWith('/@');
  }

  // ============================================================================
  // STILI UI & NOTIFICA TOAST
  // ============================================================================

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;

    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #${POST_ACTIONS_ID} {
        display: inline-flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        margin: 8px 0 8px 8px;
        flex-shrink: 0;
        z-index: 50;
      }
      #${POST_ACTIONS_ID}[data-placement="title"] {
        display: flex;
        margin: 10px 0 8px 0;
      }

      #${POST_DOWNLOAD_BTN_ID},
      #${POST_COPY_BTN_ID} {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 7px 13px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        font-size: 12.5px;
        font-weight: 600;
        line-height: 1.2;
        border-radius: 999px;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
        transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, transform 0.1s ease, opacity 0.15s ease;
      }

      #${POST_DOWNLOAD_BTN_ID} {
        color: #ffffff;
        background-color: #ff6719;
        border: 1px solid #e85a10;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14);
      }
      #${POST_DOWNLOAD_BTN_ID}:hover:not(:disabled) {
        background-color: #e85a10;
        transform: translateY(-1px);
      }

      #${POST_COPY_BTN_ID} {
        color: #ff6719;
        background-color: rgba(255, 103, 25, 0.10);
        border: 1px solid rgba(255, 103, 25, 0.42);
      }
      #${POST_COPY_BTN_ID}:hover:not(:disabled) {
        background-color: rgba(255, 103, 25, 0.18);
        border-color: #ff6719;
        transform: translateY(-1px);
      }
      #${POST_COPY_BTN_ID}[data-state="copied"] {
        color: #15803d;
        background-color: rgba(21, 128, 61, 0.13);
        border-color: rgba(21, 128, 61, 0.45);
      }

      #${POST_DOWNLOAD_BTN_ID}:disabled,
      #${POST_COPY_BTN_ID}:disabled {
        opacity: 0.78;
        cursor: wait;
        transform: none;
      }

      .${CARD_ACTIONS_CLASS} {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 8px;
        position: relative;
        z-index: 5;
      }

      .${CARD_DOWNLOAD_BTN_CLASS},
      .${CARD_COPY_BTN_CLASS} {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 10px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        font-size: 11.5px;
        font-weight: 600;
        line-height: 1.25;
        border-radius: 999px;
        cursor: pointer;
        white-space: nowrap;
        transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
      }

      .${CARD_DOWNLOAD_BTN_CLASS} {
        color: #ff6719;
        background-color: rgba(255, 103, 25, 0.10);
        border: 1px solid rgba(255, 103, 25, 0.38);
      }
      .${CARD_DOWNLOAD_BTN_CLASS}:hover:not(:disabled) {
        background-color: #ff6719;
        border-color: #ff6719;
        color: #ffffff;
      }

      .${CARD_COPY_BTN_CLASS} {
        color: #64748b;
        background-color: rgba(100, 116, 139, 0.10);
        border: 1px solid rgba(100, 116, 139, 0.32);
      }
      .${CARD_COPY_BTN_CLASS}:hover:not(:disabled) {
        color: #ff6719;
        border-color: rgba(255, 103, 25, 0.5);
        background-color: rgba(255, 103, 25, 0.10);
      }

      .${CARD_DOWNLOAD_BTN_CLASS}:disabled,
      .${CARD_COPY_BTN_CLASS}:disabled {
        cursor: default;
      }

      .${CARD_DOWNLOAD_BTN_CLASS}[data-state="loading"],
      .${CARD_COPY_BTN_CLASS}[data-state="loading"] {
        color: #d97706;
        border-color: rgba(217, 119, 6, 0.45);
        background-color: rgba(217, 119, 6, 0.10);
        cursor: wait;
      }
      .${CARD_DOWNLOAD_BTN_CLASS}[data-state="success"],
      .${CARD_COPY_BTN_CLASS}[data-state="success"] {
        color: #15803d;
        border-color: rgba(21, 128, 61, 0.45);
        background-color: rgba(21, 128, 61, 0.12);
      }
      .${CARD_DOWNLOAD_BTN_CLASS}[data-state="empty"],
      .${CARD_COPY_BTN_CLASS}[data-state="empty"] {
        color: #6b7280;
        border-color: rgba(107, 114, 128, 0.4);
        background-color: rgba(107, 114, 128, 0.10);
      }

      #${TOAST_ID} {
        position: fixed;
        right: 18px;
        bottom: 18px;
        padding: 10px 15px;
        background-color: #181a20;
        color: #f3f4f6;
        border: 1px solid #ff6719;
        border-radius: 10px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 12.5px;
        font-weight: 600;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.28);
        z-index: 2147483647;
        transition: opacity 0.2s ease;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  let toastTimer = null;
  function showToast(message, durationMs = 2800) {
    injectStyles();
    let toast = document.getElementById(TOAST_ID);
    if (!toast) {
      toast = document.createElement('div');
      toast.id = TOAST_ID;
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.style.opacity = '1';

    if (toastTimer) clearTimeout(toastTimer);
    if (durationMs > 0) {
      toastTimer = setTimeout(() => {
        if (toast.isConnected) toast.remove();
      }, durationMs);
    }
  }

  // ============================================================================
  // UTILITY GENERALI: CLIPBOARD, DOWNLOAD .MD, TIMESTAMP & METADATI
  // ============================================================================

  function isOurExtensionElement(el) {
    if (!el) return false;
    if (
      el.id === POST_ACTIONS_ID ||
      el.id === POST_DOWNLOAD_BTN_ID ||
      el.id === POST_COPY_BTN_ID ||
      el.id === TOAST_ID
    ) {
      return true;
    }
    if (
      el.classList?.contains(CARD_ACTIONS_CLASS) ||
      el.classList?.contains(CARD_DOWNLOAD_BTN_CLASS) ||
      el.classList?.contains(CARD_COPY_BTN_CLASS)
    ) {
      return true;
    }
    return false;
  }

  function normalizeLabel(el) {
    if (!el) return '';
    return (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function sanitizeFilename(name) {
    const cleaned = (name || '')
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/[. ]+$/g, '')
      .trim();

    return (cleaned || 'Substack_Transcript').slice(0, 180);
  }

  function formatSpeakerName(rawSpeaker) {
    const clean = String(rawSpeaker || '').replace(/:$/, '').trim();
    const match = /^SPEAKER_0*(\d+)$/i.exec(clean);
    if (match) {
      return `Speaker ${Number(match[1]) + 1}`;
    }
    return clean;
  }

  /**
   * Normalizza una stringa timestamp (es. "2:05" -> "02:05", "01:02:05.300" -> "01:02:05").
   */
  function normalizeTimestampString(rawTs) {
    if (!rawTs) return '';
    const cleaned = String(rawTs)
      .replace(/^[\s[(]+|[\s\])]+$/g, '')
      .replace(/[.,]\d+$/, '')
      .trim();

    const parts = cleaned.split(':').map((p) => p.trim());
    if (parts.some((p) => !/^\d+$/.test(p))) return '';

    if (parts.length === 2) {
      const mm = parts[0].padStart(2, '0');
      const ss = parts[1].padStart(2, '0');
      return `${mm}:${ss}`;
    }

    if (parts.length === 3) {
      const hh = Number(parts[0]);
      const mm = parts[1].padStart(2, '0');
      const ss = parts[2].padStart(2, '0');
      if (hh === 0) {
        return `${mm}:${ss}`;
      }
      return `${String(hh).padStart(2, '0')}:${mm}:${ss}`;
    }

    return '';
  }

  /**
   * Converte secondi in stringa timestamp "MM:SS" o "HH:MM:SS".
   */
  function secondsToTimestamp(secondsValue) {
    if (typeof secondsValue !== 'number' || !Number.isFinite(secondsValue) || secondsValue < 0) {
      return '';
    }
    const totalSec = Math.floor(secondsValue);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;

    const mm = String(mins).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');
    if (hrs > 0) {
      return `${String(hrs).padStart(2, '0')}:${mm}:${ss}`;
    }
    return `${mm}:${ss}`;
  }

  function formatIsoDate(rawDate) {
    if (!rawDate) return '';
    const trimmed = String(rawDate).trim();
    const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
    if (isoMatch) return isoMatch[1];

    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, '0');
      const d = String(parsed.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    return trimmed;
  }

  function cleanCanonicalUrl(rawUrl) {
    if (!rawUrl) return '';
    try {
      const u = new URL(rawUrl, location.href);
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'r', 'triedRedirect'].forEach((p) =>
        u.searchParams.delete(p)
      );
      return u.href;
    } catch (_) {
      return String(rawUrl).trim();
    }
  }

  /**
   * Copia testo negli appunti con fallback compatibile anche dopo chiamate async fetch().
   */
  async function copyTextToClipboard(text) {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {
        // Fallback su execCommand se il transient user activation è scaduto dopo una fetch lunga
      }
    }

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();

    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (_) {
      copied = false;
    } finally {
      textarea.remove();
    }
    return copied;
  }

  /**
   * Scarica il file .md formattato in Markdown.
   */
  function triggerMarkdownDownload(title, markdownContent) {
    const safeTitle = title || 'Substack Transcript';
    const filename = `${sanitizeFilename(safeTitle)}.md`;

    const blob = new Blob([markdownContent], { type: 'text/markdown;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();

    setTimeout(() => {
      link.remove();
      URL.revokeObjectURL(blobUrl);
    }, 1000);
  }

  // ============================================================================
  // ESTRAZIONE METADATI DEL POST & COSTRUZIONE DOCUMENTO MARKDOWN (.MD)
  // ============================================================================

  function parseJsonLdMetadata(doc) {
    const result = { title: '', author: '', date: '' };
    if (!doc) return result;

    const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
    for (const script of scripts) {
      try {
        const parsed = JSON.parse(script.textContent || '');
        const items = Array.isArray(parsed) ? parsed : [parsed];

        for (const item of items) {
          if (!item || typeof item !== 'object') continue;
          if (!result.title && typeof item.headline === 'string') {
            result.title = item.headline.trim();
          }
          if (!result.date && typeof item.datePublished === 'string') {
            result.date = item.datePublished.trim();
          }
          if (!result.author && item.author) {
            const authors = Array.isArray(item.author) ? item.author : [item.author];
            const names = authors
              .map((a) => (typeof a === 'string' ? a : a?.name || ''))
              .map((n) => n.trim())
              .filter(Boolean);
            if (names.length > 0) {
              result.author = names.join(', ');
            }
          }
        }
      } catch (_) {
        // Ignora blocchi JSON-LD non validi
      }
    }
    return result;
  }

  function extractPostMetadata({
    doc = document,
    preloads = null,
    postJson = null,
    fallbackUrl = location.href,
    fallbackTitle = '',
    cardRoot = null
  }) {
    const ld = parseJsonLdMetadata(doc);
    const postObj = postJson || preloads?.post || null;

    // 1. Titolo
    const domTitleEl =
      doc?.querySelector('h1.post-title') ||
      doc?.querySelector('[data-testid="post-title"]') ||
      doc?.querySelector('article h1');

    const ogTitle = doc?.querySelector('meta[property="og:title"]')?.getAttribute('content') || '';

    const title = (
      (domTitleEl?.textContent || '').trim() ||
      String(postObj?.title || '').trim() ||
      ld.title ||
      ogTitle.trim() ||
      fallbackTitle.trim() ||
      'Substack Transcript'
    );

    // 2. Autore e pubblicazione
    let author = '';
    const bylines = postObj?.publishedBylines;
    if (Array.isArray(bylines) && bylines.length > 0) {
      author = bylines
        .map((b) => String(b?.name || '').trim())
        .filter(Boolean)
        .join(', ');
    }
    if (!author && ld.author) {
      author = ld.author;
    }
    if (!author) {
      const metaAuthor =
        doc?.querySelector('meta[name="author"]')?.getAttribute('content') ||
        doc?.querySelector('meta[property="article:author"]')?.getAttribute('content') ||
        '';
      if (metaAuthor && !/^https?:\/\//i.test(metaAuthor.trim())) {
        author = metaAuthor.trim();
      }
    }
    if (!author && doc) {
      const bylineLink = doc.querySelector(
        '[data-testid*="byline" i] a, [class*="byline" i] a, a[href*="substack.com/@"]'
      );
      if (bylineLink && bylineLink.textContent.trim().length > 1) {
        author = bylineLink.textContent.trim();
      }
    }

    const pubName = (
      String(preloads?.pub?.name || '').trim() ||
      (doc?.querySelector('meta[property="og:site_name"]')?.getAttribute('content') || '').trim()
    );

    if (pubName && author && pubName.toLowerCase() !== author.toLowerCase() && !author.includes(pubName)) {
      author = `${author} (${pubName})`;
    } else if (!author && pubName) {
      author = pubName;
    }

    // 3. Data di pubblicazione
    const rawDate =
      String(postObj?.post_date || '').trim() ||
      ld.date ||
      (doc?.querySelector('meta[property="article:published_time"]')?.getAttribute('content') || '').trim() ||
      (doc?.querySelector('time[datetime]')?.getAttribute('datetime') || '').trim() ||
      (cardRoot?.querySelector('time[datetime]')?.getAttribute('datetime') || '').trim() ||
      (doc?.querySelector('time')?.textContent || '').trim();

    const date = formatIsoDate(rawDate);

    // 4. URL originale canonico
    const canonicalHref =
      String(postObj?.canonical_url || '').trim() ||
      (doc?.querySelector('link[rel="canonical"]')?.getAttribute('href') || '').trim() ||
      fallbackUrl;

    const url = cleanCanonicalUrl(canonicalHref || fallbackUrl);

    return { title, author, date, url };
  }

  /**
   * Formatta i segmenti della trascrizione in paragrafi leggibili (con o senza timestamp).
   */
  function formatSegmentsToMarkdownBody(segments, includeTimestamps = false) {
    if (!Array.isArray(segments) || segments.length === 0) return '';

    const paragraphs = [];
    let currentSpeaker = '';
    let blockTimestamp = '';
    let buffer = '';

    const flushBuffer = () => {
      const trimmed = buffer.trim();
      if (!trimmed) return;

      const tsBadge = includeTimestamps && blockTimestamp ? `[${blockTimestamp}] ` : '';

      if (currentSpeaker) {
        if (tsBadge) {
          paragraphs.push(`**${tsBadge}${currentSpeaker}:**\n${trimmed}`);
        } else {
          paragraphs.push(`**${currentSpeaker}:**\n${trimmed}`);
        }
      } else {
        paragraphs.push(`${tsBadge}${trimmed}`);
      }

      buffer = '';
      blockTimestamp = '';
    };

    for (let i = 0; i < segments.length; i++) {
      const speaker = segments[i].speaker ? formatSpeakerName(segments[i].speaker) : '';
      const segTimestamp = normalizeTimestampString(segments[i].timestamp || '');
      const text = String(segments[i].text || '')
        .replace(/\s+/g, ' ')
        .replace(LEADING_TIMESTAMP_CAPTURE_REGEX, '')
        .trim();

      if (!text) continue;
      if (i > 0 && String(segments[i - 1].text || '').trim() === text) continue;

      if (speaker && speaker !== currentSpeaker) {
        flushBuffer();
        currentSpeaker = speaker;
      }

      if (!buffer && segTimestamp) {
        blockTimestamp = segTimestamp;
      }

      buffer = buffer ? `${buffer} ${text}` : text;

      const endsSentence = /[.!?…»"”]$/.test(text);

      // Con i timestamp attivi manteniamo paragrafi più granulari per facilitare i riferimenti nel video;
      // senza timestamp creiamo paragrafi più distesi e naturali per la lettura/archiviazione.
      const targetMinLen = includeTimestamps ? 140 : 280;
      const singleBlockThreshold = includeTimestamps ? 95 : 180;

      if (endsSentence && (buffer.length >= targetMinLen || text.length >= singleBlockThreshold)) {
        flushBuffer();
      }
    }

    flushBuffer();
    return paragraphs.join('\n\n');
  }

  /**
   * Costruisce il documento Markdown (.md) completo con intestazione strutturata e trascrizione.
   */
  function buildMarkdownDocument(metadata, segments, includeTimestamps = false) {
    const title = (metadata?.title || 'Substack Transcript').trim();
    const body = formatSegmentsToMarkdownBody(segments, includeTimestamps);

    const metaLines = [];
    if (metadata?.author) {
      metaLines.push(`- **Autore:** ${metadata.author}`);
    }
    if (metadata?.date) {
      metaLines.push(`- **Data:** ${metadata.date}`);
    }
    if (metadata?.url) {
      metaLines.push(`- **Link:** ${metadata.url}`);
    }

    const headerSection =
      metaLines.length > 0
        ? `# ${title}\n\n${metaLines.join('\n')}\n\n---\n\n`
        : `# ${title}\n\n---\n\n`;

    return `${headerSection}${body.trim()}\n`;
  }

  // ============================================================================
  // ESTRAZIONE SEGMENTI STRUTTURATI DA DOM, JSON/_preloads, VTT/SRT
  // ============================================================================

  function cleanSegmentNode(segmentEl) {
    const clone = segmentEl.cloneNode(true);
    clone
      .querySelectorAll(
        `script, style, svg, #${POST_ACTIONS_ID}, #${POST_DOWNLOAD_BTN_ID}, #${POST_COPY_BTN_ID}, .${CARD_ACTIONS_CLASS}`
      )
      .forEach((n) => n.remove());

    let detectedSpeaker = '';
    let detectedTimestamp = '';

    const descendants = Array.from(clone.querySelectorAll('*'));
    for (const el of descendants) {
      if (!el.isConnected) continue;
      const text = (el.textContent || '').trim();

      if (TIMESTAMP_ONLY_REGEX.test(text)) {
        if (!detectedTimestamp) {
          detectedTimestamp = normalizeTimestampString(text);
        }
        el.remove();
        continue;
      }

      const cls = (typeof el.className === 'string' ? el.className : '').toLowerCase();
      if (
        !detectedSpeaker &&
        el.children.length === 0 &&
        (cls.includes('speaker') || el.getAttribute('data-testid')?.toLowerCase().includes('speaker'))
      ) {
        detectedSpeaker = formatSpeakerName(text);
        el.remove();
      }
    }

    let text = (clone.textContent || '').replace(/\s+/g, ' ').trim();

    const leadingTsMatch = LEADING_TIMESTAMP_CAPTURE_REGEX.exec(text);
    if (leadingTsMatch) {
      if (!detectedTimestamp) {
        detectedTimestamp = normalizeTimestampString(leadingTsMatch[1]);
      }
      text = text.slice(leadingTsMatch[0].length).trim();
    }

    text = text.replace(SPEAKER_WITH_TIMESTAMP_REGEX, (_, speaker, ts) => {
      if (!detectedTimestamp && ts) {
        detectedTimestamp = normalizeTimestampString(ts);
      }
      if (!detectedSpeaker) {
        detectedSpeaker = formatSpeakerName(speaker);
        return '';
      }
      return `${formatSpeakerName(speaker)}: `;
    });

    const secondLeadingTs = LEADING_TIMESTAMP_CAPTURE_REGEX.exec(text);
    if (secondLeadingTs) {
      if (!detectedTimestamp) {
        detectedTimestamp = normalizeTimestampString(secondLeadingTs[1]);
      }
      text = text.slice(secondLeadingTs[0].length).trim();
    }

    return {
      speaker: detectedSpeaker,
      timestamp: detectedTimestamp,
      text
    };
  }

  function parseVttOrSrtToSegments(rawCaptionText) {
    if (!rawCaptionText || typeof rawCaptionText !== 'string') return [];

    const lines = rawCaptionText.replace(/\r\n/g, '\n').split('\n');
    const segments = [];
    let currentCueTimestamp = '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line === 'WEBVTT' || line.startsWith('NOTE ') || line.startsWith('STYLE')) continue;
      if (/^\d+$/.test(line)) continue;

      const timingMatch = /^(\d{1,2}:\d{2}(?::\d{2})?)[.,]\d{2,3}\s*-->\s*\d{1,2}:\d{2}/.exec(line);
      if (timingMatch) {
        currentCueTimestamp = normalizeTimestampString(timingMatch[1]);
        continue;
      }

      const cleanedLine = line
        .replace(/<[^>]+>/g, '')
        .replace(LEADING_TIMESTAMP_CAPTURE_REGEX, '')
        .trim();

      if (cleanedLine) {
        segments.push({
          speaker: '',
          timestamp: currentCueTimestamp,
          text: cleanedLine
        });
        currentCueTimestamp = '';
      }
    }

    return segments;
  }

  function findTranscriptTrigger(root = document) {
    const candidates = root.querySelectorAll('button, [role="tab"], [role="button"], a');

    for (const el of candidates) {
      if (isOurExtensionElement(el)) continue;
      const label = normalizeLabel(el);
      if (TRANSCRIPT_LABELS.has(label)) return el;

      const ariaLabel = (el.getAttribute('aria-label') || '').trim().toLowerCase();
      if (TRANSCRIPT_LABELS.has(ariaLabel)) return el;
    }
    return null;
  }

  function findTranscriptContainer(root = document) {
    const doc = root.ownerDocument || root;

    const trigger = findTranscriptTrigger(root);
    if (trigger) {
      const controlsId = trigger.getAttribute('aria-controls');
      if (controlsId && typeof doc.getElementById === 'function') {
        const controlledPanel = doc.getElementById(controlsId);
        if (controlledPanel && controlledPanel.textContent.trim().length > 20) {
          return controlledPanel;
        }
      }
    }

    const explicitCandidates = root.querySelectorAll(
      '[data-testid*="transcript" i], ' +
      '[role="tabpanel"][aria-label*="transcript" i], ' +
      '[class*="transcriptContainer" i], ' +
      '[class*="transcript-container" i], ' +
      '[class*="transcriptBody" i], ' +
      '[class*="transcriptList" i], ' +
      '[class*="transcript" i]'
    );

    for (const el of explicitCandidates) {
      if (isOurExtensionElement(el)) continue;
      if (el.tagName === 'BUTTON' || el.getAttribute('role') === 'tab') continue;
      if ((el.textContent || '').trim().length > 40) {
        return el;
      }
    }

    const searchRoot = root.body || root;
    if (!searchRoot) return null;

    const timestampNodes = [];
    const walker = doc.createTreeWalker(searchRoot, NodeFilter.SHOW_ELEMENT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.children.length === 0) {
        const txt = (node.textContent || '').trim();
        if (TIMESTAMP_ONLY_REGEX.test(txt)) {
          timestampNodes.push(node);
        }
      }
    }

    if (timestampNodes.length >= 3) {
      const ancestorCounts = new Map();
      for (const tsNode of timestampNodes) {
        let parent = tsNode.parentElement;
        let depth = 0;
        while (parent && parent !== searchRoot && depth < 6) {
          ancestorCounts.set(parent, (ancestorCounts.get(parent) || 0) + 1);
          parent = parent.parentElement;
          depth++;
        }
      }

      let bestContainer = null;
      let bestCount = 0;
      for (const [ancestor, count] of ancestorCounts.entries()) {
        if (count >= Math.max(3, Math.floor(timestampNodes.length * 0.7))) {
          if (!bestContainer || bestContainer.contains(ancestor)) {
            bestContainer = ancestor;
            bestCount = count;
          }
        }
      }

      if (bestContainer && bestCount >= 3) {
        return bestContainer;
      }
    }

    return null;
  }

  function extractTranscriptSegmentsFromDOM(root = document) {
    const container = findTranscriptContainer(root);
    if (!container) return [];

    const segments = [];

    const timestampEls = Array.from(container.querySelectorAll('*')).filter(
      (el) => el.children.length === 0 && TIMESTAMP_ONLY_REGEX.test((el.textContent || '').trim())
    );

    if (timestampEls.length > 0) {
      const seenRows = new Set();

      for (const tsEl of timestampEls) {
        let row = tsEl.parentElement;
        while (row && row !== container) {
          const tsInsideRow = Array.from(row.querySelectorAll('*')).filter(
            (n) => n.children.length === 0 && TIMESTAMP_ONLY_REGEX.test((n.textContent || '').trim())
          );
          if (tsInsideRow.length > 1) break;

          const cleanedPreview = (row.textContent || '').replace(TIMESTAMP_ONLY_REGEX, '').trim();
          if (cleanedPreview.length > 0 && row.parentElement === container) break;

          if (
            row.parentElement &&
            row.parentElement !== container &&
            Array.from(row.parentElement.querySelectorAll('*')).filter(
              (n) => n.children.length === 0 && TIMESTAMP_ONLY_REGEX.test((n.textContent || '').trim())
            ).length === 1
          ) {
            row = row.parentElement;
          } else {
            break;
          }
        }

        if (row && row !== container && !seenRows.has(row)) {
          seenRows.add(row);
          const cleaned = cleanSegmentNode(row);
          if (cleaned.text) {
            segments.push(cleaned);
          }
        }
      }
    }

    if (segments.length === 0) {
      const blocks = container.querySelectorAll(
        'p, li, [class*="cue" i], [class*="utterance" i], [class*="line" i]'
      );
      const targets = blocks.length > 0 ? Array.from(blocks) : Array.from(container.children);

      for (const block of targets) {
        if (isOurExtensionElement(block) || block.tagName === 'BUTTON') continue;
        const cleaned = cleanSegmentNode(block);
        if (cleaned.text && !TRANSCRIPT_LABELS.has(cleaned.text.toLowerCase())) {
          segments.push(cleaned);
        }
      }
    }

    return segments;
  }

  function segmentsTotalTextLength(segments) {
    if (!Array.isArray(segments)) return 0;
    let total = 0;
    for (const s of segments) {
      total += (s?.text || '').length;
    }
    return total;
  }

  function parsePreloadsFromHtml(html) {
    if (!html) return null;

    const marker = 'window._preloads';
    const idx = html.indexOf(marker);
    if (idx === -1) return null;

    const slice = html.slice(idx, idx + 2_500_000);
    const jsonParseMatch = /window\._preloads\s*=\s*JSON\.parse\(\s*("(?:\\.|[^"\\])*")\s*\)/.exec(slice);
    if (jsonParseMatch) {
      try {
        const safeOuterLiteral = jsonParseMatch[1].replace(/\\x([0-9A-Fa-f]{2})/g, '\\u00$1');
        const innerJsonString = JSON.parse(safeOuterLiteral);
        return JSON.parse(innerJsonString);
      } catch (_) {
        return null;
      }
    }
    return null;
  }

  /**
   * Rileva se i valori numerici `start` di un array JSON sono espressi in millisecondi anziché secondi.
   */
  function detectStartUnitIsMilliseconds(items) {
    const nums = [];
    for (const it of items) {
      const v = it?.start ?? it?.startTime ?? it?.start_time ?? it?.offset;
      if (typeof v === 'number' && Number.isFinite(v)) {
        if (!Number.isInteger(v)) return false; // Decimali => sicuramente secondi (es. 12.34)
        nums.push(v);
      }
    }
    if (nums.length < 2) return nums[0] > 25000;
    const span = nums[nums.length - 1] - nums[0];
    const avgStep = span / Math.max(1, nums.length - 1);
    return avgStep > 250 || nums[nums.length - 1] > 36000;
  }

  function extractItemTimestamp(item, startIsMs) {
    if (!item || typeof item !== 'object') return '';

    if (typeof item.timestamp === 'string') {
      const norm = normalizeTimestampString(item.timestamp);
      if (norm) return norm;
    }

    if (typeof item.start_ms === 'number') {
      return secondsToTimestamp(item.start_ms / 1000);
    }
    if (typeof item.offset_ms === 'number') {
      return secondsToTimestamp(item.offset_ms / 1000);
    }

    const rawStart = item.start ?? item.startTime ?? item.start_time ?? item.offset;
    if (typeof rawStart === 'number' && Number.isFinite(rawStart)) {
      return secondsToTimestamp(startIsMs ? rawStart / 1000 : rawStart);
    }
    if (typeof rawStart === 'string') {
      return normalizeTimestampString(rawStart);
    }

    return '';
  }

  function parseTranscriptPayloadToSegments(payload) {
    if (!payload) return [];

    if (typeof payload === 'string') {
      const trimmed = payload.trim();
      if (!trimmed) return [];
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          return parseTranscriptPayloadToSegments(JSON.parse(trimmed));
        } catch (_) {
          // Continua come testo o VTT/SRT
        }
      }
      if (trimmed.startsWith('WEBVTT') || /\d{2}:\d{2}[.,]\d{2,3}\s*-->/.test(trimmed)) {
        return parseVttOrSrtToSegments(trimmed);
      }
      if (trimmed.length > 30) {
        return trimmed
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean)
          .map((p) => ({ speaker: '', timestamp: '', text: p }));
      }
      return [];
    }

    if (Array.isArray(payload)) {
      if (payload.length === 0) return [];
      const first = payload[0];
      if (typeof first === 'string') {
        return payload.map((t) => ({ speaker: '', timestamp: '', text: String(t).trim() })).filter((s) => s.text);
      }
      if (first && typeof first === 'object' && ('text' in first || 'sentence' in first || 'word' in first || 'content' in first)) {
        const isMs = detectStartUnitIsMilliseconds(payload);
        return payload
          .map((item) => ({
            speaker: item.speaker || item.speaker_name || item.speaker_label || '',
            timestamp: extractItemTimestamp(item, isMs),
            text: String(item.text ?? item.sentence ?? item.content ?? item.word ?? '').trim()
          }))
          .filter((s) => s.text);
      }
      return [];
    }

    if (typeof payload === 'object') {
      const candidateArrays = [
        payload.utterances,
        payload.segments,
        payload.cues,
        payload.lines,
        payload.sentences,
        payload.transcript,
        payload.transcription,
        payload.captions,
        payload.words
      ];

      for (const arr of candidateArrays) {
        if (arr && arr !== payload) {
          const segs = parseTranscriptPayloadToSegments(arr);
          if (segmentsTotalTextLength(segs) > 20) return segs;
        }
      }

      const rawText = payload.text || payload.full_text;
      if (typeof rawText === 'string' && rawText.trim().length > 30) {
        return parseTranscriptPayloadToSegments(rawText);
      }
    }

    return [];
  }

  function collectTranscriptSourcesFromObject(rootObj) {
    const inlineSegmentsList = [];
    const transcriptUrls = new Set();
    const mediaUploadIds = { video: new Set(), audio: new Set() };
    const visited = new WeakSet();

    function walk(node, keyHint = '', depth = 0) {
      if (!node || depth > 9) return;

      if (typeof node === 'string') {
        const lowerKey = keyHint.toLowerCase();
        const trimmed = node.trim();

        if (
          /^https?:\/\//i.test(trimmed) &&
          (lowerKey.includes('transcript') ||
            lowerKey.includes('caption') ||
            lowerKey.includes('subtitle') ||
            lowerKey.includes('vtt') ||
            /\.(vtt|srt)(\?|$)/i.test(trimmed) ||
            /transcript/i.test(trimmed))
        ) {
          transcriptUrls.add(trimmed);
        } else if (
          (lowerKey === 'transcript' || lowerKey === 'transcript_text' || lowerKey === 'full_transcript') &&
          trimmed.length > 40
        ) {
          const segs = parseTranscriptPayloadToSegments(trimmed);
          if (segmentsTotalTextLength(segs) > 20) inlineSegmentsList.push(segs);
        }
        return;
      }

      if (typeof node !== 'object') return;
      if (visited.has(node)) return;
      visited.add(node);

      if (Array.isArray(node)) {
        const lowerKey = keyHint.toLowerCase();
        if (
          node.length > 0 &&
          (lowerKey.includes('utterance') ||
            lowerKey.includes('transcript') ||
            lowerKey.includes('segment') ||
            lowerKey.includes('caption') ||
            lowerKey.includes('cue'))
        ) {
          const segs = parseTranscriptPayloadToSegments(node);
          if (segmentsTotalTextLength(segs) > 20) inlineSegmentsList.push(segs);
        }
        for (let i = 0; i < Math.min(node.length, 60); i++) {
          walk(node[i], keyHint, depth + 1);
        }
        return;
      }

      const lowerHint = keyHint.toLowerCase();
      if (node.id && (lowerHint.includes('videoupload') || lowerHint === 'video_upload' || node.mux_playback_id)) {
        mediaUploadIds.video.add(String(node.id));
      }
      if (node.id && (lowerHint.includes('podcastupload') || lowerHint === 'podcast_upload')) {
        mediaUploadIds.audio.add(String(node.id));
      }

      if (lowerHint.includes('transcript') || lowerHint.includes('caption')) {
        for (const urlField of ['transcript_url', 'cdn_url', 'signed_url', 'url', 'vtt_url', 'srt_url']) {
          if (typeof node[urlField] === 'string' && /^https?:\/\//i.test(node[urlField])) {
            transcriptUrls.add(node[urlField]);
          }
        }
      }

      for (const [k, v] of Object.entries(node)) {
        walk(v, k, depth + 1);
      }
    }

    walk(rootObj, '', 0);
    return {
      inlineSegments: inlineSegmentsList.find((s) => segmentsTotalTextLength(s) > 20) || [],
      transcriptUrls: Array.from(transcriptUrls),
      videoUploadIds: Array.from(mediaUploadIds.video),
      audioUploadIds: Array.from(mediaUploadIds.audio)
    };
  }

  async function fetchAndParseRemoteTranscriptSegments(url, sameOriginCredentials = false) {
    try {
      const resp = await fetch(url, {
        credentials: sameOriginCredentials ? 'include' : 'omit'
      });
      if (!resp.ok) return [];

      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      const rawText = await resp.text();
      if (!rawText) return [];

      if (contentType.includes('json') || rawText.trim().startsWith('{') || rawText.trim().startsWith('[')) {
        try {
          return parseTranscriptPayloadToSegments(JSON.parse(rawText));
        } catch (_) {
          // Continua come testo/VTT
        }
      }

      return parseTranscriptPayloadToSegments(rawText);
    } catch (_) {
      return [];
    }
  }

  async function resolveSegmentsFromDataObject(dataObj, postOrigin) {
    if (!dataObj) return [];

    const directSegs = parseTranscriptPayloadToSegments(dataObj);
    if (segmentsTotalTextLength(directSegs) > 20) return directSegs;

    const { inlineSegments, transcriptUrls, videoUploadIds, audioUploadIds } =
      collectTranscriptSourcesFromObject(dataObj);

    if (segmentsTotalTextLength(inlineSegments) > 20) return inlineSegments;

    for (const trUrl of transcriptUrls) {
      const isSameOrigin = trUrl.startsWith(postOrigin);
      const segs = await fetchAndParseRemoteTranscriptSegments(trUrl, isSameOrigin);
      if (segmentsTotalTextLength(segs) > 20) return segs;
    }

    const candidateApiEndpoints = [];
    for (const vid of videoUploadIds) {
      candidateApiEndpoints.push(
        `${postOrigin}/api/v1/video/upload/${encodeURIComponent(vid)}/transcription`,
        `${postOrigin}/api/v1/video/upload/${encodeURIComponent(vid)}/transcript`
      );
    }
    for (const aid of audioUploadIds) {
      candidateApiEndpoints.push(
        `${postOrigin}/api/v1/audio/upload/${encodeURIComponent(aid)}/transcription`,
        `${postOrigin}/api/v1/audio/upload/${encodeURIComponent(aid)}/transcript`
      );
    }

    for (const endpoint of candidateApiEndpoints) {
      const segs = await fetchAndParseRemoteTranscriptSegments(endpoint, true);
      if (segmentsTotalTextLength(segs) > 20) return segs;
    }

    return [];
  }

  /**
   * Recupera metadati completi + segmenti strutturati di un post tramite fetch in background (con cache di sessione).
   */
  async function fetchPostTranscriptData(postUrl, fallbackTitle = '', cardRoot = null) {
    const parsedUrl = new URL(postUrl, location.href);
    const cacheKey = `${parsedUrl.origin}${parsedUrl.pathname.replace(/\/+$/, '')}`;

    if (postDataCache.has(cacheKey)) {
      return postDataCache.get(cacheKey);
    }

    const postOrigin = parsedUrl.origin;
    let doc = null;
    let preloads = null;
    let postJson = null;
    let segments = [];

    try {
      const htmlResp = await fetch(parsedUrl.href, { credentials: 'include' });
      if (htmlResp.ok) {
        const html = await htmlResp.text();
        doc = new DOMParser().parseFromString(html, 'text/html');
        preloads = parsePreloadsFromHtml(html);

        // Tentativo A: segmenti presenti nel DOM SSR
        segments = extractTranscriptSegmentsFromDOM(doc);

        // Tentativo B: tracce <track src="..."> sottotitoli
        if (segmentsTotalTextLength(segments) < 20) {
          const tracks = doc.querySelectorAll('track[src]');
          for (const track of tracks) {
            const src = track.getAttribute('src');
            if (src) {
              const trackUrl = new URL(src, parsedUrl.href).href;
              segments = await fetchAndParseRemoteTranscriptSegments(
                trackUrl,
                trackUrl.startsWith(postOrigin)
              );
              if (segmentsTotalTextLength(segments) > 20) break;
            }
          }
        }

        // Tentativo C: JSON incorporato in window._preloads
        if (segmentsTotalTextLength(segments) < 20 && preloads) {
          segments = await resolveSegmentsFromDataObject(preloads, postOrigin);
        }
      }
    } catch (_) {
      // Continua verso il fallback API
    }

    // Tentativo D: endpoint /api/v1/posts/<slug>
    const slugMatch = parsedUrl.pathname.match(/\/p\/([^/?#]+)/);
    if (slugMatch && (segmentsTotalTextLength(segments) < 20 || (!preloads && !doc))) {
      const slug = slugMatch[1];
      try {
        const apiResp = await fetch(`${postOrigin}/api/v1/posts/${encodeURIComponent(slug)}`, {
          credentials: 'include'
        });
        if (apiResp.ok) {
          postJson = await apiResp.json();
          if (segmentsTotalTextLength(segments) < 20) {
            segments = await resolveSegmentsFromDataObject(postJson, postOrigin);
          }
        }
      } catch (_) {
        // Ignora errori secondari
      }
    }

    const metadata = extractPostMetadata({
      doc,
      preloads,
      postJson,
      fallbackUrl: parsedUrl.href,
      fallbackTitle,
      cardRoot
    });

    const result = { metadata, segments };
    if (segmentsTotalTextLength(segments) > 20) {
      postDataCache.set(cacheKey, result);
    }
    return result;
  }

  // ============================================================================
  // MODALITÀ 1: PAGINA SINGOLO POST VIDEO/PODCAST (/p/...)
  // ============================================================================

  function findPostTitleElement(root = document) {
    return (
      root.querySelector('h1.post-title') ||
      root.querySelector('[data-testid="post-title"]') ||
      root.querySelector('article h1') ||
      root.querySelector('main h1') ||
      root.querySelector('h1')
    );
  }

  function hasSinglePostMediaOrTranscript() {
    if (findTranscriptTrigger()) return true;

    const transcriptDom = document.querySelector(
      `[data-testid*="transcript" i], [class*="transcript" i]:not(#${POST_ACTIONS_ID})`
    );
    if (transcriptDom) return true;

    const mediaPlayer = document.querySelector(
      'video, mux-player, ' +
      '[data-testid*="video" i], [class*="videoPlayer" i], ' +
      '[class*="mediaPlayer" i], [class*="podcastPlayer" i], ' +
      '[class*="audioPlayer" i], .substack-video-embed'
    );

    return Boolean(mediaPlayer);
  }

  function simulateClick(element) {
    if (!element) return;
    const eventInit = { bubbles: true, cancelable: true, view: window };
    element.dispatchEvent(new PointerEvent('pointerdown', eventInit));
    element.dispatchEvent(new MouseEvent('mousedown', eventInit));
    element.dispatchEvent(new PointerEvent('pointerup', eventInit));
    element.dispatchEvent(new MouseEvent('mouseup', eventInit));
    element.click();
  }

  function isTriggerActive(trigger) {
    if (!trigger) return false;
    return (
      trigger.getAttribute('aria-selected') === 'true' ||
      trigger.getAttribute('aria-expanded') === 'true' ||
      trigger.getAttribute('data-state') === 'active' ||
      trigger.getAttribute('data-state') === 'open'
    );
  }

  function expandTruncatedTranscriptIfNeeded(root = document) {
    const buttons = root.querySelectorAll('button, [role="button"], a');
    let clicked = false;

    for (const btn of buttons) {
      if (isOurExtensionElement(btn)) continue;
      const text = normalizeLabel(btn);
      if (EXPAND_LABELS.some((lbl) => text === lbl || text.startsWith(lbl))) {
        simulateClick(btn);
        clicked = true;
      }
    }
    return clicked;
  }

  function waitForTranscriptSegmentsInDOM(timeoutMs = 8000) {
    return new Promise((resolve) => {
      let lastLen = 0;
      let stableTicks = 0;
      const startTime = Date.now();

      const check = () => {
        expandTruncatedTranscriptIfNeeded(document);
        const segs = extractTranscriptSegmentsFromDOM(document);
        const len = segmentsTotalTextLength(segs);

        if (len > 30) {
          if (len === lastLen) {
            stableTicks++;
          } else {
            lastLen = len;
            stableTicks = 0;
          }
          if (stableTicks >= 2) {
            cleanup();
            resolve(segs);
            return;
          }
        }

        if (Date.now() - startTime >= timeoutMs) {
          cleanup();
          resolve(segs);
        }
      };

      const intervalId = setInterval(check, 300);
      const tempObserver = new MutationObserver(() => {
        if (lastLen === 0) {
          const segs = extractTranscriptSegmentsFromDOM(document);
          const len = segmentsTotalTextLength(segs);
          if (len > 30) lastLen = len;
        }
      });

      tempObserver.observe(document.body, { childList: true, subtree: true });

      function cleanup() {
        clearInterval(intervalId);
        tempObserver.disconnect();
      }

      check();
    });
  }

  /**
   * Estrae metadati e segmenti dal singolo post aperto (espandendo la scheda Transcript se necessario).
   */
  async function extractSinglePostData() {
    const cacheKey = `${location.origin}${location.pathname.replace(/\/+$/, '')}`;
    if (postDataCache.has(cacheKey)) {
      return postDataCache.get(cacheKey);
    }

    const trigger = findTranscriptTrigger(document);
    let segments = extractTranscriptSegmentsFromDOM(document);

    if (trigger && (!isTriggerActive(trigger) || segmentsTotalTextLength(segments) < 30)) {
      simulateClick(trigger);
      segments = await waitForTranscriptSegmentsInDOM(8000);
    } else if (segmentsTotalTextLength(segments) < 30) {
      expandTruncatedTranscriptIfNeeded(document);
      segments = await waitForTranscriptSegmentsInDOM(3500);
    } else if (expandTruncatedTranscriptIfNeeded(document)) {
      segments = await waitForTranscriptSegmentsInDOM(2500);
    }

    const liveMetadata = extractPostMetadata({
      doc: document,
      fallbackUrl: location.href
    });

    if (segmentsTotalTextLength(segments) < 20) {
      const fallbackData = await fetchPostTranscriptData(location.href, liveMetadata.title);
      if (segmentsTotalTextLength(fallbackData.segments) >= 20) {
        return fallbackData;
      }
    }

    const data = { metadata: liveMetadata, segments };
    if (segmentsTotalTextLength(segments) >= 20) {
      postDataCache.set(cacheKey, data);
    }
    return data;
  }

  async function handleSinglePostAction(event, mode = 'download') {
    event.preventDefault();
    event.stopPropagation();

    const btn = event.currentTarget;
    if (btn.disabled) return;

    const isCopy = mode === 'copy';
    const defaultHtml = isCopy
      ? `${COPY_ICON_SVG}<span>Copia</span>`
      : `${DOWNLOAD_ICON_SVG}<span>Scarica (.md)</span>`;

    btn.disabled = true;
    btn.textContent = isCopy ? 'Copia...' : 'Scaricamento...';

    try {
      const [{ metadata, segments }, includeTimestamps] = await Promise.all([
        extractSinglePostData(),
        getIncludeTimestampsSetting()
      ]);

      if (segmentsTotalTextLength(segments) < 15) {
        btn.textContent = 'Nessuna trascrizione';
        setTimeout(() => {
          if (btn.isConnected) {
            btn.innerHTML = defaultHtml;
            btn.disabled = false;
          }
        }, 2800);
        return;
      }

      const markdownDoc = buildMarkdownDocument(metadata, segments, includeTimestamps);

      if (isCopy) {
        const ok = await copyTextToClipboard(markdownDoc);
        btn.dataset.state = ok ? 'copied' : '';
        btn.textContent = ok ? '✓ Copiato!' : 'Errore copia';
        setTimeout(() => {
          if (btn.isConnected) {
            delete btn.dataset.state;
            btn.innerHTML = defaultHtml;
            btn.disabled = false;
          }
        }, 2000);
      } else {
        triggerMarkdownDownload(metadata.title, markdownDoc);
        btn.textContent = '✓ Scaricato!';
        setTimeout(() => {
          if (btn.isConnected) {
            btn.innerHTML = defaultHtml;
            btn.disabled = false;
          }
        }, 2500);
      }
    } catch (err) {
      console.error('[Giast SubScript] Errore singolo post:', err);
      btn.textContent = 'Nessuna trascrizione';
      setTimeout(() => {
        if (btn.isConnected) {
          delete btn.dataset.state;
          btn.innerHTML = defaultHtml;
          btn.disabled = false;
        }
      }, 2800);
    }
  }

  function ensureSinglePostButtons() {
    const existingGroup = document.getElementById(POST_ACTIONS_ID);
    if (existingGroup && existingGroup.isConnected) return;

    if (!hasSinglePostMediaOrTranscript()) return;

    const transcriptTrigger = findTranscriptTrigger(document);
    const titleEl = findPostTitleElement(document);
    if (!transcriptTrigger && !titleEl) return;

    injectStyles();

    const group = document.createElement('div');
    group.id = POST_ACTIONS_ID;

    const downloadBtn = document.createElement('button');
    downloadBtn.id = POST_DOWNLOAD_BTN_ID;
    downloadBtn.type = 'button';
    downloadBtn.innerHTML = `${DOWNLOAD_ICON_SVG}<span>Scarica (.md)</span>`;
    downloadBtn.title = 'Scarica la trascrizione formattata in Markdown (.md)';
    downloadBtn.addEventListener('click', (e) => handleSinglePostAction(e, 'download'));

    const copyBtn = document.createElement('button');
    copyBtn.id = POST_COPY_BTN_ID;
    copyBtn.type = 'button';
    copyBtn.innerHTML = `${COPY_ICON_SVG}<span>Copia</span>`;
    copyBtn.title = 'Copia la trascrizione negli appunti (pronta per ChatGPT, Claude, Gemini o Obsidian)';
    copyBtn.addEventListener('click', (e) => handleSinglePostAction(e, 'copy'));

    group.appendChild(downloadBtn);
    group.appendChild(copyBtn);

    if (transcriptTrigger && transcriptTrigger.parentElement) {
      group.dataset.placement = 'tab';
      transcriptTrigger.insertAdjacentElement('afterend', group);
      return;
    }

    if (titleEl) {
      group.dataset.placement = 'title';
      titleEl.insertAdjacentElement('afterend', group);
    }
  }

  // ============================================================================
  // MODALITÀ 2: PAGINE ELENCO / ARCHIVIO / DIRETTE (/dirette, /live, /video, /podcast...)
  // ============================================================================

  function getCanonicalPostUrl(anchor) {
    const rawHref = anchor.getAttribute('href');
    if (!rawHref) return null;

    try {
      const url = new URL(rawHref, location.href);
      if (url.origin !== location.origin) return null;
      if (/\/comments\/?$/i.test(url.pathname)) return null;

      const match = url.pathname.match(/^(.*\/p\/[^/?#]+)\/?$/);
      if (!match) return null;

      return `${url.origin}${match[1]}`;
    } catch (_) {
      return null;
    }
  }

  function cardHasMediaIndicator(cardEl) {
    if (
      cardEl.querySelector(
        'video, audio, mux-player, ' +
        '[data-testid*="video" i], [data-testid*="podcast" i], [data-testid*="audio" i], ' +
        '[class*="video" i], [class*="podcast" i], [class*="duration" i], [class*="play" i], ' +
        '[aria-label*="video" i], [aria-label*="play" i], [aria-label*="listen" i], [aria-label*="podcast" i]'
      )
    ) {
      return true;
    }

    const smallLeaves = cardEl.querySelectorAll('span, div, time');
    for (const leaf of smallLeaves) {
      if (leaf.children.length === 0) {
        const txt = (leaf.textContent || '').trim();
        if (txt.length >= 3 && txt.length <= 12 && DURATION_BADGE_REGEX.test(txt)) {
          return true;
        }
      }
    }

    return false;
  }

  function extractCardTitle(cardEl, anchorsForPost) {
    const heading = cardEl.querySelector('h1, h2, h3, h4, [data-testid*="title" i], [class*="title" i]');
    if (heading && heading.textContent.trim().length > 2) {
      return heading.textContent.trim();
    }

    let bestText = '';
    for (const a of anchorsForPost) {
      const t = (a.textContent || '').replace(/\s+/g, ' ').trim();
      if (t.length > bestText.length && !DURATION_BADGE_REGEX.test(t)) {
        bestText = t;
      }
    }
    return bestText || 'Substack Video Transcript';
  }

  async function handleCardActionClick(event, postUrl, cardTitle, cardRoot, mode = 'download') {
    event.preventDefault();
    event.stopPropagation();

    const btn = event.currentTarget;
    if (btn.disabled) return;

    const isCopy = mode === 'copy';
    const defaultHtml = isCopy
      ? `${COPY_ICON_SVG}<span>Copia</span>`
      : `${DOWNLOAD_ICON_SVG}<span>Scarica Trascrizione</span>`;

    btn.disabled = true;
    btn.dataset.state = 'loading';
    btn.textContent = isCopy ? 'Copia...' : 'Scaricamento...';

    try {
      const [{ metadata, segments }, includeTimestamps] = await Promise.all([
        fetchPostTranscriptData(postUrl, cardTitle, cardRoot),
        getIncludeTimestampsSetting()
      ]);

      if (segmentsTotalTextLength(segments) < 15) {
        btn.dataset.state = 'empty';
        btn.textContent = 'Nessuna trascrizione';
        setTimeout(() => {
          if (btn.isConnected) {
            delete btn.dataset.state;
            btn.innerHTML = defaultHtml;
            btn.disabled = false;
          }
        }, 3200);
        return;
      }

      const markdownDoc = buildMarkdownDocument(metadata, segments, includeTimestamps);

      if (isCopy) {
        const ok = await copyTextToClipboard(markdownDoc);
        btn.dataset.state = ok ? 'success' : 'empty';
        btn.textContent = ok ? '✓ Copiato!' : 'Errore copia';
        setTimeout(() => {
          if (btn.isConnected) {
            delete btn.dataset.state;
            btn.innerHTML = defaultHtml;
            btn.disabled = false;
          }
        }, 2000);
      } else {
        triggerMarkdownDownload(metadata.title || cardTitle, markdownDoc);
        btn.dataset.state = 'success';
        btn.textContent = '✓ Scaricato!';
        setTimeout(() => {
          if (btn.isConnected) {
            delete btn.dataset.state;
            btn.innerHTML = defaultHtml;
            btn.disabled = false;
          }
        }, 2800);
      }
    } catch (err) {
      console.error('[Giast SubScript] Errore card elenco:', err);
      btn.dataset.state = 'empty';
      btn.textContent = 'Nessuna trascrizione';
      setTimeout(() => {
        if (btn.isConnected) {
          delete btn.dataset.state;
          btn.innerHTML = defaultHtml;
          btn.disabled = false;
        }
      }, 3200);
    }
  }

  function decorateArchiveVideoCards() {
    if (!isArchiveOrFeedPage()) return;

    const allPostAnchors = Array.from(document.querySelectorAll('a[href*="/p/"]'));
    if (allPostAnchors.length === 0) return;

    const anchorsByPostUrl = new Map();
    for (const a of allPostAnchors) {
      const canonicalUrl = getCanonicalPostUrl(a);
      if (!canonicalUrl) continue;
      if (!anchorsByPostUrl.has(canonicalUrl)) {
        anchorsByPostUrl.set(canonicalUrl, []);
      }
      anchorsByPostUrl.get(canonicalUrl).push(a);
    }

    if (anchorsByPostUrl.size === 0) return;

    const dedicatedMediaSection = isDedicatedMediaListPage();

    for (const [postUrl, postAnchors] of anchorsByPostUrl.entries()) {
      const primaryAnchor =
        postAnchors.find((a) => a.querySelector('h1, h2, h3, h4') || a.closest('h1, h2, h3, h4')) ||
        postAnchors.reduce((best, curr) =>
          (curr.textContent || '').trim().length > (best.textContent || '').trim().length ? curr : best
        );

      let cardRoot = primaryAnchor;
      let parent = primaryAnchor.parentElement;
      let steps = 0;

      while (parent && parent !== document.body && parent.tagName !== 'MAIN' && steps < 8) {
        const linksInParent = parent.querySelectorAll('a[href*="/p/"]');
        let hasOtherPost = false;

        for (const otherLink of linksInParent) {
          const otherCanonical = getCanonicalPostUrl(otherLink);
          if (otherCanonical && otherCanonical !== postUrl) {
            hasOtherPost = true;
            break;
          }
        }

        if (hasOtherPost) break;
        cardRoot = parent;
        parent = parent.parentElement;
        steps++;
      }

      if (!cardRoot || cardRoot === document.body) continue;

      if (
        cardRoot.dataset.giastSubscriptDecorated === '1' ||
        cardRoot.querySelector(`.${CARD_ACTIONS_CLASS}`)
      ) {
        continue;
      }

      if (!dedicatedMediaSection && !cardHasMediaIndicator(cardRoot)) {
        continue;
      }

      injectStyles();

      const cardTitle = extractCardTitle(cardRoot, postAnchors);

      const actionWrap = document.createElement('div');
      actionWrap.className = CARD_ACTIONS_CLASS;

      const downloadBtn = document.createElement('button');
      downloadBtn.type = 'button';
      downloadBtn.className = CARD_DOWNLOAD_BTN_CLASS;
      downloadBtn.innerHTML = `${DOWNLOAD_ICON_SVG}<span>Scarica Trascrizione</span>`;
      downloadBtn.title = `Scarica la trascrizione .md di "${cardTitle}"`;

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = CARD_COPY_BTN_CLASS;
      copyBtn.innerHTML = `${COPY_ICON_SVG}<span>Copia</span>`;
      copyBtn.title = `Copia negli appunti la trascrizione di "${cardTitle}"`;

      for (const evtName of ['pointerdown', 'mousedown', 'mouseup']) {
        downloadBtn.addEventListener(evtName, (e) => e.stopPropagation());
        copyBtn.addEventListener(evtName, (e) => e.stopPropagation());
      }

      downloadBtn.addEventListener('click', (e) =>
        handleCardActionClick(e, postUrl, cardTitle, cardRoot, 'download')
      );
      copyBtn.addEventListener('click', (e) =>
        handleCardActionClick(e, postUrl, cardTitle, cardRoot, 'copy')
      );

      actionWrap.appendChild(downloadBtn);
      actionWrap.appendChild(copyBtn);

      const outerAnchor = primaryAnchor.closest('a') || primaryAnchor;
      const anchorOrHeading = outerAnchor.closest('h1, h2, h3, h4') || outerAnchor;
      if (anchorOrHeading.parentElement) {
        anchorOrHeading.insertAdjacentElement('afterend', actionWrap);
      } else {
        cardRoot.appendChild(actionWrap);
      }

      cardRoot.dataset.giastSubscriptDecorated = '1';
    }
  }

  // ============================================================================
  // MENU CONTESTUALE TASTO DESTRO ("Scarica trascrizione Substack (.md)")
  // ============================================================================

  function initContextMenuListener() {
    if (typeof chrome === 'undefined' || !chrome.runtime?.onMessage) return;

    chrome.runtime.onMessage.addListener((msg) => {
      if (msg?.type !== 'GIAST_CONTEXT_MENU_DOWNLOAD') return;

      (async () => {
        showToast('⏳ Estrazione trascrizione Substack in corso...', 0);
        try {
          const includeTimestamps = await getIncludeTimestampsSetting();
          let targetLink = '';

          if (msg.linkUrl && /\/p\/[^/?#]+/.test(msg.linkUrl)) {
            targetLink = msg.linkUrl;
          }

          let data;
          if (targetLink) {
            data = await fetchPostTranscriptData(targetLink);
          } else if (isSinglePostPage() || hasSinglePostMediaOrTranscript()) {
            data = await extractSinglePostData();
          } else {
            showToast('⚠️ Apri un post video Substack o clicca col destro sul link di un episodio.', 3500);
            return;
          }

          if (!data || segmentsTotalTextLength(data.segments) < 15) {
            showToast('⚠️ Nessuna trascrizione trovata per questo contenuto.', 3200);
            return;
          }

          const markdownDoc = buildMarkdownDocument(data.metadata, data.segments, includeTimestamps);
          triggerMarkdownDownload(data.metadata.title, markdownDoc);
          showToast('✅ Trascrizione scaricata (.md)!', 2600);
        } catch (err) {
          console.error('[Giast SubScript] Errore menu contestuale:', err);
          showToast('⚠️ Impossibile estrarre la trascrizione da questa pagina.', 3200);
        }
      })();
    });
  }

  // ============================================================================
  // COORDINATORE PRINCIPALE E MUTATION OBSERVER (ZERO OVERHEAD SU SITI NON-SUBSTACK)
  // ============================================================================

  function syncExtensionUI() {
    if (!isSubstackPage()) return;

    if (location.href !== lastHref) {
      lastHref = location.href;
      const oldPostGroup = document.getElementById(POST_ACTIONS_ID);
      if (oldPostGroup && !isSinglePostPage()) {
        oldPostGroup.remove();
      }
    }

    if (isSinglePostPage()) {
      ensureSinglePostButtons();
    } else {
      decorateArchiveVideoCards();
    }
  }

  function startSubstackObserver() {
    if (observerStarted) return;
    observerStarted = true;

    syncExtensionUI();

    const observer = new MutationObserver(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        syncExtensionUI();
      }, 220);
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  function bootstrap() {
    initSettingsSync();
    initContextMenuListener();

    if (isSubstackPage()) {
      startSubstackObserver();
    } else {
      // Singolo controllo ritardato per domini custom Substack che idratano il DOM lato client;
      // se il sito non è Substack, non viene attivato alcun MutationObserver.
      setTimeout(() => {
        if (isSubstackPage()) {
          startSubstackObserver();
        }
      }, 1200);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
})();
