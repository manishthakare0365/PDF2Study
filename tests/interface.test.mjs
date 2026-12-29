// UI logic smoke test with small DOM doubles. No layout or browser APIs required.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

let focused;
class NodeDouble {
  constructor(tag) {
    this.tag = tag;
    if (tag==='input') this.value='';
    this.children = [];
    this.textContent = '';
  }
  append(...children) {this.children.push(...children);}
  replaceChildren(...children) {this.children = children;}
  setAttribute(name,value) {this[name] = value;}
  focus() {focused = this;}
  querySelector(selector) {return this.all().find(n=>selector===n.tag || selector==='.'+n.className);}
  querySelectorAll(tag) {return this.all().filter(n=>n.tag===tag);}
  click() {}
  remove() {}
  all() {return [this,...this.children.flatMap(n=>n.all())];}
}
const markup = readFileSync('src/index.html','utf8');
const nodes = new Map([...markup.matchAll(/<(\w+)[^>]*\sid="([^"]+)"/g)]
  .map(([,tag,id])=>[id,new NodeDouble(tag)]));
const get = id=>nodes.get(id);
globalThis.document = {createElement:tag=>new NodeDouble(tag),getElementById:get};
globalThis.window = {addEventListener(){},scrollTo(){}};
await import('../src/app.mjs');
const {editor,deckFilename}=await import('../src/editor.mjs');
const checkboxes=root=>root.querySelectorAll('input').filter(n=>n.type==='checkbox');

const find = predicate=>get('work').all().find(predicate);
const action = label=>find(n=>n.textContent===label).onclick();
const select = i=>get('modes').children[i].onclick();

test('concept map notes export identifies PDF pages and pasted notes',async t=>{
  globalThis.loadReader=()=>import('pdfjs-dist/legacy/build/pdf.mjs');
  document.body=new NodeDouble('body');
  t.after(()=>{delete globalThis.loadReader; delete document.body;});
  let download;
  t.mock.method(URL,'createObjectURL',blob=>{download=blob; return 'blob:notes';});
  const mapLines=async()=>{
    get('save').onclick();
    const notes=await download.text();
    const map=notes.split('\nMAPPA\n')[1];
    assert.ok(map);
    return map.split('\n');
  };

  const pdf=new File([readFileSync('examples/leaves.pdf')],'leaves.pdf',{type:'application/pdf'});
  get('file').onchange({target:{files:[pdf],value:pdf.name}});
  for (let attempt=0;attempt<100 && get('title').textContent!=='leaves';attempt++) {
    await new Promise(resolve=>setTimeout(resolve,10));
  }
  assert.equal(get('title').textContent,'leaves');
  t.mock.method(globalThis,'setTimeout',()=>0);
  const pdfLines=await mapLines();
  assert.ok(pdfLines.every(line=>/ → .+ \(Pagina [12]\)$/.test(line)));
  assert.ok(pdfLines.some(line=>line.endsWith('(Pagina 2)')));

  get('notes').value='La fotosintesi produce glucosio nelle foglie. La clorofilla assorbe energia luminosa.';
  get('start').onclick();
  const pastedLines=await mapLines();
  assert.ok(pastedLines.every(line=>/ → .+ \(Appunti\)$/.test(line)));
});

