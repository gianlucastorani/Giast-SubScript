# Changelog — Giast SubScript

Tutte le modifiche rilevanti a **Giast SubScript** sono documentate in questo file.

---

## [v0.2.1] — 2026-12-02

### Novità e rifiniture (Patch)
- Aggiunto file `LICENSE` (licenza open-source **MIT**) per il repository pubblico su GitHub.
- Aggiunti i metadati ufficiali `author` e `homepage_url` (`https://www.giast.com`) in `manifest.json` per la scheda dettagli di Chrome/Edge/Brave.
- Aggiornati riferimenti di versione e pacchetto di rilascio `giast-subscript-v0.2.1.zip`.

---

## [v0.2] — 2026-12-02

### Novità (Added)
- **Download diretto dalle pagine elenco, archivio e dirette**: inserimento automatico tramite `MutationObserver` di un pulsante compatto **Scarica Trascrizione** su ogni card video/podcast nelle pagine elenco (es. `/dirette`, `/live`, `/video`, `/podcast`, `/archive`, incluso supporto a parametri come `?sort=new` e allo scorrimento infinito).
- **Estrazione in background solo al clic**: recupero on-demand della trascrizione tramite `fetch(postUrl, { credentials: 'include' })`, `DOMParser`, dati `window._preloads` e tracce sottotitoli senza effettuare richieste preventive durante la navigazione.
- **Feedback di stato sul pulsante**: indicatori chiari direttamente sulla card (`Scaricamento...` → `Scaricato!` oppure `Nessuna trascrizione`).
- **Popup informativo a tema scuro**: nuova finestra popup minimale (`popup.html`, `popup.css`, `popup.js`) con versione corrente, guida rapida d'uso, link al sito dell'autore, link donazioni e disclaimer.
- **Nuova identità e icone**: rinominata l'estensione in **Giast SubScript — Video Transcript Downloader for Substack** (`short_name`: `Giast SubScript`) con set completo di icone (`16`, `32`, `48`, `128` px).

### Miglioramenti (Changed)
- **Permessi ridotti al minimo**: rimosso `<all_urls>` e limitata l'esecuzione ai soli domini Substack (`https://*.substack.com/*`, `https://substack.com/*`), senza alcun permesso browser invasivo.
- **Riorganizzazione repository**: separazione ordinata tra codice attivo (`src/`) e archivio versioni (`versions/v0.1/`, `versions/v0.2/`, pacchetto `giast-subscript-v0.2.zip`).

---

## [v0.1] — 2026-12-02

### Rilascio iniziale (Initial Release)
- Estrazione e download della trascrizione in formato `.txt` pulito dalla pagina del singolo post video/podcast su Substack.
- Apertura ed espansione automatica della scheda `Transcript` tramite simulazione clic sul DOM.
- Rimozione dei minutaggi e formattazione automatica delle battute in paragrafi leggibili nominati con il titolo dell'articolo.
