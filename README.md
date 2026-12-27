# PDF2Study

[![Checks](https://github.com/uhfra/PDF2Study/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/uhfra/PDF2Study/actions/workflows/checks.yml) · [MIT license](LICENSE) · [Guida italiana](#italiano) · [JavaScript API](INTEGRATION.md)

**Turn a PDF into editable flashcards, then check each answer against the original page.** Your files stay on your device. No account, API key or upload required.

[**Try the English editor →**](https://pdf2study.fitpier2.chatgpt.site/#review)　·　[**Download the offline app**](https://github.com/uhfra/PDF2Study/raw/refs/heads/main/dist/PDF2Study.html)　·　[**Try 5 bugs in your browser**](https://pdf2study.fitpier2.chatgpt.site/try.html)

[![Page 1 of the sample PDF becomes a fill-in-the-blank card. The answer is chloroplasts. Open the interactive demo.](docs/example.svg)](https://pdf2study.fitpier2.chatgpt.site/#review)

### Try it with two pages of biology

1. Open the [English demo](https://pdf2study.fitpier2.chatgpt.site/#review). Four cards are ready to edit. To try the import yourself, download [leaves.pdf](examples/leaves.pdf) and select **Choose another PDF**.
2. On the card about stomata, change the front to “What do stomata do?” and the back to “Regulate gas exchange in leaves.” Check the source on page 2.
3. Exclude one card and choose **Download TSV**. You should get three rows. [Compare with the four original cards](examples/leaves.tsv). Choose JSON to keep the source passages too.

The full study app is in Italian. It also offers quizzes, summaries, concept maps and oral practice. Use PDFs with selectable text. Scans need OCR first.

If the offline editor helps you study, **star this repository** to find it again. [Report an extraction problem](https://github.com/uhfra/PDF2Study/issues/new?template=problema.md) with an invented example instead of sharing private notes.

## Make your first contribution

[Find unclaimed beginner issues](https://github.com/uhfra/PDF2Study/issues?q=is%3Aissue+is%3Aopen+no%3Aassignee+comments%3A0+label%3A%22good+first+issue%22) · [All help wanted](https://github.com/uhfra/PDF2Study/issues?q=is%3Aopen+is%3Aissue+label%3A%22help+wanted%22) · [Setup and tests](CONTRIBUTING.md#english)

[**Run a failing example in your browser →**](https://pdf2study.fitpier2.chatgpt.site/try.html) No setup needed. The examples use a fixed snapshot so you can compare them with the current code. Follow the issue link to check if a fix is already in progress.

| Area | Try this | Where to start |
| --- | --- | --- |
| PDF text | [Fix a split word](https://pdf2study.fitpier2.chatgpt.site/try.html#52) | [#52](https://github.com/uhfra/PDF2Study/issues/52) · `clean` in [study.mjs](src/study.mjs) |
| Duplicate passages | [Remove a bullet and compare](https://pdf2study.fitpier2.chatgpt.site/try.html#46) | [#46](https://github.com/uhfra/PDF2Study/issues/46) · `statementKey` in [study.mjs](src/study.mjs) |
| Concept maps | [Spot a lowercase acronym](https://pdf2study.fitpier2.chatgpt.site/try.html#53) | [#53](https://github.com/uhfra/PDF2Study/issues/53) · `mapView` and `saveNotes` in [app.mjs](src/app.mjs) |
| Error messages | [Explore the English editor](https://pdf2study.fitpier2.chatgpt.site/#review) | [#54](https://github.com/uhfra/PDF2Study/issues/54) · Explain why password-protected PDFs cannot be read. Use a mock reader. |
| Anki Desktop | [Write a short import guide](https://github.com/uhfra/PDF2Study/issues/31) | Exclude one sample card and verify the imported count. No JavaScript required. |

Check the latest comments before starting. If you get stuck, share a small invented example in the issue. Italian and English are both welcome.

## Italiano

**Ripassa i tuoi appunti direttamente nel browser.** Importa un PDF con testo selezionabile oppure incolla un paragrafo. L’app prepara una sintesi, flashcard, quiz e domande per l’orale. Per ogni estratto da PDF puoi risalire alla pagina di origine.

[**Apri PDF2Study online**](https://pdf2study.fitpier2.chatgpt.site) · [Scarica PDF2Study.html](https://github.com/uhfra/PDF2Study/raw/refs/heads/main/dist/PDF2Study.html) · [Guida in italiano](#come-iniziare) · [English guide](#english-guide)

### Dal PDF alla prima carta

| Esempio | Testo |
| --- | --- |
| Pagina 5 | La clorofilla delle foglie assorbe la luce del sole. |
| Fronte | La ______ delle foglie assorbe la luce del sole. |
| Retro | clorofilla (p. 5) |

Puoi cambiare la domanda, controllare il testo originale ed escludere le carte che non ti servono prima di scaricarle.

## Come iniziare

1. [Apri l’app](https://pdf2study.fitpier2.chatgpt.site) dal telefono o dal computer. Puoi usarla senza registrarti. Per l’uso offline, salva il file HTML sul computer e aprilo con un browser recente. Se GitHub mostra il codice, usa **Download raw file**.
2. Scegli **Prova un esempio sulla fotosintesi** per esplorare le cinque modalità. Per studiare il tuo materiale, scegli **Carica PDF** o **Incolla testo**.
3. Leggi la sintesi e prova a completare le frasi senza guardare le risposte. Alla fine puoi ripetere solo le carte da ripassare o i quiz sbagliati.
4. Con **Rivedi ed esporta carte** puoi correggere o escludere singole carte, poi salvarle in TSV o JSON.
5. Scegli **Esporta appunti** per salvare la sintesi, le flashcard e le associazioni in un file di testo. Chiudendo la scheda perdi i progressi.

Il file contiene anche il lettore PDF. Funziona offline, senza account, chiavi API o servizi di intelligenza artificiale. L’app elabora il documento in memoria e non lo invia a un server.

### Cosa aspettarsi

| Modalità | Come funziona |
| --- | --- |
| Sintesi | Seleziona fino a 3, 6 o 10 frasi originali, in ordine di lettura. |
| Flashcard | Nasconde una parola nella frase. Mostra la soluzione e il contesto dopo il tentativo. |
| Quiz | Chiede quale parola compariva nel testo. Le alternative provengono da altri passaggi. |
| Orale | Propone due termini da collegare a voce e mostra l’estratto per l’autovalutazione. |
| Mappa | Raggruppa termini presenti nella stessa frase. Apri un gruppo per leggere la fonte. |

**Limiti della versione web** — L’app legge fino a 20 MB, 120 pagine e 500.000 caratteri. Non esegue OCR. Per le scansioni, riconosci prima il testo con uno strumento dedicato. L’app riordina due colonne di prosa quando le righe e lo spazio fra le colonne sono regolari. Tabelle, intestazioni a tutta larghezza e impaginazioni irregolari possono conservare l’ordine originale del PDF, che può essere impreciso. I numeri di pagina seguono il file PDF, inclusa l’eventuale copertina. Testi molto brevi possono offrire solo flashcard. La mappa mostra co-occorrenze e l’orale richiede autovalutazione.

## English guide

PDF2Study is a small, offline study aid with an Italian interface. It runs from a single HTML file. [Try the web app](https://pdf2study.fitpier2.chatgpt.site) or download the [standalone build](https://github.com/uhfra/PDF2Study/raw/refs/heads/main/dist/PDF2Study.html), open it in a recent desktop browser and try the built-in photosynthesis lesson.

The app extracts sentences using PDF.js and the browser’s Italian sentence segmenter. It ranks them using document frequency and length, selects passages from different pages, then restores source order. The same source passages support fill-in-the-blank cards, vocabulary quizzes, oral prompts and word associations. Answers in a quiz refer to the wording of the original text. The tool does not verify facts, infer causal relationships or grade spoken answers.

Two aligned columns of wrapped prose are read down the left column first. Tables, full-width headings and irregular layouts can retain the PDF’s original item order, so check the extracted passages against the source.

### Use the study engine in your project

[Try the editable flashcards](https://pdf2study.fitpier2.chatgpt.site/#review) · [Integration guide and examples](INTEGRATION.md) · [Contributor guide](CONTRIBUTING.md)

Version 0.3.1 exposes a JavaScript API for turning text or PDF bytes into plain JSON data. Reuse summaries, page references, quiz answer indexes and two-column flashcards without embedding the user interface. The package can be installed from GitHub.

Try the example above in a Node.js project after installing with `npm install github:uhfra/PDF2Study`.

```js
import {createDeck, toTsv} from 'pdf2study';

const deck = createDeck([
  {page: 5, text: 'La clorofilla delle foglie assorbe la luce del sole.'}
]);
console.log(toTsv(deck));
```

[Share an integration or report a blocker](https://github.com/uhfra/PDF2Study/issues/new?template=integration.md) if you are testing PDF2Study in another app. A short example helps us reproduce import and export issues.

### Development

Use Node.js 22.13 or newer with npm. From the repository root, run

```sh
npm install
npm test
npm run build
```

Open `dist/PDF2Study.html` to use the result. The build embeds the PDF.js library and worker along with their license. No web server is required. Edit the sources and rebuild the HTML before submitting changes.

| Path | Purpose |
| --- | --- |
| `src/study.mjs` | PDF text extraction, sentence ranking and exercises |
| `src/app.mjs` | Import controls, practice sessions, review and export |
| `src/index.html` and `src/theme.css` | Accessible controls, responsive layout and original SVG artwork |
| `tests` | Node tests for PDF parsing, study logic and interface state using DOM doubles |

### Contributing

[Segnala un problema](https://github.com/uhfra/PDF2Study/issues/new?template=problema.md) in italiano o in inglese. Descrivi il risultato che ti aspettavi e usa solo esempi inventati. Le segnalazioni sono pubbliche.

Issues and pull requests are welcome. Use a short invented sample to reproduce a problem. Keep private schoolwork and copyrighted handouts out of issues and commits. Include the browser version, expected result and actual result. For changes to the study engine, add a regression test.

### License

Original code and artwork are available under the [MIT License](LICENSE). The standalone build includes [Mozilla PDF.js](https://github.com/mozilla/pdf.js) under Apache-2.0. Both notices are included under **Come funziona → Licenze e crediti**.
