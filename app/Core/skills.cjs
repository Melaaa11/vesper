const {randomUUID}=require('node:crypto');

const {spokenCommands}=require('./gestures.cjs');
const examples={
  calc:'Открой калькулятор',notepad:'Открой блокнот',downloads:'Открой загрузки',
  docs:'Открой документы',browser:'Открой браузер',play:'Пауза',next:'Следующий трек',
  prev:'Предыдущий трек',up:'Громче',down:'Тише',mute:'Выключи звук',
  ...spokenCommands,dock:'Сядь на окно',stand:'Встань',stopDance:'Останови танцы',musicOn:'Танцуй под музыку',musicOff:'Не танцуй под музыку',
  time:'Который час',date:'Какое сегодня число',memory:'Что ты помнишь обо мне',notes:'Покажи заметки',
  events:'Покажи напоминания'
};
const names={
  calc:['запусти калькулятор','калькулятор'],notepad:['запусти блокнот','открой блокнот виндовс'],
  play:['поставь на паузу','включи музыку','продолжи музыку','останови музыку'],
  next:['дальше трек','следующая песня'],prev:['предыдущая песня'],
  up:['сделай громче','увеличь громкость'],down:['сделай тише','уменьши громкость'],mute:['включи звук','без звука'],
  heart:['улыбнись мне','улыбнись пожалуйста'],wave:['помаши','поприветствуй меня'],dance:['танцуй','потанцуй','давай танцевать'],turn:['покружись','повернись вокруг себя'],
  bloom:['подари цветы','букет','покажи букет','покажи цветы','подари розы','розы','цветы'],
  butterfly:['бабочки','поймай бабочку','покажи бабочек','бабочка','поиграй с бабочками'],
  focus:['покажи на ушки','поза с пальцами','покажи на себя пальцами','покажи на крылышки','поза как на фото'],
  peace:['покажи викторию','знак победы','позируй','фото','сделай позу для фото'],paws:['мяу','лапки','мяукни','сделай лапки','ня','няша'],
  peek:['ку ку','куку','прятки','спрячься'],hurry:['подзови меня','поманить рукой','помани меня рукой'],
  phonk:['фонк','фанк танец','потанцуй под фонк'],folk:['народный танец','хоровод','спляши','станцуй русскую народную'],
  rap:['станцуй реп','станцуй под рэп','станцуй под реп','рэп','реп','рэп танец','станцуй рэп'],
  melancholy:['меланхолия','станцуй меланхолию','станцуй медляк','станцуй грустный танец','медляк','грустный танец'],
  waltz:['вальс','потанцуй вальс'],swing:['станцуй джаз','джаз','свинг'],hiphop:['станцуй хип-хоп','потанцуй хип хоп','хип хоп'],
  electro:['диско','станцуй электро','станцуй под электронную музыку','шафл'],latin:['станцуй латину','сальса'],idol:['к поп','станцуй к поп','станцуй поп танец'],
  breaks:['станцуй днб','драм н бейс','станцуй брейк'],lofi:['станцуй лофи','лоу фай','станцуй медленный танец'],rock:['станцуй под рок','станцуй металл','рок'],
  sit:['сядь','сядь на месяц','посиди','сядь на полумесяц','отдохни'],
  dock:['присядь на окно','сядь на край окна','сядь на окошко'],stopDance:['стоп','стой','перестань танцевать','останови танец','прекрати танец','хватит танцевать','стоп танец'],stand:['поднимись','слезь с окна','вставай'],
  musicOn:['танцуй в такт музыке','танцуй в такт'],musicOff:['выключи танец под музыку','не танцуй в такт'],
  bat:['позови мышку','поиграй с мышкой','покажи летучую мышь','поиграй с летучей мышью'],
  book:['почитай','возьми книгу','открой книгу','почитай книжку'],keys:['попечатай','печатай'],
  walk:['погуляй','пройдись','походи','пройдись по экрану','прогуляйся по рабочему столу'],
  hair:['поправь прическу','расчешись'],giggle:['посмейся','смеяться','рассмейся'],
  tea:['чай','выпей чай','попей чаю','чаепитие'],arcade:['возьми геймпад','поиграй с геймпадом','поиграй в игры'],
  parasol:['достань зонт','открой зонт','покажи зонтик'],kitten:['позови кота','позови котенка','погладь кота','возьми котенка','покажи котенка'],
  sleep:['усни','поспи','отдохни немного'],applause:['поаплодируй'],letter:['покажи открытку'],shy:['смутись'],clock:['покажи часы'],
  stretch:['разомнись'],pout:['обидься','покажи злость','рассердись'],surprise:['покажи удивление'],
  time:['сколько времени','который сейчас час','время','сколько сейчас времени'],
  date:['какой сегодня день','какая сегодня дата'],memory:['что ты обо мне знаешь','что ты запомнила'],
  notes:['мои заметки'],events:['мои напоминания']
};
function normalize(s){
  return s.toLowerCase().replaceAll('ё','е').replace(/[?!.,;«»"—]+/g,' ').replace(/\s+/g,' ').trim();
}
const actions=new Map();
for(const [key,text] of Object.entries(examples))for(const trigger of [text,...names[key]||[]])actions.set(normalize(trigger),key);

const numbers=['ноль','один','два','три','четыре','пять','шесть','семь','восемь','девять','десять',
  'одиннадцать','двенадцать','тринадцать','четырнадцать','пятнадцать','шестнадцать','семнадцать',
  'восемнадцать','девятнадцать','двадцать'];
const numerals=Object.fromEntries(numbers.map((w,i)=>[w,i]));
Object.assign(numerals,{одна:1,одну:1,две:2,пол:0.5,полторы:1.5,тридцать:30,сорок:40,пятьдесят:50,шестьдесят:60});
function reminder(text,now=Date.now()){
  const body=text.replace(/^(?:поставь\s+)?(?:напомни(?:\s+мне)?|таймер|напоминание)(?:\s+на)?\s+/iu,'').trim();
  if(body===text)return;
  const rel=body.match(/^(?:через\s+)?(?:(\d{1,5}|[а-яё]+(?:\s+[а-яё]+)?)\s+)?(секунд(?:а|ы|у)?|сек|минут(?:а|у|ы)?|мин|час(?:а|ов)?|день|дня|дней)(?:\s|[,:.—-]|$)/iu);
  if(rel){
    const value=normalize(rel[1]||'один');
    const n=Number(value)||value.split(' ').reduce((sum,w)=>sum+numerals[w],0);
    const unit=rel[2].toLowerCase();
    const factor=unit.startsWith('с')?1:unit.startsWith('м')?60:unit.startsWith('ч')?3600:86400;
    if(!Number.isFinite(n)||n<=0||n*factor>366*86400)return;
    return {due:now+1000*factor*n,text:body.slice(rel[0].length).replace(/^[,:—\s-]+/u,'')||'Таймер истёк'};
  }
  const clock=body.match(/^(?:(завтра|сегодня)\s+)?(?:в\s+)?(\d{1,2})[:.](\d\d)(?:\s|$)/iu);
  if(clock&&+clock[2]<24&&+clock[3]<60){
    const date=new Date(now);
    date.setHours(+clock[2],+clock[3],0,0);
    if(clock[1]?.toLowerCase()==='завтра'||date.getTime()<=now)date.setDate(date.getDate()+1);
    return {due:date.getTime(),text:body.slice(clock[0].length).trim()||'Напоминание'};
  }
}

function interpret(raw,state){
  let text=raw.trim();
  const address=state.settings.name;
  if(text.slice(0,address.length).toLowerCase()===address.toLowerCase()&&/^[ ,!]/.test(text.slice(address.length))){
    text=text.slice(address.length).replace(/^[\s,!]+/,'');
  }
  const phrase=normalize(text).replace(/^пожалуйста /,'').replace(/ пожалуйста$/,'');
  const custom=state.shortcuts.find(c=>normalize(c.phrase)===phrase);
  if(custom)return {kind:'actions',steps:custom.steps};
  if(actions.has(phrase))return {kind:'actions',steps:[actions.get(phrase)]};
  if(/^(?:поставь )?(?:таймер|напомни|напоминание)(?: |$)/u.test(phrase)) {
    const event=reminder(text);
    return event?{kind:'event',...event}:{kind:'reply',text:'Скажи, когда напомнить. Например, «напомни через 15 минут проверить чай» или «напомни завтра в 09:30 позвонить».'};
  }
  for(const [kind,re] of [
    ['fact',/^запомни(?:,?\s+что)?[,\s:]+/iu],
    ['note',/^(?:новая заметка|заметка|запиши(?: в заметки| заметку)?)[,\s:]+/iu],
    ['search',/^(?:найди в интернете|поищи в интернете|загугли)[,\s:]+/iu],
    ['file',/^(?:найди файл|найди документ)[,\s:]+/iu]
  ]){
    const value=text.replace(re,'').trim();
    if(value&&value!==text)return {kind,text:value};
  }
  if(['привет','приветик','здравствуй','доброе утро','добрый вечер','добрый день'].includes(phrase))
    return {kind:'reply',motion:'wave',text:'А вот и ты. Я уже начала скучать. Чем займёмся?'};
  if(['кто ты','что ты умеешь','помощь','как тебя зовут'].includes(phrase))return {kind:'reply',text:'Я '+state.settings.name+'. Могу поговорить, разобрать снимок экрана, создать или изменить файл, запомнить важное или поставить таймер. Скажи «станцуй» — и я подумаю, заслужил ли ты представление.'};
  return {kind:'chat'};
}

const dateText=ms=>new Date(ms).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});

