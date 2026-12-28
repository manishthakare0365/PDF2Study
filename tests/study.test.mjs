import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {study,clean,readLines,readPdf,shuffle} from '../src/study.mjs';

const pages = [
  {page:1,text:'La clorofilla delle piante assorbe la luce visibile. La luce solare fornisce energia alle piante.'},
  {page:2,text:'Le radici delle piante assorbono acqua e sali minerali. Le foglie contengono clorofilla.'}
];

test('Italian letters, discretionary hyphens and ligatures',()=>{
  assert.equal(clean('  La  velo-\ncità di diﬀusione  '),'La velocità di diffusione');
  assert.equal(clean('co\u00adstante'),'costante');
});
test('PDF text runs are reassembled without separating syllables',()=>{
  const run = (str,x,y,width)=>({str,transform:[1,0,0,1,x,y],width,height:10});
  assert.equal(readLines([run('Luce',0,50,24),run('sola-',28,50,25),run('re',0,38,10)]),'Luce solare');
});
const run = (str,x,y,width,extra={})=>({str,transform:[12,0,0,12,x,y],width,height:12,...extra});
const columnRuns = [
  run('La luce alimenta',40,720,90),run('Le radici assorbono',320,720,108),
  run('la fotosintesi delle foglie.',40,706,125),run('acqua dal terreno.',320,706,95)
];
const columnText = 'La luce alimenta\nla fotosintesi delle foglie.\n\nLe radici assorbono\nacqua dal terreno.';
test('row-major two-column runs retain both paragraphs and their source page',()=>{
  const text = readLines(columnRuns);
  assert.equal(text,columnText);
  assert.deepEqual(study([{text,page:4}]).summary.map(x=>[x.text,x.page]),[
    ['La luce alimenta la fotosintesi delle foglie.',4],
    ['Le radici assorbono acqua dal terreno.',4]
  ]);
});
test('one-off wide spaces and ambiguous layouts keep the original order',()=>{
  const ledger = [run('Materia',40,720,50),run('Valutazione',320,720,72),
    run('Fisica',40,706,38),run('Ottimo',320,706,42)];
  assert.equal(readLines(ledger),'Materia Valutazione\nFisica Ottimo');
  const columnMajor = [columnRuns[0],columnRuns[2],columnRuns[1],columnRuns[3]];
  assert.equal(readLines(columnMajor),columnText.replace('\n\n','\n'));
  assert.equal(readLines([run('Appunti di botanica',40,754,130),...columnRuns]),
    'Appunti di botanica\n\nLa luce alimenta Le radici assorbono\nla fotosintesi delle foglie. acqua dal terreno.');
  assert.equal(readLines([run('Una colonna del testo',40,720,115),run('resta in ordine.',320,720,80),
    run('Il paragrafo continua.',40,706,125)]),'Una colonna del testo resta in ordine.\nIl paragrafo continua.');
  assert.equal(readLines([...columnRuns.slice(0,2),...columnRuns.slice(2,3),
    run('acqua dal terreno.',380,706,95)]),'La luce alimenta Le radici assorbono\nla fotosintesi delle foglie. acqua dal terreno.');
});
test('summary covers both pages and retains original order',()=>{
  const {summary}=study(pages,2);
  assert.deepEqual(summary.map(s=>s.page),[1,2]);
  for(const s of summary) assert.ok(pages[s.page-1].text.includes(s.text));
});
test('Italian academic titles keep the following names in summaries and cards',()=>{
  const sentences = [
    'Il prof. Rossi insegna storia romana nella scuola superiore.',
    'La legge è citata dal dott. Bianchi nella relazione annuale.',
    'La biblioteca conserva i manoscritti medievali originali.'
  ];
  const {summary,cards} = study([{page:1,text:sentences.join(' ')}]);
  assert.deepEqual(summary.map(s=>s.text),sentences);
  assert.deepEqual(new Set(cards.map(c=>c.text)),new Set(sentences));
});
test('an academic title does not join sentences across pages or paragraphs',()=>{
  const first = 'Il comitato accademico riceve la relazione del prof.';
  const second = 'Bianchi insegna storia romana nella scuola superiore.';
  const separate = study([{page:1,text:first},{page:2,text:second}]);
  assert.deepEqual(separate.summary.map(s=>[s.page,s.text]),[[1,first],[2,second]]);
  const paragraph = study([{page:1,text:first+'\n\n'+second}]);
  assert.deepEqual(paragraph.summary.map(s=>s.text),[first,second]);
});
test('Italian chapter references stay intact in summaries and cards',()=>{
  const text = 'La formula è contenuta nel cap. IV del testo originale.';
  const {summary,cards} = study([{page:7,text}]);
  assert.deepEqual(summary.map(s=>[s.text,s.page]),[[text,7]]);
  assert.deepEqual(cards.map(c=>[c.text,c.page]),[[text,7]]);
});
test('chapter references do not cross sentences, paragraphs or pages',()=>{
  const first = 'La relazione riporta il titolo abbreviato cap.';
  const second = 'Il testo originale contiene anche una formula.';
  const roman = 'IV indica il quarto capitolo della relazione.';
  assert.deepEqual(study([{page:1,text:first+' '+second}]).summary.map(s=>s.text),[first,second]);
  assert.deepEqual(study([{page:1,text:first+'\n\n'+roman}]).summary.map(s=>s.text),[first,roman]);
  const separate = study([{page:1,text:first},{page:2,text:roman}]);
  assert.deepEqual(separate.summary.map(s=>[s.page,s.text]),[[1,first],[2,roman]]);
});
test('a repeated line is kept only once',()=>{
  assert.equal(study([...pages,...pages]).summary.length,4);
});
test('repeated statements differing only in final assertion punctuation keep the first verbatim and its page',()=>{
  const samePage = study([{page:1,text:'La fotosintesi produce ossigeno. La fotosintesi produce ossigeno!'}]);
  assert.deepEqual(samePage.summary.map(s=>[s.text,s.page]),[['La fotosintesi produce ossigeno.',1]]);
  assert.deepEqual(samePage.cards.map(c=>[c.text,c.page]),[['La fotosintesi produce ossigeno.',1]]);

  const acrossPages = study([
    {page:2,text:'La fotosintesi produce ossigeno.'},
    {page:5,text:'La fotosintesi produce ossigeno!'},
    {page:6,text:'La fotosintesi produce ossigeno…'},
    {page:7,text:'La fotosintesi produce ossigeno'}
  ]);
  assert.deepEqual(acrossPages.summary.map(s=>[s.text,s.page]),[['La fotosintesi produce ossigeno.',2]]);
  assert.deepEqual(acrossPages.cards.map(c=>[c.text,c.page]),[['La fotosintesi produce ossigeno.',2]]);
});
test('questions stay distinct from assertions and internal differences including decimals are preserved',()=>{
  const qa = study([
    {page:1,text:'La fotosintesi produce ossigeno.'},
    {page:2,text:'La fotosintesi produce ossigeno?'},
    {page:3,text:'La fotosintesi produce ossigeno?!'}
  ]);
  assert.deepEqual(qa.summary.map(s=>[s.text,s.page]),[
    ['La fotosintesi produce ossigeno.',1],
    ['La fotosintesi produce ossigeno?',2]
  ]);
  assert.equal(qa.cards.length,2);

  const distinct = [
    {page:1,text:'La soluzione presenta valore 1.5 nel test iniziale.'},
    {page:2,text:'La soluzione presenta valore 1.6 nel test iniziale.'},
    {page:3,text:'La formula usa il valore 3.'},
    {page:4,text:'La formula usa il valore 3.0.'},
    {page:5,text:'Il campione contiene la sigla CO nella prova.'},
    {page:6,text:'Il campione contiene la sigla Co nella prova.'}
  ];
  assert.deepEqual(
    study(distinct).summary.map(s=>[s.text,s.page]),
    distinct.map(d=>[d.text,d.page])
  );
});
test('quiz has unique choices, a single correct word and grounded distractors',()=>{
  const {quiz}=study(pages);
  assert.ok(quiz.length>1);
  for (const q of quiz) {
    assert.equal(new Set(q.choices).size,q.choices.length);
    assert.deepEqual(q.choices.filter(k=>q.keys.has(k)),[q.key]);
    assert.ok(q.choices.every(k=>pages.some(p=>p.text.toLowerCase().includes(k))));
    assert.ok(q.prompt.includes('______'));
    assert.equal(q.prompt.toLowerCase().includes(q.key),false);
  }
});
test('all occurrences of an answer are hidden',()=>{
  const {cards,quiz}=study([{page:0,text:'Fotosintesi e fotosintesi sono parole uguali.'}]);
  assert.equal(cards[0].prompt,'______ e ______ sono parole uguali.');
  assert.equal(quiz.length,0);
});
test('short uppercase terms retain their spelling on cloze cards',()=>{
  const text = 'Il DNA contiene informazioni genetiche. Lo schema indica RNA in verde. La tabella riporta ATP in rosso.';
  const {cards} = study([{page:3,text}]);
  assert.deepEqual(cards.map(c=>c.answer),['DNA','RNA','ATP']);
  assert.equal(cards[0].prompt,'Il ______ contiene informazioni genetiche.');
});
test('an acronym hides every spelling of the same word but not longer words',()=>{
  const text = 'La voce gps indica GPS e viene ripetuta come GPS nel file GPSdata.';
  const [card] = study([{page:1,text}]).cards;
  assert.equal(card.answer,'GPS');
  assert.equal(card.prompt,'La voce ______ indica ______ e viene ripetuta come ______ nel file GPSdata.');
});
test('short Italian words and Roman chapter numbers stay out of the vocabulary',()=>{
  const text = 'Nel cap. XII la mappa del lago mostra una piccola isola.';
  const [card] = study([{page:1,text}]).cards;
  assert.deepEqual([...card.keys],['mappa','lago','mostra','piccola','isola']);
  assert.equal(card.answer,'piccola');
  const [ordinary] = study([{page:1,text:'La VIA CHE segue NON passa PER la piazza.'}]).cards;
  assert.ok([...ordinary.keys].every(key=>key.length>=4));
});
test('map associates only words found together in a sentence',()=>{
  for (const item of study(pages).map) {
    assert.ok(item.related.length);
    assert.ok(item.related.every(k=>item.keys.has(k) && k!==item.key));
  }
});
test('short or empty input produces an actionable error',()=>{
  assert.throws(()=>study([{text:'Ciao',page:0}]),/frasi complete/);
  assert.throws(()=>study([]),/frasi complete/);
});
test('shuffle preserves the original deck',()=>{
  const deck = Object.freeze([1,2,3,4]);
  assert.deepEqual(shuffle(deck).sort(),deck);
});
test('page limit rejects before reading and frees parser resources',async()=>{
  for (const range of [undefined,{start:1,end:1}]) {
    let released = false;
    const fake = {getDocument:()=>({promise:Promise.resolve({numPages:121}),destroy(){released=true;}})};
    await assert.rejects(readPdf(fake,new Uint8Array(),undefined,range),/120 pagine/);
    assert.equal(released,true);
  }
});

