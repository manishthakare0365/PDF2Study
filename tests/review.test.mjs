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
