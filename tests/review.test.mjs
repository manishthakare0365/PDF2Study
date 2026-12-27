import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewCards,previewPdf} from 'pdf2study/review';
import {createDeck} from 'pdf2study';

const source=createDeck([
  {page:3,text:'Chlorophyll absorbs sunlight inside chloroplasts.'},
  {page:7,text:'Oxygen escapes through tiny pores in leaves.'}
]).cards;

test('draft changes include both text fields and clear when the original is restored',()=>{
  const review=reviewCards(source);
  assert.equal(review.hasChanges,false);
  review.update(0,{prompt:'Edited prompt'});
  assert.equal(review.hasChanges,true);
  review.update(0,{prompt:source[0].prompt});
  assert.equal(review.hasChanges,false);
  review.update(1,{answer:'Edited answer'});
  assert.equal(review.hasChanges,true);
  review.reset(1);
  assert.equal(review.hasChanges,false);
});

test('review edits never alter the source, page or input deck',()=>{
  const deck=structuredClone(source);
  const review=reviewCards(deck);
  review.update(0,{prompt:' New question ',answer:'New answer',page:666,text:'altered'});
  assert.deepEqual(review.result()[0],{
    front:'New question',back:'New answer',page:3,source:source[0].text
  });
  assert.deepEqual(deck,source);
  const copy=review.items;
  copy[0].prompt='overwrite';
  assert.equal(review.result()[0].front,'New question');
});
test('excluding a draft skips validation for that card and reset restores it',()=>{
  const review=reviewCards(source);
  review.update(1,{answer:'   '});
  assert.equal(review.invalidIndex,1);
  assert.throws(()=>review.result(),/Empty/);
  review.update(1,{include:false});
  assert.equal(review.count,1);
  assert.equal(review.result().length,1);
  review.reset(1);
  assert.equal(review.result()[1].back,source[1].answer);
  review.update(0,{include:false});
  review.update(1,{include:false});
  assert.deepEqual(review.result(),[]);
});
test('review rejects invalid input without partial writes',()=>{
  const review=reviewCards(source);
  assert.throws(()=>review.update(-1,{answer:'oops'}),RangeError);
  assert.throws(()=>review.update(0,{answer:'changed',include:'no'}),TypeError);
  assert.equal(review.items[0].answer,source[0].answer);
});
test('the browser adapter accepts a host PDF.js instance and leaves bytes intact',async()=>{
  let done=false;
  const bytes=new Uint8Array([99,75]);
  const pdfjs={getDocument({data}){
    data[0]=0;
    return {
      promise:Promise.resolve({numPages:1,getPage:async()=>({
        getTextContent:async()=>({items:[{str:source[0].text,transform:[1,0,0,1,0,0]}]}),cleanup(){}
      })}),destroy(){done=true;}
    };
  }};
  const deck=await previewPdf(pdfjs,bytes);
  assert.equal(bytes[0],99);
  assert.equal(deck.cards[0].page,1);
  assert.equal(done,true);
});
function trackingReader(textForPage=()=>source[0].text) {
  const events=[];
  const doc={
    numPages:3,
    async getPage(page) {
      events.push(['read',page]);
      return {
        async getTextContent() {
          return {items:[{str:textForPage(page),transform:[1,0,0,1,0,0]}]};
        },
        cleanup(){events.push(['cleanup',page]);}
      };
    }
  };
  const pdfjs={getDocument:()=>({
    promise:Promise.resolve(doc),
    destroy(){events.push(['destroy']);}
  })};
  return {pdfjs,events};
}
test('a single-page selection reads and releases only that page',async()=>{
  const {pdfjs,events}=trackingReader();
  const deck=await previewPdf(pdfjs,new Uint8Array(),{
    pageRange:{start:2,end:2},onProgress:(i,n)=>events.push(['progress',i,n])
  });
  assert.deepEqual(deck.cards.map(c=>c.page),[2]);
  assert.deepEqual(events,[['progress',1,1],['read',2],['cleanup',2],['destroy']]);
});
test('invalid ranges release the document without reading any pages',async()=>{
  for (const pageRange of [null,{},[1,2],{start:1},{end:2},{start:0,end:1},
    {start:2,end:1},{start:1,end:4},{start:1.5,end:2},{start:1,end:'2'}]) {
    const {pdfjs,events}=trackingReader();
    await assert.rejects(previewPdf(pdfjs,new Uint8Array(),{pageRange}),RangeError);
    assert.deepEqual(events,[['destroy']]);
  }
});
test('failed text extraction releases the selected page and the document',async()=>{
  const {pdfjs,events}=trackingReader(()=>{throw Error('text failed');});
  await assert.rejects(previewPdf(pdfjs,new Uint8Array(),{pageRange:{start:2,end:3}}),/text failed/);
  assert.deepEqual(events,[['read',2],['cleanup',2],['destroy']]);
});
test('the character limit spans all selected pages',async()=>{
  const {pdfjs,events}=trackingReader(page=>'a'.repeat(page===2?250000:250001));
  await assert.rejects(previewPdf(pdfjs,new Uint8Array(),{pageRange:{start:2,end:3}}),/troppo lungo/);
  assert.deepEqual(events,[['read',2],['cleanup',2],['read',3],['cleanup',3],['destroy']]);
});
test('blank answers or prompts containing U+200B are rejected unless excluded, while meaningful text stays intact',()=>{
  const review=reviewCards(source);
  review.update(0,{answer:' \u200B \t\u200B '});
  assert.equal(review.invalidIndex,0);
  assert.throws(()=>review.result(),/Empty/);
  review.update(0,{include:false});
  assert.equal(review.invalidIndex,-1);

  review.update(1,{prompt:'\u200B\n\u200B'});
  assert.equal(review.invalidIndex,1);
  assert.throws(()=>review.result(),/Empty/);

  const emoji='👨\u200D👩\u200D👧';
  review.update(1,{prompt:` \u200BWhat is ${emoji}?\u200B `,answer:'Family\u200Bunit'});
  assert.equal(review.invalidIndex,-1);
  assert.deepEqual(review.result().map(({front,back})=>({front,back})),[
    {front:`What is ${emoji}?`,back:'Family\u200Bunit'}
  ]);
});