test('demo, study modes, quiz retry and reset',()=>{
  get('sample').onclick();
  assert.equal(get('desk').hidden,false);
  assert.equal(get('work').children.length,7);
  assert.equal(get('modes').children.length,5);
  const firstLine = find(n=>n.tag==='p').textContent.toLowerCase();
  select(1);
  action('Scopri la risposta');
  action('Da ripassare');
  select(3);
  action('Confronta con il testo');
  action('La so');
  select(4);
  assert.ok(find(n=>n.tag==='details'));
  select(1);
  assert.ok(find(n=>n.textContent.includes('Flashcard · 2 /')));
  select(2);
  let attempts=0, wrong=0;
  while (find(n=>n.className==='choices')) {
    const choices=find(n=>n.className==='choices').children;
    // At least the first answer must be wrong, regardless of choice order.
    const prompt = find(n=>n.className==='question').textContent.toLowerCase();
    const choice = choices.find(n=>prompt.replaceAll('______',n.textContent)!==firstLine);
    choice.onclick();
    if (find(n=>n.className==='bad')) wrong++;
    assert.ok(find(n=>n.className==='good'));
    find(n=>n.className==='primary').onclick();
    assert.ok(++attempts<=16);
  }
  assert.ok(attempts>1);
  assert.ok(find(n=>n.textContent===`Risposte corrette · ${attempts-wrong} su ${attempts}`));
  assert.ok(wrong>=1);
  {
    action('Ripassa gli errori');
    assert.ok(find(n=>n.textContent==='Quiz · 1 / '+wrong));
  }
  get('reset').onclick();
  assert.equal(get('desk').hidden,true);
  assert.equal(get('work').children.length,0);
});
test('pasting text handles missing content and small decks',()=>{
  get('textTab').onclick();
  get('notes').value = 'Corto';
  get('start').onclick();
  assert.equal(get('status').className,'error');
  get('notes').value = 'La clorofilla assorbe la luce.';
  get('start').onclick();
  select(2);
  assert.match(get('work').children[0].textContent,/Servono/);
  select(1);
  action('Scopri la risposta');
  action('La so');
  assert.ok(find(n=>n.textContent==='Carte apprese · 1 su 1'));
});

test('quiz preserves keyboard position after answers, advancement, and retry',()=>{
  get('sample').onclick();
  focused = get('modes').children[2];
  select(2);
  assert.equal(focused,get('modes').children[2]);

  const firstLine = (() => {
    select(0);
    return find(n=>n.tag==='p').textContent.toLowerCase();
  })();
  select(2);
  const prompt = find(n=>n.className==='question').textContent.toLowerCase();
  const wrongChoice = find(n=>n.className==='choices').children
    .find(n=>prompt.replaceAll('______',n.textContent)!==firstLine);
  wrongChoice.onclick();
  assert.equal(focused,find(n=>n.className==='answer'));
  assert.equal(focused.tabindex,'-1');
  assert.equal(focused.textContent.startsWith('La parola'),true);
  action('Avanti');
  assert.equal(focused,find(n=>n.className==='question'));

  while (find(n=>n.className==='choices')) {
    find(n=>n.className==='choices').children[0].onclick();
    assert.equal(focused,find(n=>n.className==='answer'));
    find(n=>n.className==='primary').onclick();
  }
  assert.match(focused.textContent,/^Risposte corrette/);
  action('Ripassa gli errori');
  assert.equal(focused,find(n=>n.className==='question'));
});

test('quiz answer cues identify wrong and correct choices in text and accessible names',()=>{
  get('sample').onclick();
  const firstLine = (() => {
    select(0);
    return find(n=>n.tag==='p').textContent.toLowerCase();
  })();
  select(2);
  const prompt = find(n=>n.className==='question').textContent.toLowerCase();
  const choices = find(n=>n.className==='choices').children;
  const wrong = choices.find(n=>prompt.replaceAll('______',n.textContent)!==firstLine);
  const correct = choices.find(n=>prompt.replaceAll('______',n.textContent)===firstLine);

  assert.ok(choices.every(choice=>choice.children.length===0));
  wrong.onclick();
  const revealed = find(n=>n.className==='choices').children;
  const wrongAfter = revealed.find(n=>n.textContent===wrong.textContent);
  const correctAfter = revealed.find(n=>n.textContent===correct.textContent);
  assert.equal(wrongAfter.className,'bad');
  assert.equal(wrongAfter.children[0].textContent,'La tua risposta è errata');
  assert.equal(wrongAfter['aria-label'],`${wrongAfter.textContent}. La tua risposta è errata`);
  assert.equal(correctAfter.className,'good');
  assert.equal(correctAfter.children[0].textContent,'Risposta corretta');
  assert.equal(correctAfter['aria-label'],`${correctAfter.textContent}. Risposta corretta`);
  assert.equal(focused,find(n=>n.className==='answer'));
});

