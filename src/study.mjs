// Sentence ranking and cloze cards. All page numbers refer to the input PDF.
const ignored = new Set(`anche ancora aveva avere abbiamo alla alle allo agli altra altri altro alcune alcuni caso come cosa così dalla dalle dallo dagli degli della delle dello dove dopo durante erano essere esso essa esse essi fare fatto fino forma hanno loro nelle nella nello negli ogni oltre parte perché possono prima primo quale quali quando quanto queste questi questa questo quella quello quindi senza sempre solo sono sotto sopra spesso stati stato sulla sulle sullo sugli tale tutti tutte viene vengono molto più mentre modo detto cioè così tramite attraverso circa esempio detta maggior infatti stesso stessa proprio secondo dell nell sull dall degli dalla senza tramite varie molti molte possibile
about after also been before being between both called could each first from have into more most often only other over same some such than that their them then there these they this through under used were what when where which while will with would`.split(/\s+/));

const wordPattern = /\p{L}[\p{L}\p{M}]{2,}/gu;
// Common Italian words and references can also be capitalized in notes.
const shortWords = new Set('art cap che chi con cui dai dal dei del due era fig fra gli hai nei nel non pag per poi sia sul tra tre una uno via'.split(' '));

function tokens(sentence) {
  return [...sentence.matchAll(wordPattern)]
    .map(m => ({word:m[0], key:m[0].toLowerCase()}))
    .filter(({word,key}) => !ignored.has(key) && (word.length>=4 ||
      (/^[A-Z]{3}$/.test(word) && !/^[IVXLCDM]+$/.test(word) && !shortWords.has(key))));
}

export function clean(text) {
  return text.normalize('NFKC')
    .replace(/(\p{L})\u00ad\r?\n[ \t]*(?=\p{L})/gu, '$1')
    .replace(/\u00ad/g, '')
    .replace(/(\p{L})-\s*\n\s*(?=\p{Ll})/gu, '$1')
    .replace(/[ \t]+/g, ' ').trim();
}

function splitText(text) {
  const segments = new Intl.Segmenter('it', {granularity:'sentence'});
 return clean(text).split(/\n\s*\n|\n(?=[ \t]*[•▪])/u).flatMap(block => {
    const sentences = [];
    for (const {segment} of segments.segment(block.replace(/\s+/g,' '))) {
      const next = segment.trim();
      const last = sentences.at(-1);
      // ICU can split after an abbreviated title or before a Roman chapter number.
      const title = last && /(?:^|[^\p{L}\p{M}])(?:prof|dott)\.$/iu.test(last) && /^\p{Lu}[\p{L}\p{M}]/u.test(next);
      const englishTitle = last && /(?:^|[^\p{L}\p{M}])dr\.$/iu.test(last) &&
        /^\p{Lu}[\p{L}\p{M}]/u.test(next) &&
        !/^(?:The|This|That|These|Those|They|He|She|It|We|An|However|Meanwhile)\b/u.test(next);
      const chapter = last && /(?:^|[^\p{L}\p{M}])cap\.$/iu.test(last) && /^[IVXLCDM]+(?![\p{L}\p{M}\p{N}])/u.test(next);
      if (title || englishTitle || chapter) {
        sentences[sentences.length-1] = last+' '+next;
      } else if (next) {
        sentences.push(next);
      }
    }
    return sentences;
  });
}

// Only reorder a regular row-major layout with a shared gutter and wrapped prose.
function splitColumns(items) {
  const rows = [];
  for (const item of items) {
    if (!item.str.trim()) continue;
    const [, b, c, , x, y] = item.transform;
    if (b || c || (item.dir && item.dir !== 'ltr')) return;
    const row = rows.at(-1);
    if (row && Math.abs(y-row.y) <= row.h*.35) {
      if (x < row.items.at(-1).transform[4]) return;
      row.items.push(item);
    } else {
      if (row && y >= row.y) return;
      rows.push({y,h:Math.max(1,item.height),items:[item]});
    }
  }
  if (rows.length < 2) return;

  const columns = [[],[]];
  let starts, leftEdge = -Infinity, rightEdge = Infinity;
  for (const {h,items} of rows) {
    let split;
    for (let i = 1; i < items.length; i++) {
      const prev = items[i-1];
      if (items[i].transform[4]-prev.transform[4]-prev.width >= 4*h) {
        if (split !== undefined) return;
        split = i;
      }
    }
    if (split === undefined) return;
    const x = [items[0].transform[4],items[split].transform[4]];
    starts ??= x;
    if (x.some((pos,i)=>Math.abs(pos-starts[i]) > h)) return;
    const left = items.slice(0,split);
    for (const item of left) leftEdge = Math.max(leftEdge,item.transform[4]+item.width);
    rightEdge = Math.min(rightEdge,x[1]);
    if (rightEdge-leftEdge < 4*h) return;
    columns[0].push(left);
    columns[1].push(items.slice(split));
  }
  // A repeated gap may also be a table. Look for a wrap in each column.
  for (const column of columns) {
    if (!/^\p{Lu}/u.test(column[0][0].str.trim()) ||
        /[.!?]$/u.test(column[0].at(-1).str.trim()) ||
        !/^\p{Ll}/u.test(column[1][0].str.trim()) ||
        !/[.!?]$/u.test(column.at(-1).at(-1).str.trim())) return;
  }
  return columns.map(column=>column.flat());
}

export function readLines(items) {
  const columns = splitColumns(items);
  return columns ? columns.map(joinRuns).join('\n\n') : joinRuns(items);
}