function createChat(){
  return {id:randomUUID(),title:'Новый разговор',messages:[],mode:'chat',created:Date.now()};
}
function defaults(){
  const chat=createChat();
  return {
    active:chat.id,chats:[chat],games:[],notes:[],facts:[],events:[],shortcuts:[],
    settings:{name:'Крул',style:'ruby',pins:true,cape:false,court:false,cityLook:false,crown:false,quality:'high',avatar:true,passThrough:false,size:400,voice:true,volume:.76,
      speaker:'v1',pitch:0,rate:1,persona:'Уверенная и внимательная. Говори на ты, с лёгкой иронией, как королева Крул.',
      outfit:'',smoothness:1,shadows:true,light:'rose',exposure:1,musicLight:false,roses:true,matchWork:false,glass:.97,city:'',rates:false,theme:'ruby',automatic:false,initiative:false,animation:'lively',roam:true,windowSeat:true,adaptWindows:true,autoSeat:true,seatEase:true,rhythm:false,musicStyle:'auto',musicOnly:false,spectrum:true,model:'qwen3.5:4b',position:null}
  };
}

function spoken(s){
  return s.replace(/[\x60]{3}[\s\S]*?[\x60]{3}/g,'Код оставила в чате.').replace(/https?:\/\/\S+/g,'ссылка в чате')
    .replace(/[^\p{L}\d,\s:;.!?—-]/gu,'').replace(/\s+/g,' ').trim().slice(0,650);
}

module.exports={examples,interpret,normalize,reminder,createChat,defaults,dateText,spoken};
