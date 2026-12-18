'use strict';
// A user utterance is the sole source of operation and path. File contents and generated text are data.
const {textTypes,office}=require('./documents.cjs');
const suffixes=[...textTypes,...office,'pdf'];
const supported=new RegExp('\\.(?:'+suffixes.join('|')+')(?![\\p{L}\\d_.])','iu');
const extHint=new RegExp('(?:[a-z]:[\\\\/](?:[^<>:"«»?*|\\n]+?[\\\\/])*(?:[^<>:"«»?*|\\\\/\\n]+?)|[\\p{L}\\d_.$~@()&+\\-/\\\\]+)\\.(?:'+suffixes.join('|')+')(?![\\p{L}\\d_.])','iu');
const locs={
  desktop:/(?:^|\s)(?:на|с|у меня на|со)\s+(?:мо[её]м\s+)?рабоч(?:ем|ий|его)\s+стол(?:е|а)?(?=[\s,.!?:]|$)/iu,
  documents:/(?:^|\s)(?:в|из)\s+(?:моих\s+|мо[её]м\s+)?документ(?:ах|ы|ов)(?=[\s,.!?:]|$)/iu,
  downloads:/(?:^|\s)(?:в|из)\s+загрузк(?:ах|и|ок)(?=[\s,.!?:]|$)/iu,
  root:/(?:^|\s)(?:в|из|на)\s+(?:рабочую|рабочей)\s+папк[уеия](?=[\s,.!?:]|$)/iu
};
function stripQuote(s){
  const t=String(s||'').trim();
  const match=t.match(/^[«„“"']([\s\S]*)[»“”"']\s*[.!?]?$/u);
  return match?match[1]:t;
}
function suffix(text){
  if(/(?:\bxlsx\b|таблиц|эксел|\bexcel\b)/iu.test(text))return 'xlsx';
  if(/(?:\bpptx\b|презентаци|пауэрпоинт|\bpower\s?point\b|слайд)/iu.test(text))return 'pptx';
  if(/(?:\bdocx?\b|ворд|\bword\b|реферат)/iu.test(text))return 'docx';
  if(/(?:\bhtml\b|веб.страниц|сайт)/iu.test(text))return 'html';
  if(/(?:\bpython\b|пайтон|питон)/iu.test(text))return 'py';
  if(/(?:\bmarkdown\b|маркдаун)/iu.test(text))return 'md';
  if(/(?:\bpdf\b|пдф)/iu.test(text))return 'pdf';
  return 'txt';
}
function cleanName(s){
  let t=s.trim().replace(/^\s*(?:с именем|под именем|под названием|с названием|называется|назови(?: его)?)\s+/iu,'').trim();
  t=t.replace(/[!.?,\s:]+$/,'').replace(/^(?:этот|новый|мне)\s+/iu,'').trim();
  if(/^(?:этот|новый|его|него|нем|нём|нём же|там|е[её]|не[её]|туда|внутри|текущий|прикрепл[её]нный|данный|последний|и|пустой)$/iu.test(t))return '';
  return stripQuote(t);
}
const create=/^(?:создай(?:те)?|сделай(?:те)?|заведи|подготовь|сгенерируй|собери|напиши|сохрани|составь|запиши|оформи|создать|сохранить)\s+/iu;
const change=/^(?:и\s+)?(?:добавь|допиши|дописывай|вставь|дополни|поменяй|исправь|обнови|отредактируй|отрeдактируй|измени|замени|перепиши|переделай|переведи|сократи|убери|удали|редактируй|улучши|заполни|перезапиши|заменить|изменить|поправь|перефразируй)(?:\s+|$)/iu;
const read=/^(?:прочитай|открой для чтения|покажи(?: мне)?(?: содержимое)?|что (?:написано |находится )?в|выведи содержимое|прочти|посмотри)\s+/iu;
const fileWords=/(?:^|\s)(?:(?:текстов(?:ый|ом|ого)|ворд|эксель|новый|новом|пустой)\s+)*(?:файл(?:ик|ы|а|е|ом|у)?|текстовик|текстов(?:ый|ом)\s+документ|документ(?:е|а|ом)?|папк(?:у|е|а|и)|директорию|презентаци[юия]|таблиц[ауе]|ворд|блокнот(?:е)?|сайт|реферат|\b(?:docx|xlsx|txt|pptx|html|word|excel|powerpoint|pdf|markdown)\b)(?=[\s,.:]|$)/iu;
const pronoun=/(?:^|\s)(?:этот файл|его|него|нему|нем|нём|туда|там|сюда|не[её]|ней|е[её]|к нему|в конец|в начало|внутри)(?=[\s,:.!?]|$)/iu;
function fileIntent(raw,{name='Крул',last='',attached=false}={}){
  if(typeof raw!=='string')return;
  let q=raw.trim().replace(/^(?:ну\s+)?(?:теперь|а теперь|и теперь|а ещ[её]|ещ[её]|окей|ладно|давай)[ ,]+/iu,'');
  if(name&&q.slice(0,name.length).toLowerCase()===name.toLowerCase()&&/^[ ,!]/.test(q.slice(name.length)))q=q.slice(name.length).replace(/^[\s,!]+/,'');
  q=q.replace(/^(?:(?:могла бы ты|ты можешь|можешь(?: мне)?|прошу тебя|пожалуйста|давай|сможешь|попробуй)[, ]+)+/iu,'')
    .replace(/,\s*пожалуйста[.!?]?$/iu,'').replace(/^(?:и\s+)?(создай|сделай|сохрани),?\s+(?:мне|пожалуйста)\s+/iu,'$1 ');
  if(!q||/^(?:как|почему|объясни|расскажи|помоги|не |нужно ли|покажи как|напомни|запомни|найди файл|покажи заметки)/iu.test(q))return;
  const make=create.test(q),edit=change.test(q),reading=read.test(q);
  if(!make&&!edit&&!reading)return;
  const ref=Boolean(last||attached);
  const explicit=fileWords.test(q)||supported.test(q)||/[a-z]:[\\/]/i.test(q);
  if(!explicit&&!(ref&&(edit&&(pronoun.test(q)||attached||/^(?:допиши|добавь (?:строку|в конец)|замени|исправь ошибки|убери строку|перепиши|переведи (?:его|е[её]))/iu.test(q))||(reading||/^(?:напиши|запиши)/iu.test(q))&&pronoun.test(q))||/^сохрани(?:\s+(?:это|ответ|код|текст|предыдущий ответ|последний ответ))?(?:\s+(?:в |на |как )|$)/iu.test(q)))return;
  if(/^(?:удали|убери)\s+(?:мне\s+)?(?:файл|папк)/iu.test(q))return {op:'unsupported',reason:'Удаление файлов из чата отключено. Могу убрать конкретную строку в файле и показать правку.'};
  if(/^(?:покажи|прочитай)(?: мне)?[,\s]+(?:как|почему|пример|код для|список команд)\s/iu.test(q))return;
  let head=q,body=null;
  const cut=q.match(/(?:[,\s]+(?:(?:а\s+затем|затем|и|и\s+потом)\s+)?(?:напиши|впиши|запиши|добавь|помести|вставь|заполни)(?:\s+(?:в\s+н[её]м|в\s+н(?:его|е[её])|туда|там|внутри|следующее|текст(?:ом)?|слова?|фразу|строку|содержимым))*(?:\s*[:—]\s*|\s+)|[,\s]+(?:со?\s+(?:следующим\s+)?(?:текстом|содержимым|содержанием|надписью|фразой|данными|текстом внутри)|где (?:написано|будет написано)|текст файла)(?:\s*[:—]\s*|\s+)|(?<!\d):(?![\\/])\s*|\r?\n)/iu);
  if(cut&&cut.index>0&&(!edit||!/^замени/iu.test(q))){
    const before=q.slice(0,cut.index);
    if(fileWords.test(before)||supported.test(before)||ref&&edit){
      head=before;body=stripQuote(q.slice(cut.index+cut[0].length));
    }
  }
  let location='';
  for(const [key,re] of Object.entries(locs))if(re.test(head)){location=key;head=head.replace(re,' ');break}
  head=head.replace(/\s+/gu,' ').trim();
  const folder=/(?:^|\s)(?:папк[уиа]|директорию)(?:\s|$)/iu.test(head)&&!supported.test(head)&&!/(?:файл|документ)/iu.test(head);
  const folderIn=head.match(/(?:^|\s)в\s+папк[еу]\s+([«"„“][^»"“”]+[»"“”]|[^\s,:!?]+)/iu);
  if(folderIn)head=head.replace(folderIn[0],' ');
  const quoted=[...head.matchAll(/[«"„“]([^»"“”\r\n]+)[»"“”]/gu)].map(m=>m[1]);
  let full=head.match(extHint)?.[0];
  const base=head.match(/(?:^|\s)(?:файл(?:ик|е)?|документ)\s+(?:(?:под названием|с названием|под именем|с именем)\s+)?([^,;:?!«»"<>\n]+)/iu)?.[1];
  if(full&&base?.includes(full)&&!/[\\/]/.test(full)){
    const candidate=base.slice(0,base.indexOf(full)+full.length).trim();
    if(candidate.length<96&&!/^(?:в |для |из |на |и |с |как |со |по |под |под названием |с именем )/iu.test(candidate))full=candidate;
  }
  const candid=quoted.find(s=>supported.test(s)||/^[a-z]:[\\/]/i.test(s));
  const roughHint=folder?'':suffix(head);
  const fileLabel=head.match(fileWords);
  let nameHint=candid||full||'';
  if(!nameHint&&fileLabel){
    const tail=head.slice(fileLabel.index+fileLabel[0].length).trim();
    if(/^(?:(?:с именем|под именем|под названием|с названием|назови(?: его)?)\s+)?[«"„“]/iu.test(tail)){
      nameHint=tail.match(/[«"„“]([^»"“”]+)[»"“”]/u)?.[1];
    }else if(folder||/^(?:с именем|под именем|под названием|с названием|назови(?: его)?)\s+/iu.test(tail)
       ||/^(?:файл|текстов|документ|блокнот)/iu.test(fileLabel[0].trim())&&tail.length<78){
      if(/^(?:с названием|под названием|с именем|под именем)\s+/iu.test(tail)||!/^(?:на тему|про |о |об |из |для |в |со? |содержащ|где |по |и |как |(?:все )?ошибк|замени|котор|чтобы|формат|со? следующ|подготовь)/iu.test(tail))
        nameHint=cleanName(tail.split(/\s+(?:и |в |строку |слово |фразу |на |замени |поменяй |добавь |для )/iu)[0]);
    }
  }
  if(/^(?:word|excel|powerpoint|ворд|txt|docx|pptx|xlsx|pdf)$/iu.test(nameHint))nameHint='';
  if(!nameHint&&/^сохрани/iu.test(head)&&quoted.length)nameHint=quoted.at(-1);
  if(!nameHint&&folderIn&&reading)nameHint=stripQuote(folderIn[1]);
  if(!nameHint&&/[\p{L}\d_\-]+\.[\p{L}\d]{1,12}(?:\s|$)/u.test(head)&&!supported.test(head))return {op:'unsupported',reason:'Уточни формат. Поддерживаются текст, код, документы Word, Excel и PowerPoint. Запуск программ из файла отключён.'};
  const savePrev=/^сохрани\s+(?:это|код|текст|результат|ответ|(?:прошлый|предыдущий|последний|свой|твой|этот)\s+(?:ответ|текст|код))/iu.test(q)||/^сохрани\s+(?:как|в)\s+/iu.test(q)&&body===null;
  const useRef=ref&&!nameHint&&(edit||reading||/^(?:запиши|напиши)\s+(?:в него|туда|в н[её]м|там)/iu.test(q));
  const details={location,name:nameHint||'',useRef,directory:folderIn&&!folder?stripQuote(folderIn[1]):'',suffix:roughHint,query:q};
  if(folder)return {...details,op:make?'folder':'list'};
  if(reading)return {...details,op:'read'};
  const append=/^(?:и\s+)?(?:добавь|допиши|вставь|дополни|дописывай|запиши в |напиши в |запиши туда|напиши туда)/iu.test(q);
  if(append||edit||useRef){
    const replacement=/^(?:замени|поменяй|измени|исправь|заменить)/iu.test(q);
    if(replacement){
      const parts=quoted.filter(t=>t!==nameHint);
      if(parts.length===2&&/(?:\sна\s|→|->)/iu.test(q))return {...details,op:'replace',before:parts[0],after:parts[1]};
      let s=head.replace(change,'').trim();
      if(nameHint)s=s.replace(nameHint,'');
      s=s.replace(/(?:^|\s)(?:в|из)\s+(?:файле|файл|документе|н[её]м|ней|таблице)(?=\s|$)/giu,' ')
        .replace(/^(?:в\s+|слово\s+|строку\s+|текст\s+|фразу\s+|там\s+|все\s+|первое\s+)+/iu,'').replace(/\s+в\s*$/iu,'').trim();
      const p=s.trim().match(/^(.+?)\s+(?:на|->|→)\s+(.+)$/iu);
      if(p&&p[1].length&&p[2].length)return {...details,op:'replace',before:stripQuote(p[1].replace(/^(?:строку|текст|слово|фразу)\s+/iu,'')),after:stripQuote(p[2])};
    }
    if(append){
      let t=head.replace(change,'').replace(/^(?:запиши|напиши)\s+/iu,'').trim();
      if(nameHint)t=t.replace('«'+nameHint+'»','').replace('"'+nameHint+'"','').replace(nameHint,'');
      t=t.replace(/(?:^|\s)(?:в\s+(?:этом\s+)?(?:н[её]м|него|не[её]|ней|этот\s+файл|файл(?:е)?|документ(?:е)?|конец|начало)|к нему|сюда|туда|там|новую строку|строку|слова?|текст|фразу)(?=\s|$)/giu,' ')
        .replace(/^\s*в\s+|\s+в\s*$/giu,'').trim();
      const literal=body??quoted.find(v=>v!==nameHint)??stripQuote(t);
      if(literal&&!/^(?:ещ[её]|описание|заголовок|таблицу|раздел|немного|пару |[1-9]\d* (?:строк|слов)|функци|про |абзац|комментарии|пункт|список|подробно)/iu.test(literal))return {...details,op:/в начало/iu.test(head)?'prepend':'append',body:literal};
      if(!literal)return {op:'unsupported',reason:'Что добавить? Например, «допиши в план.txt: встреча в 15:00».'};
    }
    if(body!==null&&/[:\n]/u.test(cut?.[0]||''))return {...details,op:'overwrite',body};
    return {...details,op:'rewrite'};
  }
  if((/^сделай в файле/iu.test(q)||/напиши/iu.test(cut?.[0]||'')&&/^(?:мне |небольшой |короткий |маленький |творческий )?(?:рассказ|историю|новеллу|код |программ|стих|статью|эссе|реферат|отчет|отчёт|инструкци|пример|список |анализ |о |про |резюме|рецепт|текст (?:про|о|на тему)|план |письмо|три |два |пять |[0-9]+ )/iu.test(body||'')))return {...details,op:ref&&/^сделай в файле/iu.test(q)?'rewrite':'generate'};
  if(body!==null||/(?:пустой|пустую)/iu.test(q))return {...details,op:'create',body:body||''};
  if(savePrev||/^сохрани/iu.test(q)&&attached)return {...details,op:'save'};
  if(/(?:на тему|про |об? |по |код |для |где |должен|чтобы|из |котор|(?:сделай|составь|сгенерируй|подготовь|напиши|собери|оформи) (?:сайт|таблиц|реферат|отч[её]т|презентаци)|страниц[уы] |таблиц[уы] со? |список |следующ|слайд|стих|рассказ|историю|план )/iu.test(head.replace(full||'','').replace(fileWords,''))||/(?:проект |программ[ау] |сделай в файле |скрипт |функцию |создай (?:страницу|игру) |реши |сохрани в )/iu.test(head)||attached||roughHint!=='txt'&&/презентац|реферат|сайт/iu.test(head))return {...details,op:'generate'};
  return {...details,op:'create',body:''};
}
module.exports={fileIntent,suffixes};