test('correct quiz choice gets one combined cue without duplicate labels',()=>{
  get('sample').onclick();
  const firstLine = (() => {
    select(0);
    return find(n=>n.tag==='p').textContent.toLowerCase();
  })();
  select(2);
  const prompt = find(n=>n.className==='question').textContent.toLowerCase();
  const choices = find(n=>n.className==='choices').children;
  const correct = choices.find(n=>prompt.replaceAll('______',n.textContent)===firstLine);

  correct.onclick();
  const correctAfter = find(n=>n.className==='choices').children
    .find(n=>n.textContent===correct.textContent);
  assert.equal(correctAfter.className,'good');
  assert.equal(correctAfter.children.length,1);
  assert.equal(correctAfter.children[0].textContent,'La tua risposta è corretta');
  assert.equal(correctAfter['aria-label'],`${correctAfter.textContent}. La tua risposta è corretta`);
  assert.equal(find(n=>n.className==='choices').children.filter(choice=>choice.children.length>0).length,1);
  assert.equal(focused,find(n=>n.className==='answer'));
});
for (const [mode,reveal,answer] of [[1,'Scopri la risposta','label'],[3,'Confronta con il testo','extract']]) {
  test(`${reveal} keeps focus through rating, results, retry and restart`,()=>{
    get('sample').onclick();
    focused = get('modes').children[mode];
    select(mode);
    assert.equal(focused,get('modes').children[mode]);
    const checkFocus = selector=>{
      const target = get('work').querySelector(selector);
      assert.ok(target);
      assert.equal(focused,target);
      assert.equal(target.tabindex,'-1');
    };

    action(reveal);
    checkFocus('.'+answer);
    action('Da ripassare');
    checkFocus('.question');
    while (find(n=>n.textContent===reveal)) {
      action(reveal);
      checkFocus('.'+answer);
      action('La so');
    }
    checkFocus('h3');
    assert.match(focused.textContent,/^Carte apprese/);
    action('Ripassa gli errori');
    checkFocus('.question');
    action(reveal);
    action('La so');
    checkFocus('h3');
    assert.equal(focused.textContent,'Carte apprese · 1 su 1');
    action('Ricomincia');
    checkFocus('.question');
  });
}

test('summary selector preserves keyboard focus after changing length',()=>{
  get('sample').onclick();

  let selector = find(n=>n.tag==='select');
  assert.ok(selector);

  selector.value = '3';
  selector.onchange();

  selector = find(n=>n.tag==='select');

  assert.equal(focused,selector);
  assert.equal(selector.tabindex,undefined);
  assert.ok(selector.children.find(n=>n.value===3).selected);

  selector.value = '10';
  selector.onchange();

  selector = find(n=>n.tag==='select');

  assert.equal(focused,selector);
  assert.equal(selector.tabindex,undefined);
  assert.ok(selector.children.find(n=>n.value===10).selected);
});

test('deck filenames preserve accents and use one safe export extension',()=>{
  assert.equal(deckFilename('  Biologia 2  ','tsv'),'Biologia 2.tsv');
  assert.equal(deckFilename('Caffè e tè.TSV.json','json'),'Caffè e tè.json');
  assert.equal(deckFilename('Leçon.JSON','tsv'),'Leçon.tsv');
  assert.equal(deckFilename('Biologia.json .tsv. ','json'),'Biologia.json');
  assert.equal(deckFilename('Unità 1: A/B\\C?','json'),'Unità 1_ A_B_C_.json');
  assert.equal(deckFilename('CON','tsv'),'_CON.tsv');
  assert.equal(deckFilename('LPT1.notes','json'),'_LPT1.notes.json');
  for (const name of ['', ' \t ', '...', '.json', '<>:"/\\|?*']) {
    assert.equal(deckFilename(name,'json'),'PDF2Study.json');
  }
});