// Small self-contained ASCII PDF fixture. All offsets are byte lengths.
function pdf(lines) {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count '+lines.length+' /Kids ['+lines.map((_,i)=>(4+2*i)+' 0 R').join(' ')+'] >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  ];
  for (const text of lines) {
    const runs = Array.isArray(text) ? text : [[text,25,720]];
    const ops = runs.map(([str,x,y])=>'BT /F1 12 Tf '+x+' '+y+' Td ('+str+') Tj ET').join('\n');
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 3 0 R >> >> /Contents '+(objects.length+2)+' 0 R >>');
    objects.push('<< /Length '+ops.length+' >>\nstream\n'+ops+'\nendstream');
  }
  let body = '%PDF-1.4\n', offsets = '0000000000 65535 f \n';
  objects.forEach((value,i)=>{
    offsets += String(body.length).padStart(10,'0')+' 00000 n \n';
    body += (i+1)+' 0 obj\n'+value+'\nendobj\n';
  });
  const start = body.length, size = objects.length+1;
  body += 'xref\n0 '+size+'\n'+offsets+'trailer\n<< /Size '+size+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';
  return new TextEncoder().encode(body);
}
const pdfjs = await import(pathToFileURL(createRequire(import.meta.url).resolve('pdfjs-dist/legacy/build/pdf.mjs')).href);
test('real two-page PDF extraction preserves page references',async()=>{
  const lines = ['La clorofilla assorbe la luce visibile.','Le radici assorbono acqua e sali minerali.'];
  const progress = [];
  const result = await readPdf(pdfjs,pdf(lines),(p,n)=>progress.push([p,n]));
  assert.deepEqual(progress,[[1,2],[2,2]]);
  assert.deepEqual(result,lines.map((text,i)=>({text,page:i+1})));
  assert.equal(study(result).quiz.length,2);
});
test('PDF deck cites the original pages of an inclusive range and reports selection progress',async()=>{
  const {createPdfDeck} = await import('pdf2study/pdf');
  const lines = [
    'Le radici assorbono acqua dal terreno.',
    'Le foglie contengono clorofilla e altri pigmenti.',
    'I fiori attirano insetti impollinatori.'
  ];
  const progress = [];
  const deck = await createPdfDeck(pdf(lines),{
    pageRange:{start:2,end:3},
    onProgress:(i,n)=>progress.push([i,n])
  });
  assert.deepEqual(deck.cards.map(c=>[c.page,c.text]),[[2,lines[1]],[3,lines[2]]]);
  assert.deepEqual(progress,[[1,2],[2,2]]);
});
test('an empty selected page does not fall back to text outside the range',async()=>{
  const bytes = pdf(['Le radici assorbono acqua dal terreno.','']);
  await assert.rejects(readPdf(pdfjs,bytes,undefined,{start:2,end:2}),/OCR/);
});
test('real row-major PDF columns stay separate and retain their page number',async()=>{
  const fixtures = columnRuns.map(({str,transform})=>[str,transform[4],transform[5]]);
  const result = await readPdf(pdfjs,pdf(['Il documento contiene appunti di botanica.',fixtures]));
  assert.deepEqual(result[1],{text:columnText,page:2});
});
test('empty PDF text layer suggests OCR',async()=>{
  await assert.rejects(readPdf(pdfjs,pdf([''])),/OCR/);
});

