# Changelog — Giast SubScript

Tutte le modifiche rilevanti a **Giast SubScript** sono documentate in questo file.

---

## [v0.3] — 2026-12-08

### Novità (Added)
- **Pulsante "Copia negli appunti" (`Copia` → `✓ Copiato!`)**: nuovo pulsante rapido accanto al download sia nella pagina del singolo video sia sulle card delle pagine elenco/dirette, ideale per incollare subito la trascrizione in ChatGPT, Gemini, Claude, Obsidian o Notion senza passare da file sul disco.
- **Formattazione intelligente in Markdown (`.md`) con intestazione**: i file scaricati (e il testo copiato) vengono ora generati in formato `.md` strutturato con Titolo H1 (`# Titolo`), **Autore**, **Data di pubblicazione**, **Link originale** e paragrafi leggibili con speaker evidenziati.
- **Opzione "Includi timestamp" nel Popup**: nuova casella `[ ] Includi timestamp (es. [02:15])` salvata in `chrome.storage.local` (disattivata di default per avere testo pulito, attivabile con un clic con effetto immediato anche sulle schede già aperte).
- **Supporto ai domini personalizzati di Substack + Menu Contestuale**:
  - Rilevamento automatico dei metadati/player Substack anche sulle newsletter ospitate su dominio proprio (es. `newsletter.nomesito.it`), senza attivare alcun `MutationObserver` sui siti non-Substack.
  - Nuova voce nel menu del tasto destro **"Scarica trascrizione Substack (.md)"** (`background.js`) utilizzabile sia sulla pagina sia cliccando col destro sul link di un episodio.
- **Cache di sessione in-memory**: copiare una trascrizione già scaricata (o riscaricarla dopo aver cambiato l'opzione timestamp) è ora istantaneo senza ulteriori richieste di rete.

---

## [v0.2.1] — 2026-12-02

### Novità e rifiniture (Patch)
- Aggiunto file `LICENSE` (licenza open-source **MIT**) per il repository pubblico su GitHub.
- Aggiunti i metadati ufficiali `author` e `homepage_url` (`https://www.giast.com`) in `manifest.json` per la scheda dettagli di Chrome/Edge/Brave.
- Aggiornati set di icone scontornate, banner del progetto e pacchetto di rilascio `giast-subscript-v0.2.1.zip`.

---

## [v0.2] — 2026-12-02

### Novità (Added)
- **Download diretto dalle pagine elenco, archivio e dirette**: inserimento automatico tramite `MutationObserver` di un pulsante compatto **Scarica Trascrizione** su ogni card video/podcast nelle pagine elenco (es. `/dirette`, `/live`, `/video`, `/podcast`, `/archive`, incluso supporto a parametri come `?sort=new` e allo scorrimento infinito).
- **Estrazione in background solo al clic**: recupero on-demand della trascrizione tramite `fetch(postUrl, { credentials: 'include' })`, `DOMParser`, dati `window._preloads` e tracce sottotitoli senza effettuare richieste preventive durante la navigazione.
- **Feedback di stato sul pulsante**: indicatori chiari direttamente sulla card (`Scaricamento...` → `Scaricato!` oppure `Nessuna trascrizione`).
- **Popup informativo a tema scuro**: nuova finestra popup minimale (`popup.html`, `popup.css`, `popup.js`) con versione corrente, guida rapida d'uso, link al sito dell'autore, link donazioni e disclaimer.
- **Nuova identità e icone**: rinominata l'estensione in **Giast SubScript — Video Transcript Downloader for Substack** (`short_name`: `Giast SubScript`) con set completo di icone (`16`, `32`, `48`, `128` px).

---

## [v0.1] — 2026-12-02

### Rilascio iniziale (Initial Release)
- Estrazione e download della trascrizione dalla pagina del singolo post video/podcast su Substack.
- Apertura ed espansione automatica della scheda `Transcript` tramite simulazione clic sul DOM.
- Rimozione dei minutaggi e formattazione automatica delle battute in paragrafi leggibili nominati con il titolo dell'articolo.
