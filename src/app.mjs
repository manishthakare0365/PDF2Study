import {downloadText,editor} from './editor.mjs';
import {previewPdf} from './review.mjs';
import {readPdf,study,shuffle} from './study.mjs';

const $ = id => document.getElementById(id);
const work = $('work');
const modes = ['Sintesi','Flashcard','Quiz','Orale','Mappa'];
const demoText = `La fotosintesi permette alle piante di trasformare l’energia luminosa in energia chimica. Nelle cellule vegetali la fotosintesi avviene nei cloroplasti, organuli che contengono la clorofilla. La clorofilla assorbe soprattutto la luce rossa e blu e riflette parte della luce verde.

Durante la fase luminosa, la scissione dell’acqua libera ossigeno. La fase luminosa produce ATP e NADPH, che forniscono energia e potere riducente per il ciclo di Calvin. Nel ciclo di Calvin le piante utilizzano il carbonio dell’anidride carbonica per produrre molecole organiche.

Gli stomi sono piccole aperture delle foglie che regolano gli scambi di gas. Quando gli stomi si chiudono, la pianta perde meno acqua ma assorbe meno anidride carbonica. La disponibilità di luce, acqua e anidride carbonica influenza la velocità della fotosintesi.`;

let pages, material, mode, size, sessions, activeReview, busy = false;
function element(tag, text, cls='') {
  const node = document.createElement(tag);
  node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}
function button(label, fn, cls) {
  const b = element('button',label,cls);
  b.onclick = fn;
  return b;
}
function row(...nodes) {
  const r = element('div',undefined,'row');
  r.append(...nodes);
  return r;
}
const source = item => item.page ? 'Pagina '+item.page : 'Appunti';
function extract(item) {
  const box = element('div',undefined,'extract');
  box.append(element('span',source(item),'source'),element('p',item.text));
  return box;
}

function status(msg='',error=false) {
  $('status').hidden = !msg;
  $('status').className = error ? 'error' : '';
  $('status').textContent = msg;
}
function inputMode(pdf) {
  $('pdfPanel').hidden = !pdf;
  $('textPanel').hidden = pdf;
  $('pdfTab').setAttribute('aria-pressed',String(pdf));
  $('textTab').setAttribute('aria-pressed',String(!pdf));
  status();
  if (!pdf) $('notes').focus();
}
function prepare(data,title) {
  size = 6;
  material = study(data,size);
  pages = data;
  sessions = {};
  activeReview = null;
  $('reviewRoot').replaceChildren();
  $('title').textContent = title;
  const empty = pages.filter(p=>!p.text).length;
  $('meta').textContent = (pages[0].page ? pages.length+(pages.length===1?' pagina':' pagine') : 'Testo di studio')
    +' · '+material.cards.length+' flashcard'+(empty?' · Pagine senza testo escluse dal ripasso: '+empty:'');
  $('home').hidden = true;
  $('desk').hidden = false;
  status();
  choose(0);
  window.scrollTo(0,0);
  $('title').focus({preventScroll:true});
}
async function upload(file) {
  if (busy || !file) return;
  if (!/\.pdf$/i.test(file.name) || file.size>20000000) return status('Scegli un file PDF di massimo 20 MB.',true);
  busy = true;
  const controls = $('home').querySelectorAll('button');
  controls.forEach(b=>b.disabled=true);
  try {
    status('Apertura del PDF…');
    const pdfjs = await loadReader();
    const data = await readPdf(pdfjs,new Uint8Array(await file.arrayBuffer()),
      (page,count)=>status(`Lettura della pagina ${page} di ${count}…`));
    prepare(data,file.name.replace(/\.pdf$/i,'') || 'Documento');
  } catch(e) {
    status(e.name==='PasswordException'?'Il PDF è protetto. Seleziona una copia senza password.':
      e.name==='Error' && /^(Documento|Non trovo|Scegli)/.test(e.message) ? e.message :
      'Impossibile leggere il PDF. Prova con un altro documento o incolla il testo.',true);
  } finally {
    busy = false;
    controls.forEach(b=>b.disabled=false);
  }
}
function pasted(text,title) {
  try { prepare([{text,page:0}],title); }
  catch(e) { status(e.message,true); }
}