for (const en of [false,true]) {
  test('review names downloads without changing their contents ('+(en?'English':'Italian')+')',async t=>{
    const root=new NodeDouble('div');
    document.body=new NodeDouble('body');
    t.after(()=>{delete document.body;});
    let data;
    t.mock.method(URL,'createObjectURL',blob=>{data=blob; return 'blob:deck';});
    t.mock.method(globalThis,'setTimeout',()=>0);
    editor(root,[{prompt:'Question',answer:'Leaves',page:1,text:'Leaves absorb sunlight.'}],en);
    const label=root.querySelector('.deck-name');
    assert.equal(label.textContent,en?'Deck name (optional)':'Nome del mazzo (facoltativo)');
    const name=label.querySelector('input');
    for (const [format,title] of [['json','JSON'],['tsv',en?'Download TSV':'Scarica TSV']]) {
      const download=root.all().find(n=>n.textContent===title);
      name.value='';
      download.onclick();
      assert.equal(document.body.children.at(-1).download,'PDF2Study.'+format);
      const original=await data.text();
      name.value='Caffè 2.tsv';
      download.onclick();
      assert.equal(document.body.children.at(-1).download,'Caffè 2.'+format);
      assert.equal(await data.text(),original);
    }
  });
}

test('review can restore all excluded cards without losing edits or bypassing validation',()=>{
  for (const en of [false,true]) {
    const root=new NodeDouble('div');
    const cards=[{prompt:'Question one',answer:'Answer one',page:1,text:'Source one'},
      {prompt:'Question two',answer:'Answer two',page:2,text:'Source two'}];
    editor(root,cards,en);
    const all=()=>root.all();
    const boxes=checkboxes(root);
    const fields=all().filter(n=>n.tag==='textarea');
    const downloads=all().filter(n=>n.tag==='button' && (n.textContent==='JSON'||n.textContent===(en?'Download TSV':'Scarica TSV')));
    fields[0].value='Edited question'; fields[0].oninput();
    fields[3].value=' '; fields[3].oninput();
    for (const box of boxes) {box.checked=false; box.onchange();}
    const selectAll=all().find(n=>n.textContent===(en?'Select all':'Seleziona tutte'));
    const notice=all().find(n=>n.children.includes(selectAll));
    assert.equal(notice.hidden,false);
    assert.ok(downloads.every(button=>button.disabled));
    selectAll.onclick();
    assert.equal(notice.hidden,true);
    assert.equal(focused,boxes[0]);
    assert.ok(boxes.every(box=>box.checked));
    assert.equal(fields[0].value,'Edited question');
    assert.equal(fields[3].value,' ');
    assert.ok(downloads.every(button=>button.disabled));
    fields[3].value='Restored answer'; fields[3].oninput();
    assert.ok(downloads.every(button=>!button.disabled));
  }
});
for (const [en,label] of [[false,'Vai al campo vuoto'],[true,'Go to empty field']]) {
  test(`review jumps to the first incomplete included field (${en?'English':'Italian'})`,()=>{
    const root=new NodeDouble('div');
    const cards=Array.from({length:3},(_,index)=>({
      prompt:'Question '+index,answer:'Answer '+index,page:index+1,text:'Source '+index
    }));
    editor(root,cards,en);
    const boxes=checkboxes(root);
    const fields=root.all().filter(n=>n.tag==='textarea');
    const jump=root.all().find(n=>n.tag==='button' && n.textContent===label);
    assert.ok(jump);
    assert.equal(jump.hidden,true);

    fields[0].value=''; fields[0].oninput();
    boxes[0].checked=false; boxes[0].onchange();
    assert.equal(jump.hidden,true);

    fields[3].value=' \t '; fields[3].oninput();
    fields[4].value='\u200B'; fields[4].oninput();
    fields[5].value=''; fields[5].oninput();
    assert.equal(jump.hidden,false);
    jump.onclick();
    assert.equal(focused,fields[3]);

    fields[3].value='Answer two'; fields[3].oninput();
    jump.onclick();
    assert.equal(focused,fields[4]);
    fields[4].value='Question three'; fields[4].oninput();
    jump.onclick();
    assert.equal(focused,fields[5]);
    fields[5].value='Answer three'; fields[5].oninput();
    assert.equal(jump.hidden,true);
  });
}

