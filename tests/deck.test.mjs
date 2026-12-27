import test from 'node:test';
import assert from 'node:assert/strict';
import {createDeck,toTsv} from 'pdf2study';
import {createPdfDeck} from 'pdf2study/pdf';

const sample = [
  {page:2,text:'Le piante assorbono acqua attraverso le radici.'},
  {page:8,text:'La fotosintesi produce sostanze organiche grazie alla luce.'}
];
test('public API preserves source references and JSON round trips',()=>{
  const deck=createDeck(sample,{summarySize:1});
  assert.equal(deck.summary.length,1);
  assert.deepEqual(JSON.parse(JSON.stringify(deck)),deck);
  assert.deepEqual(deck.cards.map(c=>c.page).sort(),[2,8]);
  assert.equal(deck.quiz.length,2);
  for (const q of deck.quiz) assert.equal(q.choices[q.correctIndex],q.answer.toLowerCase());
});
test('pasted text has no synthetic page number in exports',()=>{
  const deck=createDeck(sample[0].text);
  assert.equal(deck.cards[0].page,0);
  assert.equal(toTsv(deck),deck.cards[0].prompt+'\t'+deck.cards[0].answer+'\n');
});
test('TSV is empty for a deck with no cards',()=>{
  assert.equal(toTsv({cards:[]}),'');
});
test('TSV ends a single card with exactly one newline',()=>{
  const deck={cards:[{page:3,prompt:'Capital of Italy?',answer:'Rome'}]};
  assert.equal(toTsv(deck),'Capital of Italy?\tRome (p. 3)\n');
});
test('TSV has two fields, no stray newlines and plain-text prefixes',()=>{
  const deck={cards:[{page:7,prompt:'=line\tone\r\ntwo',answer:'+value'}]};
  assert.equal(toTsv(deck),"'=line one two\t'+value (p. 7)\n");
});
test('invalid inputs are rejected before PDF parsing',async()=>{
  for (const input of [null, [], [null], [{page:1}], [{page:-2,text:'x'}]]) {
    assert.throws(()=>createDeck(input),TypeError);
  }
  assert.throws(()=>createDeck(sample,{summarySize:0}),RangeError);
  assert.throws(()=>createDeck('a'.repeat(500001)),RangeError);
  await assert.rejects(createPdfDeck('invalid'),TypeError);
  await assert.rejects(createPdfDeck(new Uint8Array(20000001)),RangeError);
});