test('PDF library preserves caller buffers and returns portable page references',async()=>{
  const {createPdfDeck} = await import('pdf2study/pdf');
  const bytes = Buffer.from(pdf(['Le foglie contengono clorofilla e altri pigmenti.','Le radici assorbono acqua dal terreno.']));
  const copy = Buffer.from(bytes);
  const result = await createPdfDeck(bytes);
  assert.deepEqual(bytes,copy);
  assert.deepEqual(result.cards.map(c=>c.page),[1,2]);
  assert.deepEqual(result,JSON.parse(JSON.stringify(result)));
});
test('repairs soft hyphens across LF and CRLF line breaks', () => {
  for (const newline of ['\n', '\r\n']) {
    const text = `Le piante producono ossi\u00ad${newline}geno durante la fotosintesi.`;
    const {summary} = study([{page: 7, text}]);

    assert.deepEqual(
      summary.map(s => [s.text, s.page]),
      [['Le piante producono ossigeno durante la fotosintesi.', 7]]
    );
  }
});

test('repairs soft hyphens before indented continuations', () => {
  assert.equal(clean('fotosin\u00ad\n   tesi'), 'fotosintesi');
  assert.equal(clean('fotosin\u00ad\r\n\ttesi'), 'fotosintesi');
});

test('preserves paragraph breaks and ordinary indented wraps', () => {
  assert.equal(clean('prima\u00ad\n  \n  dopo'), 'prima\n \n dopo');
  assert.equal(clean('prima\n  dopo'), 'prima\n dopo');
});