for (const [en,selected,incomplete] of [
  [false,'2 / 2 selezionate','Completa la carta 2'],
  [true,'2 / 2 selected','Complete card 2']
]) {
  test(`review only updates the live status when its text changes (${en?'English':'Italian'})`,()=>{
    const root=new NodeDouble('div');
    editor(root,[
      {prompt:'First question',answer:'First answer'},
      {prompt:'Second question',answer:'Second answer'}
    ],en);
    const count=root.all().find(n=>n.tag==='strong' && n.role==='status');
    const answer=root.all().filter(n=>n.tag==='textarea')[3];
    const include=checkboxes(root)[1];
    const jump=root.all().find(n=>n.textContent===(en?'Go to empty field':'Vai al campo vuoto'));
    const json=root.all().find(n=>n.textContent==='JSON');
    assert.equal(count.textContent,selected);
    let text=count.textContent;
    const writes=[];
    Object.defineProperty(count,'textContent',{
      get:()=>text,
      set:value=>{text=value; writes.push(value);}
    });
    const edit=value=>{answer.value=value; answer.oninput();};

    edit('Edited answer');
    assert.deepEqual(writes,[]);
    edit('');
    edit(' ');
    assert.deepEqual(writes,[incomplete]);
    assert.equal(json.disabled,true);
    assert.equal(jump.hidden,false);
    jump.onclick();
    assert.equal(focused,answer);

    edit('Fixed answer');
    assert.deepEqual(writes,[incomplete,selected]);
    assert.equal(json.disabled,false);
    assert.equal(jump.hidden,true);

    include.checked=false;
    include.onchange();
    assert.deepEqual(writes,[incomplete,selected,en?'1 / 2 selected':'1 / 2 selezionate']);
  });
}

test('quiz preserves uppercase acronyms and scoring',()=>{
  get('notes').value='Il DNA contiene informazioni genetiche. La cellula produce energia chimica.';
  get('start').onclick();
  select(2);

  const choices = find(n=>n.className==='choices').children;
  const dna = choices.find(n=>n.textContent==='DNA');
  assert.ok(dna);
  dna.onclick();

  const result = find(n=>n.className==='good');
  assert.equal(result.textContent,'DNA');
  assert.equal(result['aria-label'],'DNA. La tua risposta \u00e8 corretta');
  assert.equal(find(n=>n.className==='answer').textContent,'Esatto!');
});

test('review rejects empty and oversized PDFs without losing edits, then accepts 20 MB',async t=>{
  const root=get('reviewRoot');
  editor(root,[{prompt:'Original',answer:'Leaves',page:1,text:'Leaves absorb sunlight.'}],true);
  const draft=root.querySelector('textarea');
  draft.value='Edited question';
  draft.oninput();

  let loads=0;
  globalThis.loadReader=async()=>{
    loads++;
    return {getDocument:()=>({
      promise:Promise.resolve({numPages:1,getPage:async()=>({
        getTextContent:async()=>({items:[{str:'Chlorophyll absorbs sunlight inside chloroplasts.',transform:[1,0,0,1,0,0]}]}),
        cleanup(){}
      })}),
      destroy(){}
    })};
  };
  t.after(()=>{delete globalThis.loadReader;});
  const choose=async size=>{
    const file={name:'notes.pdf',size,arrayBuffer:async()=>new ArrayBuffer(1)};
    const target={files:[file],value:file.name};
    await get('reviewFile').onchange({target});
    assert.equal(target.value,'');
    assert.ok(!get('reviewUpload').disabled);
    return get('reviewSource').textContent;
  };
  for (const [size,message] of [[0,/empty/i],[20_000_001,/20 MB/]]) {
    assert.match(await choose(size),message);
    assert.equal(loads,0);
    assert.equal(root.querySelector('textarea').value,'Edited question');
  }
  assert.equal(await choose(20_000_000),'notes.pdf');
  assert.equal(loads,1);
  assert.notEqual(root.querySelector('textarea'),draft);
});

