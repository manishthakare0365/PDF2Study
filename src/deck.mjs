import {study} from './study.mjs';

// Keep the public result serializable. Don't expose the ranker's tokens or Sets.
export function createDeck(input, {summarySize=6}={}) {
  if (!Number.isInteger(summarySize) || summarySize<1 || summarySize>100) {
    throw new RangeError('summarySize must be an integer from 1 to 100');
  }
  const pages = typeof input === 'string' ? [{page:0,text:input}] : input;
  if (!Array.isArray(pages) || !pages.length || pages.some(p=>
    !p || typeof p.text!=='string' || !Number.isSafeInteger(p.page) || p.page<0)) {
    throw new TypeError('Expected text or a nonempty array of {page, text} objects');
  }
  if (pages.length>120 || pages.reduce((n,p)=>n+p.text.length,0)>500000) {
    throw new RangeError('Maximum input is 120 pages and 500,000 characters');
  }
  const result = study(pages,summarySize);
  const passage = ({page,text}) => ({page,text});
  const card = item => ({...passage(item),prompt:item.prompt,answer:item.answer});
  return {
    summary:result.summary.map(passage),
    cards:result.cards.map(card),
    quiz:result.quiz.map(item=>({...card(item),choices:item.choices,correctIndex:item.choices.indexOf(item.key)})),
    associations:result.map.map(item=>({...passage(item),term:item.answer,related:item.related}))
  };
}

// Two plain-text columns for flashcard import. Keep HTML interpretation off.
export function toTsv(deck) {
  if (deck.cards.length === 0) return '';
  function field(value) {
    const text = value.replace(/[\t\r\n]+/g,' ').trim();
    // Protect spreadsheet users and keep leading # from being read as a comment.
    return /^[=+@#-]/.test(text) ? "'"+text : text;
  }
  return deck.cards.map(({page,prompt,answer})=>{
    const ref = page ? ` (p. ${page})` : '';
    return field(prompt)+'\t'+field(answer+ref);
  }).join('\n')+'\n';
}
