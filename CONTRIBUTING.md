# Contribuire a PDF2Study

Il progetto accoglie contributi in italiano e in inglese. Inizia con `npm install` e `npm test` su Node.js 22.13 o successivo. Scegli un problema reale e descrivi un caso riproducibile con dati inventati.

## Da dove iniziare

Consulta le [segnalazioni aperte](https://github.com/uhfra/PDF2Study/issues) e verifica se qualcuno ci sta già lavorando. Per un primo contributo cerca [good first issue](https://github.com/uhfra/PDF2Study/issues?q=is%3Aissue+is%3Aopen+no%3Aassignee+label%3A%22good+first+issue%22).

Se vuoi vedere come si passa da un esempio a un test, guarda le correzioni per [abbreviazioni italiane](https://github.com/uhfra/PDF2Study/pull/4), [accessibilità del quiz](https://github.com/uhfra/PDF2Study/pull/5) e [PDF con due colonne](https://github.com/uhfra/PDF2Study/pull/6).

## Prima della pull request

1. Controlla se il problema è già stato segnalato. Non allegare appunti privati.
2. Descrivi il comportamento osservato e quello atteso. Includi un test o una procedura riproducibile.
3. Esegui `npm test`. Se tocchi il programma web, esegui anche `npm run build` e verifica l’HTML generato.
4. Mantieni locale l’elaborazione dei documenti. Evita telemetria, servizi esterni e caricamenti automatici.

## English

[First issues without an assignee](https://github.com/uhfra/PDF2Study/issues?q=is%3Aissue+is%3Aopen+no%3Aassignee+label%3A%22good+first+issue%22) · [All unassigned issues](https://github.com/uhfra/PDF2Study/issues?q=is%3Aissue+is%3Aopen+no%3Aassignee) · [Open pull requests](https://github.com/uhfra/PDF2Study/pulls)

Pick an issue that fits your interests. Read the latest comments and check for a pull request before starting. If you want to take it on, leave a short comment describing what you plan to try. Contributions in Italian and English are welcome.

| Area | Start with | Focused test |
| --- | --- | --- |
| Keyboard navigation and study modes | `src/app.mjs` | `node --test tests/interface.test.mjs` |
| Flashcard review and export | `src/editor.mjs`, `src/review.mjs` | `node --test tests/review.test.mjs` |
| PDF reading order and sentence boundaries | `src/study.mjs` | `node --test tests/study.test.mjs` |
| JSON, TSV and command line | `src/deck.mjs`, `examples/flashcards.mjs` | `node --test tests/deck.test.mjs` |

### Explore the examples

[Open five interactive cases](https://pdf2study.fitpier2.chatgpt.site/try.html) or serve the current checkout from its root with `python3 -m http.server 8000 --bind 127.0.0.1` and visit [the local page](http://127.0.0.1:8000/try.html). The local version imports the source modules directly. After editing a module, reload and compare the result with the published snapshot. Add a regression test for the case you fixed.

### First test in a fresh clone

With Node.js 22.13+ you can run the flashcard review tests before installing anything else. From the repository root, run

```sh
node --test tests/review.test.mjs
```

These tests use a mock PDF reader. No personal documents or API keys are needed. To try your own input, paste this in a terminal in the same folder.

```sh
node --input-type=module -e "
import {reviewCards} from 'pdf2study/review'
const deck = reviewCards([{prompt:'Capital of Italy?', answer:'Rome'}])
deck.update(0, {answer: ' '})
console.log(deck.invalidIndex)
deck.reset(0)
console.log(deck.result()[0].back)
"
```

You should see `0` (the first card is incomplete), then `Rome`. Replace the space with `String.fromCodePoint(0x200B)` to explore [the invisible answer case](https://github.com/uhfra/PDF2Study/issues/41). If you are new to pull requests, push your test to a branch on your fork and open a draft against `uhfra/PDF2Study:main`. Include the command, expected result and actual result so someone else can reproduce it.

### Run locally

Fork the repository and clone your fork. With Node.js 22.13 or newer, run these commands from the project root.

```sh
npm install --no-package-lock
npm test
npm run build
```

Open `dist/PDF2Study.html` in your browser and choose **Prova un esempio sulla fotosintesi**. For the English review screen, append `#review` to the file URL.

### Send a change

- Reproduce the problem with invented text. Keep real student documents, private data and local file paths out of public issues.
- Change the source files. For browser changes, rebuild and include the generated HTML. Keep document processing local.
- Tell reviewers what changed and how you tested it. A useful example is [the chapter reference fix](https://github.com/uhfra/PDF2Study/pull/9), which covers both the intended result and cases that must stay separate.

Trying the library in another project? [Share a reproducible integration problem](https://github.com/uhfra/PDF2Study/issues/new?template=integration.md).