function choose(id) {
  mode = id;
  [...$('modes').children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===id)));
  render();
}
function summaryView() {
  const select = element('select');
  select.setAttribute('aria-label','Numero massimo di estratti');
  for (const n of [3,6,10]) {
    const option = element('option','Fino a '+n+' frasi');
    option.value = n;
    option.selected = n===size;
    select.append(option);
  }
  select.onchange = () => {
    size = Number(select.value);
    material.summary = study(pages,size).summary;
    render('select');
  };
  const header = element('div');
  const feedback = element('div');
  const fallback = element('div');
  feedback.setAttribute('role','status');
  const copy = button('Copia sintesi',async ()=>{
    const text = material.summary.map(s=>(s.page?'['+source(s)+'] ':'')+s.text).join('\n');
    copy.disabled = true;
    feedback.textContent = '';
    fallback.replaceChildren();
    try {
      await window.navigator.clipboard.writeText(text);
      feedback.textContent = 'Sintesi copiata.';
    } catch {
      feedback.textContent = 'Copia il testo selezionato manualmente.';
      const field = element('textarea');
      field.setAttribute('aria-label','Sintesi da copiare');
      field.readOnly = true;
      field.value = text;
      fallback.append(field);
      field.focus();
      field.select();
    } finally {
      copy.disabled = false;
    }
  });
  header.append(row(element('h3','Passaggi chiave'),select,copy),feedback,fallback);
  work.append(header,...material.summary.map(extract));
}
function mapView() {
  work.append(element('h3','Mappa delle associazioni'),
    element('p','Apri una parola per vedere la frase che la collega alle altre.','hint'));
  for (const item of material.map) {
    const details = element('details',undefined,'branch');
    const title = element('summary',item.answer+'  →  ');
    for (const key of item.related) title.append(element('span',key));
    details.append(title,extract(item));
    work.append(details);
  }
}
function session(deck) {
  return {deck,index:0,wrong:[],shown:false,guess:null};
}
function practice() {
  const quiz = mode===2, oral = mode===3;
  const s = sessions[mode] ??= session(quiz?material.quiz:material.cards);
  const count = s.deck.length;
  if (!count) {
    work.append(element('h3','Servono più parole per creare il quiz'),
      element('p','Prova le flashcard oppure importa un testo più lungo.'));
    return;
  }
  const restart = deck => {
    sessions[mode] = session(shuffle(deck));
    render('.question');
  };
  if (s.index===count) {
    work.append(element('h3',`${quiz?'Risposte corrette':'Carte apprese'} · ${count-s.wrong.length} su ${count}`),
      element('p',s.wrong.length?'Riprova solo i punti che ti hanno messo in difficoltà.':'Hai completato il ripasso.'));
    const actions = row(button('Ricomincia',()=>restart(quiz?material.quiz:material.cards)));
    if (s.wrong.length) actions.append(button('Ripassa gli errori',()=>restart(s.wrong),'primary'));
    work.append(actions);
    return;
  }
  const item = s.deck[s.index];
  const advance = ok => {
    if (!ok) s.wrong.push(item);
    s.index++;
    s.guess = null;
    s.shown = false;
    render(s.index===count ? 'h3' : '.question');
  };
  const progress = element('progress');
  progress.max = count;
  progress.value = s.index+1;
  progress.setAttribute('aria-label','Avanzamento');
  work.append(row(element('h3',`${modes[mode]} · ${s.index+1} / ${count}`), element('span',source(item),'source')),progress);
  if (oral) {
    work.append(element('p','Rispondi a voce, poi confronta la tua spiegazione con il testo.','hint'),
      element('p',`Quale collegamento c’è tra «${item.answer}» e «${[...item.keys].find(k=>k!==item.key)}» nel testo?`,'question'));
  } else {
    work.append(element('p','Completa la frase usando la parola del testo originale.','hint'),element('p',item.prompt,'question'));
  }
  if (quiz) {
    const box = element('div',undefined,'choices');
    for (const word of item.choices) {
      const display = word.length===3 ? word.toUpperCase() : word;
      const choice = button(display,()=>{s.guess=word;render('.answer');});
      if (s.guess) {
        choice.disabled = true;
        const selected = word===s.guess;
        const correct = word===item.key;
        if (correct) choice.className = 'good';
        else if (selected) choice.className = 'bad';
        if (selected || correct) {
          const cue = selected
            ? correct ? 'La tua risposta è corretta' : 'La tua risposta è errata'
            : 'Risposta corretta';
          choice.append(element('span',cue,'choice-cue'));
          choice.setAttribute('aria-label',`${display}. ${cue}`);
        }
      }
      box.append(choice);
    }
    work.append(box);
    if (s.guess) {
      const ok = s.guess===item.key;
      work.append(element('p',ok?'Esatto!':'La parola nel testo è «'+item.answer+'».','answer'),
        extract(item),button(s.index+1===count?'Vedi risultato':'Avanti',()=>advance(ok),'primary'));
    }
  } else if (!s.shown) {
    work.append(button(oral?'Confronta con il testo':'Scopri la risposta',()=>{
      s.shown=true;
      render(oral ? '.extract' : '.label');
    },'primary'));
  } else {
    if (!oral) work.append(element('strong',item.answer,'label'));
    work.append(extract(item), row(button('Da ripassare',()=>advance(false)),button('La so',()=>advance(true),'primary')));
  }
}
function render(focusSelector) {
  work.replaceChildren();
  if (mode===0) summaryView();
  else if (mode===4) mapView();
  else practice();
  if (focusSelector) {
    const target = work.querySelector(focusSelector);
    if (target) {
      if (focusSelector !== 'select') target.setAttribute('tabindex','-1');
      target.focus();
    }
  }
}
function saveNotes() {
  const lines=[$('title').textContent,'','SINTESI',...material.summary.map(s=>'['+source(s)+'] '+s.text),
    '','FLASHCARD',...material.cards.map(c=>c.prompt+'\n→ '+c.answer+' ('+source(c)+')\n'),
    'MAPPA',...material.map.map(c=>c.answer+' → '+c.related.join(', ')+' ('+source(c)+')')];
  downloadText('PDF2Study-appunti.txt',lines.join('\n'));
}
modes.forEach((label,i)=>$('modes').append(button(label,()=>choose(i))));
$('pdfTab').onclick=()=>inputMode(true);
$('textTab').onclick=()=>inputMode(false);
$('sample').onclick=()=>pasted(demoText,'La fotosintesi');
$('start').onclick=()=>pasted($('notes').value,'I miei appunti');
$('info').onclick=()=>$('about').showModal();
$('save').onclick=saveNotes;
$('reset').onclick=()=>{
  pages=material=sessions=activeReview=null;
  $('reviewRoot').replaceChildren();
  work.replaceChildren();
  $('title').textContent=$('meta').textContent=$('notes').value='';
  $('desk').hidden=true;
  $('home').hidden=false;
  inputMode(true);
  $('drop').focus();
};
$('drop').onclick=()=>$('file').click();
$('file').onchange=e=>{const f=e.target.files[0];e.target.value='';upload(f);};
$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('over');};
$('drop').ondragleave=()=>$('drop').classList.remove('over');
$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('over');upload(e.dataTransfer.files[0]);};
window.addEventListener('dragover',e=>e.preventDefault());
window.addEventListener('drop',e=>e.preventDefault());