function joinRuns(items) {
  let prev, result = '';
  for (const item of items) {
    if (!item.str) continue;
    const [, , , , x, y] = item.transform;
    if (prev) {
      const dy = Math.abs(prev.transform[5]-y);
      const h = Math.max(1, item.height, prev.height);
      if (dy > 1.65*h) result += '\n\n';
      else if (prev.hasEOL || dy > h*.55) result += '\n';
      else if (x-prev.transform[4]-prev.width > h*.1) result += ' ';
    }
    result += item.str;
    prev = item;
  }
  return clean(result);
}

function statementKey(line) {
  const body = line.replace(/\s+/g, ' ').trim().replace(/[.!…]+$/u, '');
  return body.endsWith('?') ? body.replace(/[.!…?]+$/u, '') + '?' : body;
}

export function study(pages, limit=6) {
  const sentences = [], seen = new Set(), counts = new Map();
  for (const {text,page} of pages) {
    for (const line of splitText(text)) {
      const key = statementKey(line);
      if (line.length < 20 || line.length > 650 || seen.has(key)) continue;
      const terms = tokens(line);
      const keys = new Set(terms.map(t=>t.key));
      if (keys.size < 2) continue;
      seen.add(key);
      for (const word of keys) counts.set(word, (counts.get(word)||0)+1);
      sentences.push({text:line,page,terms,keys,id:sentences.length});
    }
  }
  if (!sentences.length) throw Error('Non trovo frasi complete. Prova con un testo più lungo e con la punteggiatura.');
  const weight = k => Math.log2(1+counts.get(k)) + Math.min(k.length,12)/20;
  const ranked = sentences.map(s => {
    const score = [...s.keys].reduce((sum,k)=>sum+weight(k),0) / (s.keys.size**.81);
    return {...s, score:score/(1+Math.abs(s.text.length-110)/500)};
  }).sort((a,b)=>b.score-a.score);
  // Give different pages a chance before filling in more detail.
  const selected = [], usedPages = new Set();
  for (const s of ranked) {
    if (selected.length >= limit) break;
    if (!usedPages.has(s.page)) {selected.push(s); usedPages.add(s.page);}
  }
  for (const s of ranked) {
    if (selected.length >= limit) break;
    if (!selected.includes(s)) selected.push(s);
  }
  const summary = selected.sort((a,b)=>a.id-b.id);
  const cards = [], used = new Set();
  for (const s of [...summary,...ranked]) {
    if (cards.length >= 16) break;
    if (cards.some(c=>c.id === s.id)) continue;
    const candidates = s.terms.filter(t=>!used.has(t.key))
      .sort((a,b)=>weight(b.key)-weight(a.key));
    // The length bonus otherwise favors ordinary words over short acronyms.
    const term = candidates.find(t=>t.word.length===3) ?? candidates[0];
    if (!term) continue;
    used.add(term.key);
    // A lowercase repetition may not have qualified as a term on its own.
    const prompt = s.text.replace(wordPattern, word=>word.toLowerCase()===term.key?'______':word);
    cards.push({...s, prompt, answer:term.word, key:term.key});
  }
  const quiz = [];
  const vocabulary = [...counts.keys()].sort((a,b)=>weight(b)-weight(a));
  for (const card of cards) {
    const alternatives = [];
    for (const word of vocabulary) {
      if (!card.keys.has(word)) alternatives.push(word);
      if (alternatives.length === 3) break;
    }
    if (alternatives.length >= 2) quiz.push({...card,choices:shuffle([card.key,...alternatives])});
  }
  // An edge means only that the words appear in the same source sentence.
  const map = cards.slice(0,6).map(card=>({
    ...card, related:[...card.keys].filter(k=>k!==card.key).sort((a,b)=>weight(b)-weight(a)).slice(0,3)
  }));
  return {summary,cards,quiz,map};
}

export function shuffle(items) {
  const result = [...items];
  for (let i=result.length-1;i>0;i--) {
    const j = Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}

function pageBounds(pageRange, numPages) {
  if (pageRange === undefined) return {start:1,end:numPages};
  const {start,end} = pageRange ?? {};
  if (!Number.isInteger(start) || !Number.isInteger(end) || start<1 || end<start || end>numPages) {
    throw new RangeError(`pageRange requires integer pages with 1 <= start <= end <= ${numPages}`);
  }
  return {start,end};
}

export async function readPdf(pdfjs, bytes, onProgress=()=>{}, pageRange) {
  const task = pdfjs.getDocument({data:bytes, isEvalSupported:false, useSystemFonts:true, useWasm:false, disableFontFace:true});
  try {
    const doc = await task.promise;
    if (doc.numPages>120) throw Error('Scegli un documento di massimo 120 pagine.');
    const {start,end} = pageBounds(pageRange,doc.numPages);
    const pages = [];
    let total = 0;
    for (let page=start; page<=end; page++) {
      // Progress counts selected pages. Citations keep the PDF's page numbers.
      onProgress(page-start+1,end-start+1);
      const sheet = await doc.getPage(page);
      try {
        const text = readLines((await sheet.getTextContent()).items);
        total += text.length;
        if (total > 500000) throw Error('Documento troppo lungo. Dividilo in capitoli e riprova.');
        pages.push({text,page});
      } finally { sheet.cleanup(); }
    }
    if (!total) throw Error('Non trovo testo selezionabile. Per le scansioni esegui prima il riconoscimento del testo (OCR).');
    return pages;
  } finally { await task.destroy(); }
}