test('removes inline soft hyphens', () => {
  const text = 'Le piante producono ossi\u00adgeno durante la fotosintesi.';
  const {summary} = study([{page: 3, text}]);

  assert.equal(
    summary[0].text,
    'Le piante producono ossigeno durante la fotosintesi.'
  );
});

test('preserves ordinary spaces and paragraph boundaries', () => {
  for (const separator of [' ', '\n\n', '\r\n\r\n']) {
    const text = `Le piante producono ossi\u00ad${separator}geno durante la fotosintesi.`;
    const {summary} = study([{page: 4, text}]);

    assert.equal(
      summary.map(s => s.text).join(' '),
      'Le piante producono ossi geno durante la fotosintesi.'
    );
  }
});

test('indented bullets stay separate and preserve page references', () => {
  for (const bullet of ['•', '▪']) {
    for (const indent of ['  ', '\t']) {
      const first = `${bullet} La fotosintesi produce ossigeno`;
      const second = `${bullet} Il nucleo contiene cromosomi`;
      const text = `${first}\n${indent}${second}`;

      const {summary, cards} = study([{page:7, text}]);

      assert.deepEqual(
        summary.map(s => [s.text, s.page]),
        [[first, 7], [second, 7]]
      );

      assert.deepEqual(
        new Set(cards.map(c => c.text)),
        new Set([first, second])
      );

      assert.ok(cards.every(c => c.page === 7));
    }
  }
});

test('ordinary wrapped prose stays together', () => {
  const text = 'La fotosintesi produce\n  ossigeno nelle piante';
  const {summary} = study([{page:3, text}]);

  assert.deepEqual(
    summary.map(s => [s.text, s.page]),
    [['La fotosintesi produce ossigeno nelle piante', 3]]
  );
});

test('English Dr. title keeps the surname in summaries and cards',()=>{
  const first = 'The research team consulted Dr. Rivera about the new telescope.';
  const second = 'The astronomers recorded their observations during the evening.';
  const {summary,cards} = study([{page:3,text:first+' '+second}]);

  assert.deepEqual(summary.map(s=>s.text),[first,second]);
  assert.ok(cards.some(c=>c.text===first && c.page===3));
  assert.ok(cards.some(c=>c.text===second && c.page===3));
});

test('English Dr. title does not merge across paragraphs or pages',()=>{
  const first = 'The research team consulted Dr.';
  const second = 'Rivera described the telescope observations during the meeting.';

  const paragraph = study([{page:2,text:first+'\n\n'+second}]);
  assert.deepEqual(paragraph.summary.map(s=>s.text),[first,second]);

  const separate = study([
    {page:2,text:first},
    {page:3,text:second}
  ]);
  assert.deepEqual(
    separate.summary.map(s=>[s.page,s.text]),
    [[2,first],[3,second]]
  );
});

test('Dr. does not merge with an ordinary following sentence',()=>{
  const first = 'The report was signed by Dr.';
  const second = 'The researchers published their complete findings yesterday.';

  const {summary} = study([{page:4,text:first+' '+second}]);
  assert.deepEqual(summary.map(s=>s.text),[first,second]);
});
