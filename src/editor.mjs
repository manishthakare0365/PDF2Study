import {cleanText,reviewCards} from './review.mjs';
import {toTsv} from './deck.mjs';

export function deckFilename(name,format) {
  const base=cleanText(name).replace(/(?:\.(?:json|tsv)|[. ])+$/i,'').replace(/^[. ]+/,'');
  const invalid=/[<>:"/\\|?*\x00-\x1f]/g;
  if (!cleanText(base.replace(invalid,''))) return 'PDF2Study.'+format;
  const safe=base.replace(invalid,'_');
  // Windows reserves device names even when followed by an extension.
  const reserved=/^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?:\.|$)/i.test(safe);
  return (reserved?'_':'')+safe+'.'+format;
}

export function downloadText(name,data,mime='text/plain') {
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([data],{type:mime+';charset=utf-8'}));
  a.download=name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}

// Minimal host for the browser adapter. No state persists after a document reset.
export function editor(root,cards,en=false) {
  const review=reviewCards(cards);
  const el=(tag,cls='',text='')=>{
    const node=document.createElement(tag);
    node.className=cls;
    node.textContent=text;
    return node;
  };
  const msg=(it,english)=>en?english:it;
  const label=el('label','deck-name',msg('Nome del mazzo (facoltativo)','Deck name (optional)'));
  const name=el('input');
  name.type='text';
  name.autocomplete='off';
  name.placeholder='PDF2Study';
  name.maxLength=80; // Leave room for the extension even with multi-byte characters.
  label.append(name);
  const count=el('strong');
  count.setAttribute('role','status');
  const json=el('button','','JSON');
  const tsv=el('button','primary',msg('Scarica TSV','Download TSV'));
  const jump=el('button','',msg('Vai al campo vuoto','Go to empty field'));
  const actions=el('div','review-actions');
  const bar=el('div','row review-bar');
  actions.append(jump,json,tsv);
  bar.append(count,label,actions);
  const help=el('p','hint',msg(
    'Modifica le carte da esportare. TSV contiene fronte e retro, JSON include anche la fonte. Il ripasso originale rimane invariato.',
    'Edit or exclude draft cards before export. TSV contains the front and back. JSON also preserves the source and page number.'
  ));
  const empty=el('div','hint');
  empty.setAttribute('role','status');
  const selectAll=el('button','',msg('Seleziona tutte','Select all'));
  empty.append(el('span','',msg('Nessuna carta selezionata. ','No cards selected. ')),selectAll);
  const selections=[];
  root.replaceChildren(bar,help,empty);
  const refresh=()=>{
    const missing=review.invalidIndex;
    const statusText=missing>=0 ? msg('Completa la carta ','Complete card ')+(missing+1)
      : review.count+' / '+cards.length+msg(' selezionate',' selected');
    if (count.textContent!==statusText) count.textContent=statusText;
    count.className=missing>=0?'error':'';
    jump.hidden=missing<0;
    tsv.disabled=json.disabled=!review.count||missing>=0;
    empty.hidden=review.count>0||cards.length===0;
  };
  jump.onclick=()=>{
    const missing=review.invalidIndex;
    if (missing<0) return;
    const {front,back}=selections[missing];
    const target=cleanText(front.value)?back:front;
    target.focus();
  };
  selectAll.onclick=()=>{
    for (const {include,sync} of selections) { include.checked=true; sync(); }
    selections[0]?.include.focus();
  };
  json.onclick=()=>downloadText(deckFilename(name.value,'json'),JSON.stringify(review.result(),null,2),'application/json');
  tsv.onclick=()=>{
    const chosen=review.result().map(({front,back,page})=>({prompt:front,answer:back,page}));
    downloadText(deckFilename(name.value,'tsv'),toTsv({cards:chosen}),'text/tab-separated-values');
  };
  cards.forEach((card,index)=>{
    const box=el('section','draft');
    const caption=el('div','row');
    const include=el('input');
    include.type='checkbox';
    include.checked=true;
    const label=el('label','check');
    label.append(include,el('span','',msg('Carta ','Card ')+(index+1)));
    const restore=el('button','link',msg('Ripristina','Reset'));
    restore.setAttribute('aria-label',msg('Ripristina carta ','Reset card ')+(index+1));
    caption.append(label,restore);
    const fields=el('div','draft-fields');
    function input(key,title) {
      const field=el('label','',title);
      const area=el('textarea');
      area.rows=2;
      area.value=card[key];
      area.setAttribute('aria-label',title+' '+(index+1));
      area.oninput=()=>{
        review.update(index,{[key]:area.value});
        area.setAttribute('aria-invalid',String(!cleanText(area.value)));
        refresh();
      };
      field.append(area);
      fields.append(field);
      return area;
    }
    const front=input('prompt',msg('Fronte','Front'));
    const back=input('answer',msg('Retro','Back'));
    const original=el('div','original');
    original.append(el('strong','',card.page?msg('Pagina ','Page ')+card.page:msg('Appunti','Notes')),el('span','',card.text));
    const sync=()=>{
      fields.hidden=original.hidden=!include.checked;
      review.update(index,{include:include.checked});
      refresh();
    };
    include.onchange=sync;
    selections.push({include,sync,front,back});
    restore.onclick=()=>{
      review.reset(index);
      include.checked=true;
      front.value=card.prompt;
      back.value=card.answer;
      for(const field of [front,back]) field.setAttribute('aria-invalid','false');
      sync();
      front.focus();
    };
    box.append(caption,fields,original);
    root.append(box);
  });
  refresh();
  return review;
}