test('review preserves changed drafts until a valid replacement is confirmed',async t=>{
  const root=get('reviewRoot');
  const status=get('reviewSource');
  const upload=get('reviewUpload');
  let fail=false;
  globalThis.loadReader=async()=>({getDocument:()=>({
    promise:fail ? Promise.reject(new Error('Unreadable PDF')) : Promise.resolve({
      numPages:1,getPage:async()=>({
        getTextContent:async()=>({items:[{str:'Chlorophyll absorbs sunlight inside chloroplasts. Oxygen escapes through tiny pores in leaves.',transform:[1,0,0,1,0,0]}]}),
        cleanup(){}
      })
    }),
    destroy(){}
  })});
  t.after(()=>{delete globalThis.loadReader;});
  let allow=false;
  const prompts=[];
  window.confirm=message=>{prompts.push(message); return allow;};
  t.after(()=>{delete window.confirm;});
  const choose=async name=>{
    const file={name,size:1,arrayBuffer:async()=>new ArrayBuffer(1)};
    await get('reviewFile').onchange({target:{files:[file],value:name}});
    assert.equal(upload.disabled,false);
  };

  await choose('first.pdf');
  const draft=root.querySelector('textarea');
  const original=draft.value;
  const included=checkboxes(root)[0];
  draft.value='Edited question';
  draft.oninput();
  included.checked=false;
  included.onchange();

  fail=true;
  await choose('unreadable.pdf');
  assert.match(status.textContent,/could not read/i);
  assert.equal(prompts.length,0);
  assert.equal(root.querySelector('textarea'),draft);
  assert.equal(draft.value,'Edited question');
  assert.equal(included.checked,false);

  fail=false;
  await choose('second.pdf');
  assert.match(prompts[0],/discard/i);
  assert.match(status.textContent,/cancel/i);
  assert.equal(root.querySelector('textarea'),draft);
  assert.equal(draft.value,'Edited question');
  assert.equal(included.checked,false);
  assert.equal(focused,upload);

  const reset=root.all().find(node=>node['aria-label']==='Reset card 1');
  reset.onclick();
  assert.equal(draft.value,original);
  assert.equal(included.checked,true);
  await choose('second.pdf');
  assert.equal(prompts.length,1);
  assert.equal(status.textContent,'second.pdf');
  const next=checkboxes(root)[0];
  next.checked=false;
  next.onchange();
  allow=true;
  await choose('third.pdf');
  assert.equal(prompts.length,2);
  assert.equal(status.textContent,'third.pdf');
  assert.notEqual(checkboxes(root)[0],next);
  assert.equal(checkboxes(root)[0].checked,true);
  assert.equal(root.querySelector('.deck-name').querySelector('input').value,'');
});

test('review explains password-protected PDFs, preserves drafts, and allows retry',async t=>{
  const root=get('reviewRoot');
  const status=get('reviewSource');
  const upload=get('reviewUpload');
  let mode='ok';
  globalThis.loadReader=async()=>({getDocument:()=>({
    promise:mode==='password'
      ? Promise.reject(Object.assign(new Error('No password given'),{name:'PasswordException'}))
      : mode==='other'
        ? Promise.reject(new Error('Corrupt stream'))
        : Promise.resolve({
            numPages:1,getPage:async()=>({
              getTextContent:async()=>({items:[{str:'Mitochondria generate ATP during cellular respiration. Enzymes lower activation energy in cells.',transform:[1,0,0,1,0,0]}]}),
              cleanup(){}
            })
          }),
    destroy(){}
  })});
  t.after(()=>{delete globalThis.loadReader;});
  window.confirm=()=>true;
  t.after(()=>{delete window.confirm;});
  const choose=async name=>{
    const file={name,size:1,arrayBuffer:async()=>new ArrayBuffer(1)};
    await get('reviewFile').onchange({target:{files:[file],value:name}});
    assert.equal(upload.disabled,false);
  };

  await choose('initial.pdf');
  const draft=root.querySelector('textarea');
  draft.value='Custom draft edit';
  draft.oninput();

  mode='password';
  await choose('locked.pdf');
  assert.match(status.textContent,/password/i);
  assert.match(status.textContent,/unprotected/i);
  assert.equal(root.querySelector('textarea'),draft);
  assert.equal(draft.value,'Custom draft edit');
  assert.equal(focused,upload);

  mode='other';
  await choose('broken.pdf');
  assert.match(status.textContent,/could not read/i);
  assert.equal(root.querySelector('textarea'),draft);
  assert.equal(draft.value,'Custom draft edit');

  mode='ok';
  await choose('unprotected.pdf');
  assert.equal(status.textContent,'unprotected.pdf');
  assert.notEqual(root.querySelector('textarea'),draft);
});
