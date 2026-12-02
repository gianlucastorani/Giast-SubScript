(() => {
  'use strict';

  const POST_BUTTON_ID = 'giast-subscript-post-btn';
  const CARD_BUTTON_CLASS = 'giast-subscript-card-btn';
  const CARD_ACTIONS_CLASS = 'giast-subscript-card-actions';
  const STYLE_ID = 'giast-subscript-style';

  const TIMESTAMP_ONLY_REGEX = /^\[?\(?\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d+)?\)?\]?$/;
  const LEADING_TIMESTAMP_REGEX = /^\s*\[?\(?\d{1,2}:\d{2}(?::\d{2})?\)?\]?(?:\s*[-–—|·•:]\s*|\s+)/;
  const SPEAKER_WITH_TIMESTAMP_REGEX = /^([A-ZÀ-ÖØ-Ýa-zà-öø-ÿ0-9 _.'-]{1,45}?)\s+\[?\(?\d{1,2}:\d{2}(?::\d{2})?\)?\]?\s*:?\s+/;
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

  /**
   * Verifica rapida che la pagina sia su Substack.
   */
  function isSubstackPage() {
    const host = location.hostname.toLowerCase();
    if (host === 'substack.com' || host.endsWith('.substack.com')) {
      return true;
    }
    return Boolean(
      document.querySelector(
        'link[href*="substackcdn.com"], script[src*="substackcdn.com"], meta[content*="substack.com"]'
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

  /**
   * Inietta il foglio di stile per il pulsante sul singolo post e per i pulsanti compatti sulle card.
   */
  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;

    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #${POST_BUTTON_ID} {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        margin: 8px 0 8px 8px;
        padding: 7px 14px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        font-size: 13px;
        font-weight: 600;
        line-height: 1.2;
        color: #ffffff;
        background-color: #ff6719;
        border: 1px solid #e85a10;
        border-radius: 999px;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14);
        transition: background-color 0.15s ease, transform 0.1s ease, opacity 0.15s ease;
        z-index: 50;
      }
      #${POST_BUTTON_ID}:hover:not(:disabled) {
        background-color: #e85a10;
        transform: translateY(-1px);
      }
      #${POST_BUTTON_ID}:disabled {
        opacity: 0.75;
        cursor: wait;
      }
      #${POST_BUTTON_ID}[data-placement="title"] {
        margin: 10px 0 6px 0;
      }

      .${CARD_ACTIONS_CLASS} {
        display: flex;
        align-items: center;
        margin-top: 8px;
        position: relative;
        z-index: 5;
      }

      .${CARD_BUTTON_CLASS} {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 10px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        font-size: 11.5px;
        font-weight: 600;
        line-height: 1.25;
        color: #ff6719;
        background-color: rgba(255, 103, 25, 0.10);
        border: 1px solid rgba(255, 103, 25, 0.38);
        border-radius: 999px;
        cursor: pointer;
        white-space: nowrap;
        transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
      }
      .${CARD_BUTTON_CLASS}:hover:not(:disabled) {
        background-color: #ff6719;
        border-color: #ff6719;
        color: #ffffff;
      }
      .${CARD_BUTTON_CLASS}:disabled {
        cursor: default;
      }
      .${CARD_BUTTON_CLASS}[data-state="loading"] {
        color: #d97706;
        border-color: rgba(217, 119, 6, 0.45);
        background-color: rgba(217, 119, 6, 0.10);
        cursor: wait;
      }
      .${CARD_BUTTON_CLASS}[data-state="success"] {
        color: #15803d;
        border-color: rgba(21, 128, 61, 0.45);
        background-color: rgba(21, 128, 61, 0.12);
      }
      .${CARD_BUTTON_CLASS}[data-state="empty"] {
        color: #6b7280;
        border-color: rgba(107, 114, 128, 0.4);
        background-color: rgba(107, 114, 128, 0.10);
      }
    `;
    (document.head || document.documentElement).appendChild(style);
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
   * Avvia il download locale del file .txt nominato con il titolo del video/post.
   */
  function triggerTxtDownload(title, transcriptBody) {
    const safeTitle = title || 'Substack Transcript';
    const filename = `${sanitizeFilename(safeTitle)}.txt`;
    const headerLine = '='.repeat(Math.min(safeTitle.length, 80));
    const fileContent = `${safeTitle}\n${headerLine}\n\n${transcriptBody.trim()}\n`;

    const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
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
  // PULIZIA MINUTAGGI E FORMATTAZIONE PARAGRAFI
  // ============================================================================

  function cleanSegmentNode(segmentEl) {
    const clone = segmentEl.cloneNode(true);
    clone
      .querySelectorAll(`script, style, svg, #${POST_BUTTON_ID}, .${CARD_BUTTON_CLASS}`)
      .forEach((n) => n.remove());

    let detectedSpeaker = '';

    const descendants = Array.from(clone.querySelectorAll('*'));
    for (const el of descendants) {
      if (!el.isConnected) continue;
      const text = (el.textContent || '').trim();

      if (TIMESTAMP_ONLY_REGEX.test(text)) {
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

    text = text.replace(LEADING_TIMESTAMP_REGEX, '');
    text = text.replace(SPEAKER_WITH_TIMESTAMP_REGEX, (_, speaker) => {
      if (!detectedSpeaker) {
        detectedSpeaker = formatSpeakerName(speaker);
        return '';
      }
      return `${formatSpeakerName(speaker)}: `;
    });
    text = text.replace(LEADING_TIMESTAMP_REGEX, '').trim();

    return { speaker: detectedSpeaker, text };
  }

  function formatSegmentsIntoParagraphs(segments) {
    if (!Array.isArray(segments) || !segments.length) return '';

    const paragraphs = [];
    let currentSpeaker = '';
    let buffer = '';

    const flushBuffer = () => {
      const trimmed = buffer.trim();
      if (!trimmed) return;
      if (currentSpeaker) {
        paragraphs.push(`${currentSpeaker}:\n${trimmed}`);
      } else {
        paragraphs.push(trimmed);
      }
      buffer = '';
    };

    for (let i = 0; i < segments.length; i++) {
      const speaker = segments[i].speaker ? formatSpeakerName(segments[i].speaker) : '';
      const text = String(segments[i].text || '')
        .replace(/\s+/g, ' ')
        .replace(LEADING_TIMESTAMP_REGEX, '')
        .trim();

      if (!text) continue;
      if (i > 0 && String(segments[i - 1].text || '').trim() === text) continue;

      if (speaker && speaker !== currentSpeaker) {
        flushBuffer();
        currentSpeaker = speaker;
      }

      buffer = buffer ? `${buffer} ${text}` : text;

      const endsSentence = /[.!?…»"”]$/.test(text);
      const isReadableParagraphLength = buffer.length >= 280 || text.length >= 180;

      if (endsSentence && isReadableParagraphLength) {
        flushBuffer();
      }
    }

    flushBuffer();
    return paragraphs.join('\n\n');
  }

  /**
   * Converte sottotitoli VTT o SRT in paragrafi puliti senza minutaggi.
   */
  function parseVttOrSrtTranscript(rawCaptionText) {
    if (!rawCaptionText || typeof rawCaptionText !== 'string') return '';

    const lines = rawCaptionText.replace(/\r\n/g, '\n').split('\n');
    const segments = [];

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line === 'WEBVTT' || line.startsWith('NOTE ') || line.startsWith('STYLE')) continue;
      if (/^\d+$/.test(line)) continue;
      if (/\d{1,2}:\d{2}(?::\d{2})?[.,]\d{2,3}\s*-->\s*\d{1,2}:\d{2}/.test(line)) continue;

      const cleanedLine = line
        .replace(/<[^>]+>/g, '')
        .replace(LEADING_TIMESTAMP_REGEX, '')
        .trim();

      if (cleanedLine) {
        segments.push({ speaker: '', text: cleanedLine });
      }
    }

    return formatSegmentsIntoParagraphs(segments);
  }

  // ============================================================================
  // ESTRAZIONE TRASCRIZIONE DA DOM (PAGINA CORRENTE O DOMParser)
  // ============================================================================

  function findTranscriptTrigger(root = document) {
    const candidates = root.querySelectorAll('button, [role="tab"], [role="button"], a');

    for (const el of candidates) {
      if (el.id === POST_BUTTON_ID || el.classList?.contains(CARD_BUTTON_CLASS)) continue;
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
      if (el.id === POST_BUTTON_ID || el.classList?.contains(CARD_BUTTON_CLASS)) continue;
      if (el.tagName === 'BUTTON' || el.getAttribute('role') === 'tab') continue;
      if ((el.textContent || '').trim().length > 40) {
        return el;
      }
    }

    // Fallback universale: individua il contenitore con un cluster di minutaggi (>= 3)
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

  function extractCleanTranscriptFromDOM(root = document) {
    const container = findTranscriptContainer(root);
    if (!container) return '';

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
        if (
          block.id === POST_BUTTON_ID ||
          block.classList?.contains(CARD_BUTTON_CLASS) ||
          block.tagName === 'BUTTON'
        ) {
          continue;
        }
        const cleaned = cleanSegmentNode(block);
        if (cleaned.text && !TRANSCRIPT_LABELS.has(cleaned.text.toLowerCase())) {
          segments.push(cleaned);
        }
      }
    }

    return formatSegmentsIntoParagraphs(segments);
  }

  // ============================================================================
  // ESTRAZIONE DA JSON / window._preloads / ENDPOINT MEDIA SUBSTACK
  // ============================================================================

  /**
   * Estrae in sicurezza l'oggetto window._preloads dall'HTML senza usare eval.
   */
  function parsePreloadsFromHtml(html) {
    if (!html) return null;

    const marker = 'window._preloads';
    const idx = html.indexOf(marker);
    if (idx === -1) return null;

    const slice = html.slice(idx, idx + 2_500_000);

    // Caso 1: window._preloads = JSON.parse("...")
    const jsonParseMatch = /window\._preloads\s*=\s*JSON\.parse\(\s*("(?:\\.|[^"\\])*")\s*\)/.exec(slice);
    if (jsonParseMatch) {
      try {
        // Sostituisce eventuali escape esadecimali JS (\xNN) non validi in JSON puro con \u00NN
        const safeOuterLiteral = jsonParseMatch[1].replace(/\\x([0-9A-Fa-f]{2})/g, '\\u00$1');
        const innerJsonString = JSON.parse(safeOuterLiteral);
        return JSON.parse(innerJsonString);
      } catch (_) {
        // Continua verso il fallback
      }
    }

    return null;
  }

  /**
   * Converte un payload JSON di trascrizione (array di utterances/segments/cues o stringa) in testo pulito.
   */
  function parseTranscriptPayload(payload) {
    if (!payload) return '';

    if (typeof payload === 'string') {
      const trimmed = payload.trim();
      if (!trimmed) return '';
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          return parseTranscriptPayload(JSON.parse(trimmed));
        } catch (_) {
          // Non è JSON valido, prosegui come testo/VTT
        }
      }
      if (trimmed.startsWith('WEBVTT') || /\d{2}:\d{2}[.,]\d{2,3}\s*-->/.test(trimmed)) {
        return parseVttOrSrtTranscript(trimmed);
      }
      return trimmed.length > 30 ? trimmed : '';
    }

    if (Array.isArray(payload)) {
      if (payload.length === 0) return '';
      const first = payload[0];
      if (typeof first === 'string') {
        return formatSegmentsIntoParagraphs(payload.map((t) => ({ speaker: '', text: t })));
      }
      if (first && typeof first === 'object' && ('text' in first || 'sentence' in first || 'word' in first || 'content' in first)) {
        const segments = payload.map((item) => ({
          speaker: item.speaker || item.speaker_name || item.speaker_label || '',
          text: String(item.text ?? item.sentence ?? item.content ?? item.word ?? '').trim()
        }));
        return formatSegmentsIntoParagraphs(segments);
      }
      return '';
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
          const parsed = parseTranscriptPayload(arr);
          if (parsed.length > 20) return parsed;
        }
      }

      if (typeof payload.text === 'string' && payload.text.trim().length > 30) {
        return payload.text.trim();
      }
      if (typeof payload.full_text === 'string' && payload.full_text.trim().length > 30) {
        return payload.full_text.trim();
      }
    }

    return '';
  }

  /**
   * Esplora ricorsivamente un oggetto post/preloads per raccogliere:
   * - trascrizioni già incorporate in JSON
   * - URL diretti di file trascrizione/sottotitoli (.json, .vtt, .srt, transcript_url, cdn_url)
   * - ID di upload video/podcast per interrogare l'endpoint locale del post
   */
  function collectTranscriptSourcesFromObject(rootObj) {
    const inlineTexts = [];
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
          inlineTexts.push(trimmed);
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
          const parsed = parseTranscriptPayload(node);
          if (parsed.length > 20) inlineTexts.push(parsed);
        }
        for (let i = 0; i < Math.min(node.length, 60); i++) {
          walk(node[i], keyHint, depth + 1);
        }
        return;
      }

      // Rileva ID di videoUpload / podcastUpload di Substack
      const lowerHint = keyHint.toLowerCase();
      if (node.id && (lowerHint.includes('videoupload') || lowerHint === 'video_upload' || node.mux_playback_id)) {
        mediaUploadIds.video.add(String(node.id));
      }
      if (node.id && (lowerHint.includes('podcastupload') || lowerHint === 'podcast_upload')) {
        mediaUploadIds.audio.add(String(node.id));
      }

      // Se è un oggetto transcription con cdn_url / url / signed_url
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
      inlineText: inlineTexts.find((t) => t.length > 20) || '',
      transcriptUrls: Array.from(transcriptUrls),
      videoUploadIds: Array.from(mediaUploadIds.video),
      audioUploadIds: Array.from(mediaUploadIds.audio)
    };
  }

  async function fetchAndParseRemoteTranscriptUrl(url, sameOriginCredentials = false) {
    try {
      const resp = await fetch(url, {
        credentials: sameOriginCredentials ? 'include' : 'omit'
      });
      if (!resp.ok) return '';

      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      const rawText = await resp.text();
      if (!rawText) return '';

      if (contentType.includes('json') || rawText.trim().startsWith('{') || rawText.trim().startsWith('[')) {
        try {
          return parseTranscriptPayload(JSON.parse(rawText));
        } catch (_) {
          // Continua come testo
        }
      }

      return parseTranscriptPayload(rawText);
    } catch (_) {
      return '';
    }
  }

  /**
   * Estrae la trascrizione da un oggetto post/preloads risolvendo eventuali URL allegati o endpoint media.
   */
  async function resolveTranscriptFromData(dataObj, postOrigin) {
    if (!dataObj) return '';

    const directParsed = parseTranscriptPayload(dataObj);
    if (directParsed.length > 20) return directParsed;

    const { inlineText, transcriptUrls, videoUploadIds, audioUploadIds } =
      collectTranscriptSourcesFromObject(dataObj);

    if (inlineText.length > 20) return inlineText;

    for (const trUrl of transcriptUrls) {
      const isSameOrigin = trUrl.startsWith(postOrigin);
      const text = await fetchAndParseRemoteTranscriptUrl(trUrl, isSameOrigin);
      if (text.length > 20) return text;
    }

    // Prova gli endpoint interni di Substack per gli upload video/audio del post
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
      const text = await fetchAndParseRemoteTranscriptUrl(endpoint, true);
      if (text.length > 20) return text;
    }

    return '';
  }

  /**
   * Estrae titolo e trascrizione scaricando in background la pagina del post (solo al clic dell'utente).
   */
  async function fetchTranscriptForPostUrl(postUrl, fallbackTitle = '') {
    const parsedUrl = new URL(postUrl, location.href);
    const postOrigin = parsedUrl.origin;
    let resolvedTitle = fallbackTitle;

    // 1. Fetch della pagina HTML del post con credenziali incluse (per supportare anche gli abbonamenti attivi)
    const htmlResp = await fetch(parsedUrl.href, { credentials: 'include' });
    if (htmlResp.ok) {
      const html = await htmlResp.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');

      // Estrae il titolo accurato dal documento del post
      const docTitleEl =
        doc.querySelector('h1.post-title') ||
        doc.querySelector('[data-testid="post-title"]') ||
        doc.querySelector('article h1');

      if (docTitleEl && docTitleEl.textContent.trim()) {
        resolvedTitle = docTitleEl.textContent.trim();
      } else {
        const ogTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content');
        if (ogTitle && ogTitle.trim()) {
          resolvedTitle = ogTitle.trim();
        }
      }

      // Tentativo A: trascrizione già presente nell'HTML SSR tramite DOMParser
      const domTranscript = extractCleanTranscriptFromDOM(doc);
      if (domTranscript.length > 20) {
        return { title: resolvedTitle, transcript: domTranscript };
      }

      // Tentativo B: tracce sottotitoli <track kind="captions|subtitles" src="..."> nell'HTML
      const tracks = doc.querySelectorAll('track[src]');
      for (const track of tracks) {
        const src = track.getAttribute('src');
        if (src) {
          const trackUrl = new URL(src, parsedUrl.href).href;
          const trackText = await fetchAndParseRemoteTranscriptUrl(
            trackUrl,
            trackUrl.startsWith(postOrigin)
          );
          if (trackText.length > 20) {
            return { title: resolvedTitle, transcript: trackText };
          }
        }
      }

      // Tentativo C: dati JSON incorporati in window._preloads
      const preloads = parsePreloadsFromHtml(html);
      if (preloads) {
        if (!resolvedTitle && preloads?.post?.title) {
          resolvedTitle = String(preloads.post.title).trim();
        }
        const preloadTranscript = await resolveTranscriptFromData(preloads, postOrigin);
        if (preloadTranscript.length > 20) {
          return { title: resolvedTitle, transcript: preloadTranscript };
        }
      }
    }

    // 2. Fallback tramite endpoint JSON /api/v1/posts/<slug> sullo stesso dominio del post
    const slugMatch = parsedUrl.pathname.match(/\/p\/([^/?#]+)/);
    if (slugMatch) {
      const slug = slugMatch[1];
      try {
        const apiResp = await fetch(`${postOrigin}/api/v1/posts/${encodeURIComponent(slug)}`, {
          credentials: 'include'
        });
        if (apiResp.ok) {
          const postJson = await apiResp.json();
          if (!resolvedTitle && postJson?.title) {
            resolvedTitle = String(postJson.title).trim();
          }
          const apiTranscript = await resolveTranscriptFromData(postJson, postOrigin);
          if (apiTranscript.length > 20) {
            return { title: resolvedTitle, transcript: apiTranscript };
          }
        }
      } catch (_) {
        // Ignora errori di rete secondari
      }
    }

    return { title: resolvedTitle, transcript: '' };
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

  function getSinglePostTitle() {
    const titleEl = findPostTitleElement();
    if (titleEl && titleEl.textContent.trim()) {
      return titleEl.textContent.trim();
    }
    const ogTitle = document.querySelector('meta[property="og:title"]')?.getAttribute('content');
    if (ogTitle && ogTitle.trim()) {
      return ogTitle.trim();
    }
    return (document.title || 'Substack Transcript').split(' - ')[0].trim();
  }

  function hasSinglePostMediaOrTranscript() {
    if (findTranscriptTrigger()) return true;

    const transcriptDom = document.querySelector(
      `[data-testid*="transcript" i], [class*="transcript" i]:not(#${POST_BUTTON_ID})`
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
      if (btn.id === POST_BUTTON_ID || btn.classList?.contains(CARD_BUTTON_CLASS)) continue;
      const text = normalizeLabel(btn);
      if (EXPAND_LABELS.some((lbl) => text === lbl || text.startsWith(lbl))) {
        simulateClick(btn);
        clicked = true;
      }
    }
    return clicked;
  }

  function waitForTranscriptLoaded(timeoutMs = 8000) {
    return new Promise((resolve) => {
      let lastLength = 0;
      let stableTicks = 0;
      const startTime = Date.now();

      const check = () => {
        expandTruncatedTranscriptIfNeeded();
        const extracted = extractCleanTranscriptFromDOM(document);

        if (extracted.length > 30) {
          if (extracted.length === lastLength) {
            stableTicks++;
          } else {
            lastLength = extracted.length;
            stableTicks = 0;
          }
          if (stableTicks >= 2) {
            cleanup();
            resolve(extracted);
            return;
          }
        }

        if (Date.now() - startTime >= timeoutMs) {
          cleanup();
          resolve(extracted);
        }
      };

      const intervalId = setInterval(check, 300);
      const tempObserver = new MutationObserver(() => {
        if (lastLength === 0) {
          const preview = extractCleanTranscriptFromDOM(document);
          if (preview.length > 30) {
            lastLength = preview.length;
          }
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

  async function handleSinglePostDownloadClick(event) {
    event.preventDefault();
    event.stopPropagation();

    const btn = event.currentTarget;
    const defaultLabel = 'Scarica Trascrizione (.txt)';
    btn.disabled = true;
    btn.textContent = 'Scaricamento...';

    try {
      const trigger = findTranscriptTrigger(document);
      let transcriptText = extractCleanTranscriptFromDOM(document);

      if (trigger && (!isTriggerActive(trigger) || transcriptText.length < 30)) {
        simulateClick(trigger);
        transcriptText = await waitForTranscriptLoaded(8000);
      } else if (transcriptText.length < 30) {
        expandTruncatedTranscriptIfNeeded(document);
        transcriptText = await waitForTranscriptLoaded(3500);
      } else if (expandTruncatedTranscriptIfNeeded(document)) {
        transcriptText = await waitForTranscriptLoaded(2500);
      }

      const articleTitle = getSinglePostTitle();

      // Se il DOM usa virtualizzazione o non espone tutte le battute, usa l'estrattore dati della pagina
      if (!transcriptText || transcriptText.length < 20) {
        const fallbackResult = await fetchTranscriptForPostUrl(location.href, articleTitle);
        transcriptText = fallbackResult.transcript;
      }

      if (!transcriptText || transcriptText.length < 15) {
        btn.textContent = 'Nessuna trascrizione';
        setTimeout(() => {
          if (btn.isConnected) {
            btn.textContent = defaultLabel;
            btn.disabled = false;
          }
        }, 3000);
        return;
      }

      triggerTxtDownload(articleTitle, transcriptText);

      btn.textContent = 'Scaricato!';
      setTimeout(() => {
        if (btn.isConnected) {
          btn.textContent = defaultLabel;
          btn.disabled = false;
        }
      }, 2800);
    } catch (err) {
      console.error('[Giast SubScript] Errore estrazione singolo post:', err);
      btn.textContent = 'Nessuna trascrizione';
      setTimeout(() => {
        if (btn.isConnected) {
          btn.textContent = defaultLabel;
          btn.disabled = false;
        }
      }, 3000);
    }
  }

  function ensureSinglePostButton() {
    const existingBtn = document.getElementById(POST_BUTTON_ID);
    if (existingBtn && existingBtn.isConnected) return;

    if (!hasSinglePostMediaOrTranscript()) return;

    const transcriptTrigger = findTranscriptTrigger(document);
    const titleEl = findPostTitleElement(document);
    if (!transcriptTrigger && !titleEl) return;

    injectStyles();

    const btn = document.createElement('button');
    btn.id = POST_BUTTON_ID;
    btn.type = 'button';
    btn.textContent = 'Scarica Trascrizione (.txt)';
    btn.title = 'Scarica la trascrizione pulita del video in formato .txt';
    btn.addEventListener('click', handleSinglePostDownloadClick);

    if (transcriptTrigger && transcriptTrigger.parentElement) {
      btn.dataset.placement = 'tab';
      transcriptTrigger.insertAdjacentElement('afterend', btn);
      return;
    }

    if (titleEl) {
      btn.dataset.placement = 'title';
      titleEl.insertAdjacentElement('afterend', btn);
    }
  }

  // ============================================================================
  // MODALITÀ 2: PAGINE ELENCO / ARCHIVIO / DIRETTE (/dirette, /live, /video, /podcast...)
  // ============================================================================

  /**
   * Normalizza un link a un singolo post Substack (/p/<slug>), escludendo ancore commenti.
   */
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

  /**
   * Verifica se una card in una pagina mista (es. /archive?sort=new) rappresenta un contenuto video/podcast/diretta.
   */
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

    // Cerca badge di durata (es. "42:15", "1:12:08", "38 min") tipici delle miniature video/audio di Substack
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

  /**
   * Estrae il titolo del video dalla card elenco.
   */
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

  /**
   * Gestisce il clic sul pulsante compatto "Scarica Trascrizione" di una card elenco.
   */
  async function handleCardDownloadClick(event, postUrl, cardTitle) {
    event.preventDefault();
    event.stopPropagation();

    const btn = event.currentTarget;
    if (btn.disabled) return;

    const defaultLabel = 'Scarica Trascrizione';
    btn.disabled = true;
    btn.dataset.state = 'loading';
    btn.textContent = 'Scaricamento...';

    try {
      const { title, transcript } = await fetchTranscriptForPostUrl(postUrl, cardTitle);

      if (!transcript || transcript.length < 15) {
        btn.dataset.state = 'empty';
        btn.textContent = 'Nessuna trascrizione';
        setTimeout(() => {
          if (btn.isConnected) {
            delete btn.dataset.state;
            btn.textContent = defaultLabel;
            btn.disabled = false;
          }
        }, 3500);
        return;
      }

      triggerTxtDownload(title || cardTitle, transcript);

      btn.dataset.state = 'success';
      btn.textContent = 'Scaricato!';
      setTimeout(() => {
        if (btn.isConnected) {
          delete btn.dataset.state;
          btn.textContent = defaultLabel;
          btn.disabled = false;
        }
      }, 3000);
    } catch (err) {
      console.error('[Giast SubScript] Errore fetch trascrizione da elenco:', err);
      btn.dataset.state = 'empty';
      btn.textContent = 'Nessuna trascrizione';
      setTimeout(() => {
        if (btn.isConnected) {
          delete btn.dataset.state;
          btn.textContent = defaultLabel;
          btn.disabled = false;
        }
      }, 3500);
    }
  }

  /**
   * Individua tutte le card video nelle pagine elenco/dirette/archivio (anche caricate via scroll infinito)
   * e inserisce un singolo pulsante compatto per card evitando duplicati.
   */
  function decorateArchiveVideoCards() {
    if (!isArchiveOrFeedPage()) return;

    const allPostAnchors = Array.from(document.querySelectorAll('a[href*="/p/"]'));
    if (allPostAnchors.length === 0) return;

    // Raggruppa i link per URL canonico del post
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
      // Sceglie il link principale (titolo) come punto di partenza per risalire alla radice della card
      const primaryAnchor =
        postAnchors.find((a) => a.querySelector('h1, h2, h3, h4') || a.closest('h1, h2, h3, h4')) ||
        postAnchors.reduce((best, curr) =>
          (curr.textContent || '').trim().length > (best.textContent || '').trim().length ? curr : best
        );

      // Risale l'albero DOM finché il contenitore racchiude solo link di QUESTO post (e non altri post della lista)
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

      // Evita rigorosamente qualsiasi duplicato sulla stessa card
      if (
        cardRoot.dataset.giastSubscriptDecorated === '1' ||
        cardRoot.querySelector(`.${CARD_BUTTON_CLASS}`)
      ) {
        continue;
      }

      // Nelle sezioni dedicate (/dirette, /live, /video, /podcast) tutte le card sono media;
      // nelle pagine archivio generiche mostriamo il pulsante solo sulle card con indicatori video/audio.
      if (!dedicatedMediaSection && !cardHasMediaIndicator(cardRoot)) {
        continue;
      }

      injectStyles();

      const cardTitle = extractCardTitle(cardRoot, postAnchors);

      const actionWrap = document.createElement('div');
      actionWrap.className = CARD_ACTIONS_CLASS;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = CARD_BUTTON_CLASS;
      btn.textContent = 'Scarica Trascrizione';
      btn.title = `Scarica la trascrizione .txt di "${cardTitle}"`;

      // Impedisce che i listener sulla card Substack aprano il post quando si clicca il pulsante
      for (const evtName of ['pointerdown', 'mousedown', 'mouseup']) {
        btn.addEventListener(evtName, (e) => e.stopPropagation());
      }
      btn.addEventListener('click', (e) => handleCardDownloadClick(e, postUrl, cardTitle));

      actionWrap.appendChild(btn);

      // Inserisce il pulsante fuori da qualsiasi tag <a> e fuori dai tag heading (h1-h4)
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
  // COORDINATORE PRINCIPALE E MUTATION OBSERVER
  // ============================================================================

  function syncExtensionUI() {
    if (!isSubstackPage()) return;

    // Gestisce cambi URL in navigazione SPA React su Substack
    if (location.href !== lastHref) {
      lastHref = location.href;
      const oldPostBtn = document.getElementById(POST_BUTTON_ID);
      if (oldPostBtn && !isSinglePostPage()) {
        oldPostBtn.remove();
      }
    }

    if (isSinglePostPage()) {
      ensureSinglePostButton();
    } else {
      decorateArchiveVideoCards();
    }
  }

  function initObserver() {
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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initObserver, { once: true });
  } else {
    initObserver();
  }
})();