function openReview(cards,english=false) {
  $('home').hidden=$('desk').hidden=true;
  $('reviewScreen').hidden=false;
  $('demoImport').hidden=$('apiHelp').hidden=!english;
  const container=$('reviewRoot');
  if (english || !container.children.length) activeReview=editor(container,cards,english);
  window.scrollTo(0,0);
  $('reviewTitle').focus({preventScroll:true});
}
$('reviewButton').onclick=()=>openReview(material.cards);
$('backToStudy').onclick=()=>{
  $('reviewScreen').hidden=true;
  $('desk').hidden=false;
  $('reviewButton').focus();
};
$('reviewUpload').onclick=()=>$('reviewFile').click();
$('reviewFile').onchange=async e=>{
  const file=e.target.files[0];
  e.target.value='';
  if (!file) return;
  const status=$('reviewSource');
  if (!/\.pdf$/i.test(file.name)||file.size>20000000) {
    status.textContent='Select a PDF up to 20 MB. The previous cards are unchanged.';
    return;
  }
  if (file.size===0) {
    status.textContent='This PDF is empty. Choose another file. The previous cards are unchanged.';
    return;
  }
  const uploadButton=$('reviewUpload');
  uploadButton.disabled=true;
  let replaced=false;
  try {
    status.textContent='Reading locally…';
    const pdfjs=await loadReader();
    const deck=await previewPdf(pdfjs,new Uint8Array(await file.arrayBuffer()),{
      onProgress:(i,n)=>status.textContent=`Reading page ${i} of ${n}`
    });
    if (activeReview?.hasChanges && !window.confirm('Replace these flashcards and discard your unsaved edits?')) {
      status.textContent='Import canceled. Your previous cards and edits are unchanged.';
      return;
    }
    openReview(deck.cards,true);
    replaced=true;
    status.textContent=file.name;
  } catch (e) {
    status.textContent=e?.name==='PasswordException'
      ?'This PDF is password-protected. Choose an accessible, unprotected copy. Previous cards are unchanged.'
      :'Could not read this file. Use up to 120 pages of selectable text. Previous cards are unchanged.';
  } finally {
    uploadButton.disabled=false;
    if (!replaced) uploadButton.focus();
  }
};

if (window.location?.hash==='#review') {
  document.documentElement.lang='en';
  document.title='PDF2Study · Flashcard review demo';
  document.querySelector('.privacy').lastChild.textContent=' On your device only';
  document.querySelector('footer a').textContent='Source on GitHub';
  $('contribute').textContent='Find an open issue';
  $('info').hidden=true;
  $('reviewTitle').textContent='Review your flashcards';
  $('backToStudy').textContent='Open the Italian study app';
  $('backToStudy').onclick=()=>{window.location.hash='';window.location.reload();};
  const demo = [
    {page:1,text:'Chlorophyll absorbs sunlight inside chloroplasts. Plants convert light energy into chemical energy during photosynthesis.'},
    {page:2,text:'Small pores called stomata regulate gas exchange in leaves. Roots absorb water and minerals from the soil.'}
  ];
  openReview(study(demo).cards,true);
}
