'use strict';
const $=id=>document.getElementById(id), key='gimbalabs-worksheet-v1';
const currencies=['USD','NGN','INR','EUR','GBP','BRL','KES','GHS','ZAR','PHP','IDR','CAD','AUD','JPY','MXN','UGX','TZS','PKR','BDT','XOF','XAF','AED','CHF','CNY','KRW','VND','THB','ARS','COP','PEN','ETB','RWF','EGP','MAD','TRY','SGD','NZD','UAH','PLN','SEK','NOK','DKK'];
const row=(name='')=>({name,amount:'',period:'monthly'});
const defaults=()=>({schemaVersion:1,project:'',currency:'USD',rate:'',date:'',revenue:'0',ops:[row('Hosting'),row('Domain'),row('Software subscriptions')],living:['Rent / housing','Home internet','Mobile phone / data','Food','Electricity / power','Water / utilities','Transportation','Healthcare','Family support'].map(row),mode:'direct',direct:'',pct:25,team:[]});
const validAmount=v=>typeof v==='string'&&(v===''||(Number.isFinite(Number(v))&&Number(v)>=0));
function validate(s){if(!s||s.schemaVersion!==1||!currencies.includes(s.currency)||!['direct','guided'].includes(s.mode)||!Number.isInteger(s.pct)||s.pct<0||s.pct>100||!['project','date'].every(k=>typeof s[k]==='string')||!['rate','revenue','direct'].every(k=>validAmount(s[k])))throw Error('Invalid worksheet settings');for(const k of ['ops','living','team'])if(!Array.isArray(s[k])||!s[k].every(r=>r&&typeof r.name==='string'&&validAmount(r.amount)&&['monthly','annual'].includes(r.period)))throw Error('Invalid expense rows');return s;}
let state=defaults();try{const saved=localStorage.getItem(key);if(saved)state=validate(JSON.parse(saved));}catch(e){console.warn(e);}
const n=v=>Number(v)||0, monthly=r=>n(r.amount)/(r.period==='annual'?12:1), sum=a=>a.reduce((t,r)=>t+monthly(r),0);
const fx=()=>state.currency==='USD'?1:Number(state.rate), validFx=()=>Number.isFinite(fx())&&fx()>0;
const money=(v,c=state.currency)=>new Intl.NumberFormat('en',{style:'currency',currency:c,maximumFractionDigits:2}).format(v);
const cents=v=>Math.round(v/fx()*100), plain=c=>(c/100).toFixed(2), dollars=c=>money(c/100,'USD');
let timer;function status(t){$('status').textContent=t;$('status').style.display='block';clearTimeout(timer);timer=setTimeout(()=>$('status').style.display='none',3500);}
function save(){try{localStorage.setItem(key,JSON.stringify(state));}catch(e){status('Browser storage unavailable. Download a backup.');}}
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function field(label,control,cls){const l=el('label',undefined,cls);l.append(el('span',label),control);return l;}
function renderRows(k){const root=$(k);root.replaceChildren();state[k].forEach((r,i)=>{const wrap=el('div',undefined,'entry'+(k==='team'?' team':''));const name=el('input');name.value=r.name;name.placeholder=k==='team'?'Name or role':'Expense';name.addEventListener('input',()=>{r.name=name.value;update();});const amount=el('input');amount.type='number';amount.min='0';amount.step='any';amount.value=r.amount;amount.addEventListener('input',()=>{r.amount=amount.value;update();});const remove=el('button','×','remove');remove.setAttribute('aria-label',`Remove row ${i+1}`);remove.onclick=()=>{state[k].splice(i,1);renderRows(k);update();};wrap.append(field(k==='team'?'Contributor':'Expense',name,'name'),field('Amount',amount,'amount'));if(k!=='team'){const period=el('select');for(const [v,t] of [['monthly','Monthly'],['annual','Yearly']]){const o=el('option',t);o.value=v;period.append(o);}period.value=r.period;period.onchange=()=>{r.period=period.value;update();};wrap.append(field('Frequency',period,'period'));}wrap.append(remove);root.append(wrap);});}
function calculate(){const op=sum(state.ops),life=sum(state.living),guided=life*state.pct/100,own=state.mode==='guided'?guided:n(state.direct),human=own+sum(state.team),target=op+human;const opC=state.ops.reduce((a,r)=>a+cents(monthly(r)),0),humanC=cents(human),targetC=opC+humanC;return {op,life,guided,own,human,target,opC,humanC,targetC};}
const headings=['Current monthly revenue','Monthly operating costs','Monthly human costs','Monthly sustainability goal'];let answers=[];
function update() {
  const c=calculate();
  const inputs=[state.revenue,state.direct,...['ops','living','team'].flatMap(k=>state[k].map(r=>r.amount))];
  const valid=validFx()&&inputs.every(validAmount)&&Number.isFinite(c.target)&&Number.isFinite(c.targetC);
  const isUsd = state.currency === 'USD';
  $('fx').hidden = isUsd;
  if (!isUsd) {
    const lookup = $('fxLookup');
    lookup.href = 'https://www.xe.com/currencyconverter/convert/?Amount=1&From=USD&To=' + state.currency;
    lookup.textContent = 'Look up USD to ' + state.currency + ' exchange rate.';
  }
  $('directWrap').hidden=state.mode==='guided';
  $('pctLabel').textContent=state.pct+'%';
  $('lifeTotal').textContent=money(c.life);
  $('guidedTotal').textContent=money(c.guided);
  $('opBadge').textContent=money(c.op);
  $('humanBadge').textContent=money(c.human);
  $('target').textContent=valid?dollars(c.targetC):'—';
  $('localTarget').textContent=money(c.target)+' / month';
  $('opBar').style.width=(c.target>0?c.op/c.target*100:0)+'%';
  $('humanBar').style.width=(c.target>0?c.human/c.target*100:0)+'%';
  $('error').textContent=valid?'':'Enter nonnegative amounts and a valid positive exchange rate.';
  const annualTargetC = c.targetC * 12;
  const totals = [
    ['Monthly operating costs', valid ? dollars(c.opC) : '—'],
    ['Monthly human costs', valid ? dollars(c.humanC) : '—'],
    ['Annual sustainability target', valid ? dollars(annualTargetC) : '—'],
    ['Current monthly revenue', valid ? dollars(cents(n(state.revenue))) : '—'],
    [
      'Additional monthly revenue needed',
      valid ? dollars(Math.max(0, c.targetC - cents(n(state.revenue)))) : '—',
      'How much more your project needs to earn each month to reach your sustainability goal.',
    ],
    ['Target covered', c.target > 0 ? Math.round(n(state.revenue) / c.target * 100) + '%' : '—'],
  ];
  $('totals').replaceChildren(...totals.map(([label, value, note]) => {
    const group = el('div');
    group.append(el('dt', label), el('dd', value));
    if (note) {
      group.className = 'total-with-note';
      group.append(el('dd', note, 'hint'));
    }
    return group;
  }));
  answers=valid?[plain(cents(n(state.revenue))),state.ops.filter(r=>r.name.trim()||n(r.amount)).map(r=>`${r.name.trim().replace(/[\r\n]+/g,' ')||'Expense'}: $${plain(cents(monthly(r)))}`).join('\n')||'None: $0.00',plain(c.humanC),plain(c.targetC)]:['—','—','—','—'];
  $('answers').replaceChildren(...headings.map((h,i)=>{const d=el('div',undefined,'answer'),top=el('header'),b=el('button','Copy');b.disabled=!valid;b.setAttribute('aria-label','Copy '+h);b.onclick=()=>copy(answers[i]);top.append(el('strong',h+(i<3?' *':'')),b);d.append(top,el('pre',answers[i]));return d;}));
  $('copyAll').disabled=!valid;
  save();
}
function hydrate(){for(const k of ['project','currency','rate','date','revenue','mode','direct','pct'])$(k).value=state[k];for(const k of ['ops','living','team'])renderRows(k);update();}
async function copy(t){try{await navigator.clipboard.writeText(t);status('Copied');}catch(e){const a=el('textarea');a.value=t;document.body.append(a);a.select();try{if(!document.execCommand('copy'))throw Error();status('Copied');}catch{status('Copy manually from the selected text.');return;}a.remove();}}
function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type})),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
const all=()=>headings.map((h,i)=>h+'\n'+answers[i]).join('\n\n');
for(const c of currencies){const o=el('option',c);o.value=c;$('currency').append(o);}
for(const k of ['project','rate','date','revenue','mode','direct','pct'])$(k).addEventListener('input',()=>{state[k]=k==='pct'?Number($(k).value):$(k).value;if(k==='mode'&&state.mode==='guided')$('livingPanel').open=true;update();});
$('currency').onchange=()=>{if(!confirm('Change working currency? Existing amounts will NOT be converted.')){$('currency').value=state.currency;return;}state.currency=$('currency').value;state.rate='';state.date='';hydrate();};
document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{const k=b.dataset.add;state[k].push(row());renderRows(k);update();});
$('useGuided').onclick=()=>{state.mode='guided';$('mode').value='guided';update();};$('copyAll').onclick=()=>copy(all());$('json').onclick=()=>download('sustainability-worksheet.json',JSON.stringify(state,null,2),'application/json');
$('md').onclick=()=>{const c=calculate();download('sustainability-worksheet.md',`# Sustainability Worksheet — ${state.project}\n\nPrivate financial record\n\nWorking currency: ${state.currency}\nExchange rate: ${state.currency==='USD'?1:state.rate}\nRate date: ${state.date}\nCurrent revenue: ${state.revenue}\n\n${['ops','living','team'].map(k=>'## '+({ops:'Operating expenses',living:'Living expenses',team:'Team compensation'}[k])+'\n'+state[k].map(r=>`- ${r.name}: ${r.amount||'blank'} (${r.period})`).join('\n')).join('\n\n')}\n\nCompensation mode: ${state.mode}\nDirect compensation input: ${state.direct}\nLiving expense share: ${state.pct}%\nMonthly living expenses: ${money(c.life)}\nSelected own compensation: ${money(c.own)}\nMonthly operating costs: ${money(c.op)}\nMonthly human costs: ${money(c.human)}\nMonthly target: ${money(c.target)}\n\n## Registration answers (USD)\n${all()}\n`,'text/markdown');};
$('import').onclick=()=>$('file').click();$('file').onchange=async()=>{try{const f=$('file').files[0];if(!f)return;const s=validate(JSON.parse(await f.text()));if(confirm('Replace current worksheet with this backup?')){state=s;hydrate();status('Worksheet restored');}}catch(e){status('Import failed: '+e.message);}finally{$('file').value='';}};
$('clear').onclick=()=>{if(confirm('Clear all worksheet data? Download a backup first if needed.')){state=defaults();hydrate();}};hydrate();
