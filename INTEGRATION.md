# PDF2Study integration guide

Use the engine from a Node.js 22.13+ project with ES modules. No API credentials, browser or remote PDF processing are required. The package is hosted in this GitHub repository. The `private` flag prevents accidental publication to the npm registry.

```sh
npm install github:uhfra/PDF2Study
```

Keep the commit resolved by your lockfile for reproducible installs. For a local checkout, run `npm install` and `npm pack` in the project root and install the resulting tarball in the consuming project.

## Text and page-aware input

```js
import {createDeck, toTsv} from 'pdf2study';

const deck = createDeck([
  {page: 2, text: 'Le radici delle piante assorbono acqua dal terreno.'},
  {page: 5, text: 'La clorofilla delle foglie assorbe la luce del sole.'}
], {summarySize: 2});

console.log(JSON.stringify(deck, null, 2));
console.log(toTsv(deck));
```

A string is also accepted as input. Page zero means unpaginated notes. Text selection is tuned for Italian. Source passages should contain complete sentences. Each selected sentence needs at least two distinct content words of four or more letters.

## PDF files

```js
import {readFile, writeFile} from 'node:fs/promises';
import {createPdfDeck} from 'pdf2study/pdf';
import {toTsv} from 'pdf2study';

const bytes = await readFile('lesson.pdf');
const deck = await createPdfDeck(bytes, {
  summarySize: 6,
  onProgress: (page, total) => console.error(page, total)
});
await writeFile('cards.tsv', toTsv(deck), {flag: 'wx'});
```

To study part of a PDF, pass an inclusive, one-based `pageRange` to either `createPdfDeck` or `previewPdf`. Omit it to read the entire document.

```js
const chapter = await createPdfDeck(bytes, {
  pageRange: {start: 2, end: 3},
  onProgress: (current, total) => console.log(current, total)
});
```

This reads only pages 2 and 3. Progress counts pages in the selection (`1, 2` then `2, 2`), while citations and TSV exports keep the original PDF page numbers. Use equal endpoints for a single page. Both endpoints must be integers with `1 <= start <= end <= PDF page count`. Invalid ranges reject with `RangeError`.

The 20 MB and 120-page limits apply to the whole PDF. The 500,000-character limit applies to text extracted from the selected pages.

You can also run [the command-line example](examples/flashcards.mjs) from the repository root with a local PDF or UTF-8 text file.

```sh
node examples/flashcards.mjs lesson.pdf > cards.tsv
```

Import as tab-separated plain text with two fields, front and back. Keep HTML disabled. The back includes the page number if known. Confirm both columns in your import preview.

## Data contract

| Field | Contents |
| --- | --- |
| `summary` | Source passages with `page` and `text`. The maximum is set by `summarySize`, an integer from 1 to 100. |
| `cards` | Up to 16 passages with a fill-in-the-blank `prompt` and the original `answer`. |
| `quiz` | Cards with at least two distractors. `correctIndex` is zero-based and points to the correct choice in `choices`. Save the generated object if you need stable option ordering. |
| `associations` | Up to six co-occurrence groups with a `term`, `related` words and the original passage. |

Input limits are 120 pages and 500,000 characters, plus 20 MB for PDFs. Empty or image-only PDFs require OCR. Treat all strings as untrusted document content and render them as plain text. If your application logs study material or sends it elsewhere, disclose that separately to your users.

## Reporting an integration

If you use the library in an independent open-source project, you can [share a link](https://github.com/uhfra/PDF2Study/issues/new) to the public import or dependency, the problem you solved and any limitations you found. Do not send user data or sample documents containing personal information.

## Optional browser preview

[Try the review screen](https://pdf2study.fitpier2.chatgpt.site/#review) with four example cards or your own file. Pass your configured PDF.js instance and keep the original attachment available even if extraction fails. No cards are saved automatically.

```js
import {previewPdf, reviewCards} from 'pdf2study/review';

export async function startReview(pdfjs, file) {
  if (file.size > 20000000) throw new RangeError('PDF exceeds 20 MB');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const deck = await previewPdf(pdfjs, bytes);
  return reviewCards(deck.cards);
}
```

Render `review.items` as editable fields. Use `review.update(0, {answer: 'chloroplasts'})` for a correction or `review.update(0, {include: false})` to skip a card. Restore it with `review.reset(0)`. Enable saving only when `review.count > 0 && review.invalidIndex === -1`. On confirmation, `review.result()` returns the selected cards with `front`, `back`, `page` and the original `source`. Discard the review on cancel. See the [editor implementation](src/editor.mjs).
