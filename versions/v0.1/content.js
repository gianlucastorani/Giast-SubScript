(() => {
  'use strict';

  const BUTTON_ID = 'substack-transcript-dl-btn';
  const STYLE_ID = 'substack-transcript-dl-style';
  const TIMESTAMP_ONLY_REGEX = /^\[?\(?\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?\)?\]?$/;
  const LEADING_TIMESTAMP_REGEX = /^\s*\[?\(?\d{1,2}:\d{2}(?::\d{2})?\)?\]?(?:\s*[-–—|·•:]\s*|\s+)/;
  const SPEAKER_WITH_TIMESTAMP_REGEX = /^([A-ZÀ-ÖØ-Ýa-zà-öø-ÿ0-9 _.'-]{1,45}?)\s+\[?\(?\d{1,2}:\d{2}(?::\d{2})?\)?\]?\s*:?\s+/;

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

  let lastUrl = location.href;
  let debounceTimer = null;

  /**
   * Verifica rapida per eseguire lo script solo su *.substack.com
   * o su domini personalizzati alimentati da Substack.
   */
  function isSubstackPage() {
    const host = location.hostname.toLowerCase();
    if (host === 'substack.com' || host.endsWith('.substack.com')) {
      return true;
    }
    return Boolean(
      document.querySelector(
        'link[href*="substackcdn.com"], ' +
        'script[src*="substackcdn.com"], ' +
        'meta[content*="substack.com"], ' +
        'img[src*="substackcdn.com"]'
      )
    );
  }

  /**
   * Inietta gli stili CSS del pulsante una sola volta.
   */
  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;

    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #${BUTTON_ID} {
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
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
        transition: background-color 0.15s ease, transform 0.1s ease, opacity 0.15s ease;
        z-index: 50;
      }
      #${BUTTON_ID}:hover:not(:disabled) {
        background-color: #e85a10;
        transform: translateY(-1px);
      }
      #${BUTTON_ID}:active:not(:disabled) {
        transform: translateY(0);
      }
      #${BUTTON_ID}:disabled {
        opacity: 0.72;
        cursor: wait;
      }
      #${BUTTON_ID}[data-placement="title"] {
        margin: 10px 0 6px 0;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  /**
   * Normalizza il testo di un elemento per confronti affidabili.
   */
  function normalizeLabel(el) {
    if (!el) return '';
    return (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  /**
   * Cerca la scheda o il pulsante "Transcript" / "Trascrizione" nella pagina.
   */
  function findTranscriptTrigger() {
    const candidates = document.querySelectorAll(
      'button, [role="tab"], [role="button"], a'
    );

    for (const el of candidates) {
      if (el.id === BUTTON_ID) continue;
      const label = normalizeLabel(el);
      if (TRANSCRIPT_LABELS.has(label)) {
        return el;
      }
      const ariaLabel = (el.getAttribute('aria-label') || '').trim().toLowerCase();
      if (TRANSCRIPT_LABELS.has(ariaLabel)) {
        return el;
      }
    }
    return null;
  }

  /**
   * Verifica se la pagina corrente contiene il player video/audio o una sezione Transcript di Substack.
   */
  function hasSubstackMediaOrTranscript() {
    if (findTranscriptTrigger()) return true;

    const transcriptDom = document.querySelector(
      '[data-testid*="transcript" i], [class*="transcript" i]:not(#' + BUTTON_ID + ')'
    );
    if (transcriptDom) return true;

    // Controlla se siamo su un post con player video/podcast Substack
    const isPostLayout =
      location.pathname.includes('/p/') ||
      Boolean(document.querySelector('h1.post-title, [data-testid="post-title"], article h1'));

    if (!isPostLayout) return false;

    const mediaPlayer = document.querySelector(
      'video, mux-player, ' +
      '[data-testid*="video" i], [class*="videoPlayer" i], ' +
      '[class*="mediaPlayer" i], [class*="podcastPlayer" i], ' +
      '[class*="audioPlayer" i], .substack-video-embed'
    );

    return Boolean(mediaPlayer);
  }

  /**
   * Trova il titolo dell'articolo per posizionamento e nome file.
   */
  function findPostTitleElement() {
    return (
      document.querySelector('h1.post-title') ||
      document.querySelector('[data-testid="post-title"]') ||
      document.querySelector('article h1') ||
      document.querySelector('main h1') ||
      document.querySelector('h1')
    );
  }

  /**
   * Ottiene il titolo pulito del post e lo sanitizza per il salvataggio come file .txt.
   */
  function getArticleTitle() {
    const titleEl = findPostTitleElement();
    let rawTitle = titleEl ? titleEl.textContent.trim() : '';

    if (!rawTitle) {
      const ogTitle = document.querySelector('meta[property="og:title"]');
      rawTitle = ogTitle ? (ogTitle.getAttribute('content') || '').trim() : '';
    }

    if (!rawTitle) {
      rawTitle = (document.title || 'Substack Transcript').split(' - ')[0].trim();
    }

    return rawTitle || 'Substack Transcript';
  }

  function sanitizeFilename(name) {
    const cleaned = name
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/[. ]+$/g, '')
      .trim();

    return (cleaned || 'Substack_Transcript').slice(0, 180);
  }

  /**
   * Simula un clic completo compatibile con React.
   */
  function simulateClick(element) {
    if (!element) return;
    const eventInit = { bubbles: true, cancelable: true, view: window };
    element.dispatchEvent(new PointerEvent('pointerdown', eventInit));
    element.dispatchEvent(new MouseEvent('mousedown', eventInit));
    element.dispatchEvent(new PointerEvent('pointerup', eventInit));
    element.dispatchEvent(new MouseEvent('mouseup', eventInit));
    element.click();
  }

  /**
   * Verifica se un contenitore di trascrizione è già attivo/espanso.
   */
  function isTriggerActive(trigger) {
    if (!trigger) return false;
    if (trigger.getAttribute('aria-selected') === 'true') return true;
    if (trigger.getAttribute('aria-expanded') === 'true') return true;
    if (trigger.getAttribute('data-state') === 'active') return true;
    if (trigger.getAttribute('data-state') === 'open') return true;
    return false;
  }

  /**
   * Cerca eventuali pulsanti secondari "Show full transcript" / "Expand" e li clicca.
   */
  function expandTruncatedTranscriptIfNeeded(root = document) {
    const buttons = root.querySelectorAll('button, [role="button"], a');
    let clicked = false;

    for (const btn of buttons) {
      if (btn.id === BUTTON_ID) continue;
      const text = normalizeLabel(btn);
      if (EXPAND_LABELS.some((lbl) => text === lbl || text.startsWith(lbl))) {
        simulateClick(btn);
        clicked = true;
      }
    }
    return clicked;
  }

  /**
   * Individua il contenitore DOM della trascrizione (supporta sia classi semantiche
   * sia classi CSS offuscate di React tramite rilevamento dei cluster di minutaggi).
   */
  function findTranscriptContainer() {
    // 1. Pannello associato direttamente tramite aria-controls alla scheda Transcript
    const trigger = findTranscriptTrigger();
    if (trigger) {
      const controlsId = trigger.getAttribute('aria-controls');
      if (controlsId) {
        const controlledPanel = document.getElementById(controlsId);
        if (controlledPanel && controlledPanel.textContent.trim().length > 20) {
          return controlledPanel;
        }
      }
    }

    // 2. Contenitori con attributi/classi esplicite "transcript"
    const explicitCandidates = document.querySelectorAll(
      '[data-testid*="transcript" i], ' +
      '[role="tabpanel"][aria-label*="transcript" i], ' +
      '[class*="transcriptContainer" i], ' +
      '[class*="transcript-container" i], ' +
      '[class*="transcriptBody" i], ' +
      '[class*="transcriptList" i], ' +
      '[class*="transcript" i]'
    );

    for (const el of explicitCandidates) {
      if (el.id === BUTTON_ID) continue;
      if (el.tagName === 'BUTTON' || el.getAttribute('role') === 'tab') continue;
      if ((el.textContent || '').trim().length > 40) {
        return el;
      }
    }

    // 3. Fallback universale: trova il contenitore che raggruppa almeno 3 minutaggi (es. 0:00, 01:15)
    const timestampNodes = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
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
      // Conta quale antenato racchiude la maggior parte dei minutaggi senza essere l'intera pagina
      const ancestorCounts = new Map();
      for (const tsNode of timestampNodes) {
        let parent = tsNode.parentElement;
        let depth = 0;
        while (parent && parent !== document.body && depth < 6) {
          ancestorCounts.set(parent, (ancestorCounts.get(parent) || 0) + 1);
          parent = parent.parentElement;
          depth++;
        }
      }

      let bestContainer = null;
      let bestCount = 0;
      for (const [ancestor, count] of ancestorCounts.entries()) {
        // Scegliamo il contenitore più specifico che contiene almeno l'80% dei timestamp rilevati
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

  /**
   * Pulisce una singola battuta rimuovendo nodi timestamp, pulsanti UI e minutaggi residui.
   */
  function cleanSegmentNode(segmentEl) {
    const clone = segmentEl.cloneNode(true);

    // Rimuove elementi non testuali o il nostro pulsante
    clone.querySelectorAll(`script, style, svg, #${BUTTON_ID}`).forEach((n) => n.remove());

    let detectedSpeaker = '';

    // Rimuove tutti i sotto-elementi che sono esclusivamente minutaggi o controlli UI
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

    let text = (clone.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();

    // Pulisce eventuali minutaggi rimasti a inizio riga o dopo il nome speaker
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

  function formatSpeakerName(rawSpeaker) {
    const clean = rawSpeaker.replace(/:$/, '').trim();
    const match = /^SPEAKER_0*(\d+)$/i.exec(clean);
    if (match) {
      return `Speaker ${ Number(match[1]) + 1 }`;
    }
    return clean;
  }

  /**
   * Estrae tutte le battute dal contenitore DOM della trascrizione e le formatta in paragrafi leggibili.
   */
  function extractCleanTranscriptFromDOM() {
    const container = findTranscriptContainer();
    if (!container) return '';

    const segments = [];

    // Cerca righe di battute tramite minutaggi figli (metodo più preciso per Substack)
    const timestampEls = Array.from(container.querySelectorAll('*')).filter(
      (el) => el.children.length === 0 && TIMESTAMP_ONLY_REGEX.test((el.textContent || '').trim())
    );

    if (timestampEls.length > 0) {
      const seenRows = new Set();

      for (const tsEl of timestampEls) {
        // Risale fino all'elemento riga della singola battuta (che contiene testo oltre al timestamp,
        // ma non contiene gli altri timestamp successivi)
        let row = tsEl.parentElement;
        while (row && row !== container) {
          const tsInsideRow = Array.from(row.querySelectorAll('*')).filter(
            (n) => n.children.length === 0 && TIMESTAMP_ONLY_REGEX.test((n.textContent || '').trim())
          );
          if (tsInsideRow.length > 1) {
            break;
          }
          const cleanedPreview = (row.textContent || '').replace(TIMESTAMP_ONLY_REGEX, '').trim();
          if (cleanedPreview.length > 0 && row.parentElement === container) {
            break;
          }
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

    // Se la trascrizione non ha minutaggi separati, estrae da paragrafi o blocchi figli diretti
    if (segments.length === 0) {
      const blocks = container.querySelectorAll('p, li, [class*="cue" i], [class*="utterance" i], [class*="line" i]');
      const targets = blocks.length > 0 ? Array.from(blocks) : Array.from(container.children);

      for (const block of targets) {
        if (block.id === BUTTON_ID || block.tagName === 'BUTTON') continue;
        const cleaned = cleanSegmentNode(block);
        if (cleaned.text && !TRANSCRIPT_LABELS.has(cleaned.text.toLowerCase())) {
          segments.push(cleaned);
        }
      }
    }

    return formatSegmentsIntoParagraphs(segments);
  }

  /**
   * Unisce i frammenti brevi (tipici dei sottotitoli automatici) in paragrafi fluidi e leggibili,
   * mantenendo la distinzione tra gli speaker quando presenti.
   */
  function formatSegmentsIntoParagraphs(segments) {
    if (!segments.length) return '';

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
      const { speaker, text } = segments[i];
      if (!text) continue;

      // Evita battute duplicate consecutive
      if (i > 0 && segments[i - 1].text === text) continue;

      // Se cambia l'interlocutore, chiudi il paragrafo precedente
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
   * Attende che la trascrizione venga caricata e stabilizzata nel DOM dopo il clic sulla scheda.
   */
  function waitForTranscriptLoaded(timeoutMs = 8000) {
    return new Promise((resolve) => {
      let lastLength = 0;
      let stableTicks = 0;
      const startTime = Date.now();

      const check = () => {
        expandTruncatedTranscriptIfNeeded();
        const extracted = extractCleanTranscriptFromDOM();

        if (extracted.length > 30) {
          if (extracted.length === lastLength) {
            stableTicks++;
          } else {
            lastLength = extracted.length;
            stableTicks = 0;
          }
          // Consideriamo il caricamento completato quando la lunghezza è stabile per ~600ms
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
          const preview = extractCleanTranscriptFromDOM();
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

  /**
   * Fallback opzionale tramite API JSON del post Substack qualora la trascrizione
   * sia virtualizzata o non ancora renderizzata completamente nel DOM.
   */
  async function fetchTranscriptFallbackFromApi() {
    try {
      const slugMatch = location.pathname.match(/\/p\/([^/?#]+)/);
      if (!slugMatch) return '';

      const slug = slugMatch[1];
      const resp = await fetch(`${location.origin}/api/v1/posts/${encodeURIComponent(slug)}`, {
        credentials: 'include'
      });
      if (!resp.ok) return '';

      const postData = await resp.json();

      // Controlla eventuali URL di trascrizione JSON allegati all'upload video/podcast
      const transcriptUrl =
        postData?.videoUpload?.transcription?.transcript_url ||
        postData?.podcastUpload?.transcription?.transcript_url ||
        postData?.transcription?.transcript_url;

      if (transcriptUrl) {
        const trResp = await fetch(transcriptUrl);
        if (trResp.ok) {
          const trJson = await trResp.json();
          const rawItems = Array.isArray(trJson)
            ? trJson
            : trJson?.utterances || trJson?.segments || trJson?.words || [];

          if (Array.isArray(rawItems) && rawItems.length > 0) {
            const segments = rawItems.map((item) => ({
              speaker: item.speaker ? formatSpeakerName(String(item.speaker)) : '',
              text: String(item.text || item.word || '').trim()
            }));
            return formatSegmentsIntoParagraphs(segments);
          }
        }
      }
    } catch (_) {
      // Ignora errori di rete nel fallback e lascia priorità al DOM
    }
    return '';
  }

  /**
   * Avvia il download automatico del file .txt nominato con il titolo dell'articolo.
   */
  function triggerTxtDownload(title, transcriptBody) {
    const filename = `${sanitizeFilename(title)}.txt`;
    const fileContent = `${title}\n${'='.repeat(Math.min(title.length, 80))}\n\n${transcriptBody}\n`;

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

  /**
   * Gestisce il clic sul pulsante "Scarica Trascrizione (.txt)".
   */
  async function handleDownloadClick(event) {
    event.preventDefault();
    event.stopPropagation();

    const btn = event.currentTarget;
    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = '⏳ Caricamento trascrizione...';

    try {
      const trigger = findTranscriptTrigger();
      let transcriptText = extractCleanTranscriptFromDOM();

      // Se la scheda Transcript non è ancora aperta/espansa o il testo non è nel DOM, simuliamo il clic
      if (trigger && (!isTriggerActive(trigger) || transcriptText.length < 30)) {
        simulateClick(trigger);
        transcriptText = await waitForTranscriptLoaded(8000);
      } else if (transcriptText.length < 30) {
        expandTruncatedTranscriptIfNeeded();
        transcriptText = await waitForTranscriptLoaded(3500);
      } else {
        // Anche se già aperta, verifica eventuali pulsanti "Mostra tutto" / "Expand"
        if (expandTruncatedTranscriptIfNeeded()) {
          transcriptText = await waitForTranscriptLoaded(2500);
        }
      }

      // Fallback API se il DOM usa virtualizzazione o non ha restituito le battute
      if (!transcriptText || transcriptText.length < 20) {
        transcriptText = await fetchTranscriptFallbackFromApi();
      }

      if (!transcriptText || transcriptText.length < 10) {
        alert(
          'Impossibile trovare una trascrizione per questo post.\n' +
          'Verifica che l\'autore abbia abilitato la sezione "Transcript" nel video/podcast.'
        );
        btn.textContent = originalText;
        btn.disabled = false;
        return;
      }

      const articleTitle = getArticleTitle();
      triggerTxtDownload(articleTitle, transcriptText);

      btn.textContent = '✅ Trascrizione scaricata!';
      setTimeout(() => {
        if (btn.isConnected) {
          btn.textContent = originalText;
          btn.disabled = false;
        }
      }, 2500);
    } catch (err) {
      console.error('[Substack Transcript Downloader] Errore:', err);
      alert('Si è verificato un errore durante l\'estrazione della trascrizione.');
      btn.textContent = originalText;
      btn.disabled = false;
    }
  }

  /**
   * Crea e inserisce il pulsante senza duplicarlo, accanto alla scheda Transcript o al titolo del post.
   */
  function ensureDownloadButton() {
    if (!isSubstackPage()) return;

    // Se l'URL cambia (navigazione SPA di Substack), rimuove un eventuale pulsante orfano del post precedente
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      const existing = document.getElementById(BUTTON_ID);
      if (existing) existing.remove();
    }

    // Impedisce qualsiasi duplicazione se il pulsante è già presente nel DOM
    const existingBtn = document.getElementById(BUTTON_ID);
    if (existingBtn && existingBtn.isConnected) {
      return;
    }

    if (!hasSubstackMediaOrTranscript()) return;

    injectStyles();

    const transcriptTrigger = findTranscriptTrigger();
    const titleEl = findPostTitleElement();

    if (!transcriptTrigger && !titleEl) return;

    const btn = document.createElement('button');
    btn.id = BUTTON_ID;
    btn.type = 'button';
    btn.textContent = 'Scarica Trascrizione (.txt)';
    btn.title = 'Estrae la trascrizione pulita senza minutaggi e la salva in .txt';
    btn.addEventListener('click', handleDownloadClick);

    // Priorità 1: accanto alla scheda/pulsante Transcript (se visibile e con contenitore idoneo)
    if (transcriptTrigger && transcriptTrigger.parentElement) {
      btn.dataset.placement = 'tab';
      transcriptTrigger.insertAdjacentElement('afterend', btn);
      return;
    }

    // Priorità 2: ben visibile subito accanto/sotto al titolo principale del post
    if (titleEl) {
      btn.dataset.placement = 'title';
      titleEl.insertAdjacentElement('afterend', btn);
    }
  }

  /**
   * Avvia il MutationObserver con debounce per gestire il caricamento dinamico React di Substack.
   */
  function initObserver() {
    ensureDownloadButton();

    const observer = new MutationObserver(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        ensureDownloadButton();
      }, 250);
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
