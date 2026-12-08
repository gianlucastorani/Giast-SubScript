# Giast SubScript — Video Transcript Downloader for Substack

**Extract, download, or copy clean Markdown (`.md`) transcripts from Substack videos, podcasts, and live streams — 100% locally in your browser.**

![Giast SubScript Banner](banner.jpg)

🌐 **[English](#-english)** | 🇮🇹 **[Italiano](#-italiano)**

---

## 🇬🇧 English

### What is Giast SubScript?
**Giast SubScript** is a lightweight, free, and open-source browser extension (Manifest V3) for Chromium-based browsers (Chrome, Edge, Brave, Vivaldi, Opera).

It adds one-click **Download (`.md`)** and **Copy to Clipboard** buttons to Substack so you can save or paste clean, structured transcripts — everywhere Substack runs:
- **Inside individual video/podcast posts** (`/p/...`), right next to the *Transcript* tab or post title.
- **Directly on archive, section, and live-stream list pages** (such as `/dirette`, `/live`, `/video`, `/podcast`, `/archive`, including `?sort=new` and infinite scrolling), without opening each post manually.
- **On Custom Substack Domains** (e.g., `newsletter.yoursite.com`), via automatic Substack player/metadata detection plus a handy right-click context menu item (*"Scarica trascrizione Substack (.md)"*).

### Key Features in v0.3
- **One-Click Copy to Clipboard (`Copia` → `✓ Copiato!`)**: Paste the formatted transcript straight into ChatGPT, Gemini, Claude, Obsidian, or Notion without downloading and deleting temporary files.
- **Smart Markdown (`.md`) with Metadata Header**: Generates ready-to-archive Markdown files complete with `# Video Title`, **Author**, **Publication Date**, **Original Link**, bold speaker labels, and readable paragraphs.
- **Optional Timestamps Toggle**: Choose between clean prose (default) or timestamped blocks (`[02:15]`) directly from the extension popup (`chrome.storage.local`).

### How It Works & Privacy
- **100% Local Processing**: Everything happens directly inside your browser. There are **no external servers, no third-party APIs, no analytics, and zero data collection**.
- **On-Demand & Zero Overhead**: On list pages, posts are fetched **only when you click** a card's button (with in-memory caching so copying right after downloading is instant). On non-Substack websites, the script exits immediately without attaching any DOM observer.

### Quick Installation from GitHub (3 Steps)
1. **Download & Extract**: Go to the **[Releases](../../releases)** page of this repository, download `giast-subscript-v0.3.zip`, and extract it into a folder on your computer.
2. **Open Extensions**: Open Chrome (or Edge / Brave), navigate to `chrome://extensions/`, and enable the **Developer mode** toggle in the top-right corner.
3. **Load Unpacked**: Click **Load unpacked** in the top-left corner and select the extracted folder (or the `src/` folder if you cloned this repository).

### Repository Structure
```text
├── src/                      # Active source files (latest version: v0.3)
│   ├── icons/                # Extension icons (16, 32, 48, 128 px)
│   ├── manifest.json         # Manifest V3 configuration
│   ├── background.js         # Context menu service worker
│   ├── content.js            # Single-post, archive card & custom-domain extractor
│   ├── popup.html            # Extension dark-theme popup markup
│   ├── popup.css             # Popup styles
│   └── popup.js              # Popup settings (timestamps) & configurable links
├── versions/                 # Version archive & release packages
│   ├── v0.1/                 # Archived v0.1 (single post downloader)
│   ├── v0.2/                 # Archived v0.2 (archive/live cards & popup)
│   ├── v0.2.1/               # Archived v0.2.1 (MIT license & final icons)
│   ├── v0.3/                 # Archived v0.3 snapshot
│   └── giast-subscript-v0.3.zip
├── banner.jpg                # Project presentation banner
├── CHANGELOG.md              # Version history
├── LICENSE                   # MIT Open-Source License
└── README.md                 # Documentation (EN / IT)
```

### Author, Info & Support
- **Author Website**: [https://www.giast.com](https://www.giast.com)
- **License**: Released under the [MIT License](LICENSE).
- **Voluntary Donations**: If Giast SubScript saves you time and you'd like to support its development, you can buy me a coffee here: **[https://www.paypal.biz/gianlucastorani](https://www.paypal.biz/gianlucastorani)**

> **Disclaimer:** *Independent tool, not affiliated with Substack Inc.*

---

## 🇮🇹 Italiano

### Cos'è Giast SubScript?
**Giast SubScript** è un'estensione browser gratuita, leggera e open-source (Manifest V3) compatibile con Chrome, Edge, Brave e tutti i browser basati su Chromium.

Permette di estrarre, **scaricare in Markdown (`.md`)** o **copiare negli appunti** le trascrizioni di video, podcast e dirette di Substack, formattate in paragrafi leggibili con intestazione completa:
- **Dalla pagina del singolo video/post** (`/p/...`), tramite i pulsanti `Scarica (.md)` e `Copia` accanto alla scheda *Transcript* o sotto il titolo dell'articolo.
- **Direttamente dalle pagine elenco, archivio e dirette** (es. `/dirette`, `/live`, `/video`, `/podcast`, `/archive`, inclusi parametri come `?sort=new` e scorrimento infinito), tramite i pulsanti compatti `Scarica Trascrizione` e `Copia` su ciascuna card video.
- **Anche sui domini personalizzati di Substack** (es. `newsletter.nomesito.it`), grazie al riconoscimento automatico dei metadati/player Substack e alla voce nel menu del tasto destro *"Scarica trascrizione Substack (.md)"*.

### Novità principali della v0.3
- **Pulsante "Copia negli appunti" (`Copia` → `✓ Copiato!`)**: incolla al volo la trascrizione in ChatGPT, Gemini, Claude, Obsidian o Notion senza dover aprire e poi cancellare file dal disco.
- **Markdown intelligente (`.md`) con intestazione**: ogni trascrizione include `# Titolo`, **Autore**, **Data di pubblicazione**, **Link originale** e testo suddiviso in paragrafi puliti.
- **Opzione "Con o senza minutaggi" nel Popup**: spunta `[ ] Includi timestamp (es. [02:15])` nel popup per scegliere in qualsiasi momento tra testo pulito (default) o paragrafi con riferimento temporale.

### Come funziona e Privacy
- **100% in locale nel tuo browser**: l'estrazione e la formattazione avvengono interamente sul tuo dispositivo. **Nessun server esterno, nessuna API di terze parti, nessun tracciamento e nessuna raccolta dati.**
- **Zero richieste inutili e zero impatto**: nelle pagine elenco la lettura tramite `fetch` avviene **solo al clic** sul pulsante della singola card (con cache in memoria per non ripetere il download se clicchi anche *Copia*). Sui siti non-Substack lo script termina subito senza attivare osservatori sul DOM.

### Installazione rapida da GitHub (3 passaggi)
1. **Scarica ed estrai**: vai nella sezione **[Releases](../../releases)** di questo repository, scarica il file `giast-subscript-v0.3.zip` ed estrailo in una cartella sul tuo PC.
2. **Apri le Estensioni**: apri Chrome (o Edge / Brave), digita `chrome://extensions/` nella barra degli indirizzi e attiva l'interruttore **Modalità sviluppatore** in alto a destra.
3. **Carica l'estensione**: clicca su **Carica estensione non pacchettizzata** (*Load unpacked*) in alto a sinistra e seleziona la cartella appena estratta (oppure la cartella `src/` se hai clonato l'intero repository).

### Info, Autore e Supporto
- **Sito dell'autore**: [https://www.giast.com](https://www.giast.com)
- **Licenza**: Rilasciato sotto [Licenza MIT](LICENSE).
- **Donazioni volontarie**: se questo strumento ti è utile e vuoi supportarne lo sviluppo, puoi offrire un contributo libero qui: **[https://www.paypal.biz/gianlucastorani](https://www.paypal.biz/gianlucastorani)**

> **Nota legale:** *Independent tool, not affiliated with Substack Inc. (Strumento indipendente, non affiliato con Substack Inc.)*
