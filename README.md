# Giast SubScript — Video Transcript Downloader for Substack

**Extract and download clean `.txt` transcripts from Substack videos, podcasts, and live streams — 100% locally in your browser.**

![Giast SubScript Banner](banner.jpg)

🌐 **[English](#-english)** | 🇮🇹 **[Italiano](#-italiano)**

---

## 🇬🇧 English

### What is Giast SubScript?
**Giast SubScript** is a lightweight, free, and open-source browser extension (Manifest V3) for Chromium-based browsers (Chrome, Edge, Brave, Vivaldi, Opera).

It adds a one-click **Download Transcript** button to Substack so you can save clean, readable `.txt` transcripts stripped of raw timestamps — both:
- **Inside individual video/podcast posts** (`/p/...`), right next to the *Transcript* tab or post title.
- **Directly on archive, section, and live-stream list pages** (such as `/dirette`, `/live`, `/video`, `/podcast`, `/archive`, including filtered views like `?sort=new` and infinite scrolling), without even opening each post manually.

### How It Works & Privacy
- **100% Local Processing**: Everything happens directly inside your browser. There are **no external servers, no third-party APIs, no analytics, and zero data collection**.
- **On-Demand Only**: On list and archive pages, Giast SubScript never pre-fetches posts in the background. A request (`fetch` with your existing Substack session) is made **only when you click** the download button on a specific video card.
- **Minimal Permissions**: No invasive browser permissions (`tabs`, `history`, `cookies`, `downloads`, or `<all_urls>` are **not** requested). Content scripts run exclusively on Substack pages.
- **Clean Output**: Timestamps (`00:00`, `01:23:45`) are automatically stripped and fragmented auto-captions are merged into natural, readable paragraphs saved as `<Video Title>.txt`.

### Quick Installation from GitHub (3 Steps)
1. **Download & Extract**: Go to the **[Releases](../../releases)** page of this repository, download `giast-subscript-v0.2.1.zip`, and extract it into a folder on your computer.
2. **Open Extensions**: Open Chrome (or Edge / Brave), navigate to `chrome://extensions/`, and enable the **Developer mode** toggle in the top-right corner.
3. **Load Unpacked**: Click **Load unpacked** in the top-left corner and select the extracted folder (or the `src/` folder if you cloned this repository).

### Repository Structure
```text
├── src/                      # Active source files (latest version: v0.2.1)
│   ├── icons/                # Extension icons (16, 32, 48, 128 px)
│   ├── manifest.json         # Manifest V3 configuration
│   ├── content.js            # Single-post & list/live card transcript extractor
│   ├── popup.html            # Extension dark-theme popup markup
│   ├── popup.css             # Popup styles
│   └── popup.js              # Popup logic & configurable links
├── versions/                 # Version archive & release packages
│   ├── v0.1/                 # Archived v0.1 (single post downloader)
│   ├── v0.2/                 # Archived v0.2 (archive/live cards & popup)
│   ├── v0.2.1/               # Archived v0.2.1 snapshot
│   └── giast-subscript-v0.2.1.zip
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

Permette di estrarre e scaricare gratuitamente le trascrizioni dei video, podcast e dirette di Substack in un file `.txt` pulito e formattato in paragrafi leggibili (senza minutaggi superflui), agendo in due modalità:
- **Dalla pagina del singolo video/post** (`/p/...`), tramite il pulsante `Scarica Trascrizione (.txt)` posizionato accanto alla scheda *Transcript* o al titolo dell'articolo.
- **Direttamente dalle pagine elenco, archivio e dirette** (es. URL contenenti `/dirette`, `/live`, `/video`, `/podcast`, `/archive`, inclusi parametri come `?sort=new` e le card caricate tramite scorrimento infinito), tramite un pulsante compatto `Scarica Trascrizione` su ciascuna card video.

### Come funziona e Privacy
- **100% in locale nel tuo browser**: l'estrazione e la pulizia del testo avvengono interamente sul tuo dispositivo. **Nessun server esterno, nessuna API di terze parti, nessun tracciamento e nessuna raccolta dati.**
- **Zero richieste inutili**: nelle pagine elenco/dirette non viene effettuata alcuna chiamata automatica in background. La pagina del video viene letta tramite `fetch` **esclusivamente nel momento in cui clicchi** sul pulsante di quella specifica card.
- **Permessi minimi e trasparenti**: l'estensione non richiede alcun permesso invasivo sul browser e opera unicamente sulle pagine Substack.

### Installazione rapida da GitHub (3 passaggi)
1. **Scarica ed estrai**: vai nella sezione **[Releases](../../releases)** di questo repository, scarica il file `giast-subscript-v0.2.1.zip` ed estrailo in una cartella sul tuo PC.
2. **Apri le Estensioni**: apri Chrome (o Edge / Brave), digita `chrome://extensions/` nella barra degli indirizzi e attiva l'interruttore **Modalità sviluppatore** in alto a destra.
3. **Carica l'estensione**: clicca su **Carica estensione non pacchettizzata** (*Load unpacked*) in alto a sinistra e seleziona la cartella appena estratta (oppure la cartella `src/` se hai clonato l'intero repository).

### Info, Autore e Supporto
- **Sito dell'autore**: [https://www.giast.com](https://www.giast.com)
- **Donazioni volontarie**: se questo strumento ti è utile e vuoi supportarne lo sviluppo, puoi offrire un contributo libero qui: **[https://www.paypal.biz/gianlucastorani](https://www.paypal.biz/gianlucastorani)**

> **Nota legale:** *Independent tool, not affiliated with Substack Inc. (Strumento indipendente, non affiliato con Substack Inc.)*
