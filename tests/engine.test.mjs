import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {QUESTIONS,TOPICS,SOURCES,SKILLS_PER_TOPIC} from '../dist/bank.js';
import {freshState,restoreState,beginSession,recordAnswer,advance,topicStats,buildPlan,score,studyStreak} from '../dist/engine.js';
test('Банк содержит 56 уникальных вопросов и по два или три варианта на навык',()=>{
 assert.equal(QUESTIONS.length,56);assert.equal(new Set(QUESTIONS.map(q=>q.id)).size,56);
 for(const t of TOPICS)for(let i=1;i<=SKILLS_PER_TOPIC;i++){
 const variants=QUESTIONS.filter(q=>q.concept===t.id+'-'+i);assert.ok(variants.length===2||variants.length===3);
 assert.deepEqual(variants.map(q=>q.variant).sort(),['a','b','c'].slice(0,variants.length));
 for(const q of variants){assert.ok(q.answer>=0&&q.answer<q.options.length);assert.equal(new Set(q.options).size,q.options.length);assert.ok(q.explanation&&q.hint);}
 }
});
test('Численные ответы сверены независимыми вычислениями',()=>{
 const gcd=(a,b)=>b?gcd(b,a%b):a,phi=n=>Array.from({length:n},(_,i)=>i+1).filter(i=>gcd(i,n)===1).length;
 const tau=n=>Array.from({length:n},(_,i)=>i+1).filter(i=>n%i===0).length;
 const modpow=(a,n,m)=>{let r=1;for(let i=0;i<n;i++)r=r*a%m;return r;};
 const factorial=n=>n<=1?1:n*factorial(n-1);
 const answers={n1c:gcd(66,42),n2c:Array.from({length:10},(_,i)=>i).find(i=>7*i%10===1),i4c:[1,2,3,4].reduce((sum,i)=>sum+i*factorial(i),0),f1c:phi(20),f3c:[2,3,5].reduce((v,p)=>30%p===0?-v:v,1),g3a:2**(3-1),g3b:factorial(3)*2**3,g4b:4*(3+2),n1a:gcd(48,18),n1b:gcd(84,30),n2a:5,n2b:5,n4a:modpow(3,13,7),n4b:modpow(2,10,7),i2b:55,i4b:1+2*2+3*6,f1a:phi(12),f1b:phi(18),f2a:tau(12),f2b:tau(18),f3a:0,f3b:-1,f4b:3*5};
 for(const [id,expected]of Object.entries(answers)){const q=QUESTIONS.find(q=>q.id===id);assert.equal(Number(q.options[q.answer].replace('−','-')),expected,id);}
 assert.equal(3*answers.n2a%7,1);assert.equal(5*answers.n2b%12,1);
});
test('Неверный ответ, перезагрузка и повторная проверка не дублируют результат',()=>{
 let s=freshState();beginSession(s,'practice','logic');const q=QUESTIONS.find(q=>q.id===s.session.ids[0]);
 assert.throws(()=>recordAnswer(s,-1));recordAnswer(s,(q.answer+1)%q.options.length);
 s=restoreState(JSON.stringify(s));assert.equal(s.session.responses.length,1);assert.equal(topicStats(s,'logic').mistakes,1);
 recordAnswer(s,q.answer);assert.equal(s.session.responses.length,1);assert.equal(topicStats(s,'logic').correct,0);
 advance(s);assert.equal(s.session.index,1);assert.equal(s.session.selected,null);
});
test('Диагностика завершается, результат сохраняется, следующая выдаёт новые варианты',()=>{
 const s=freshState();const ids=[...beginSession(s,'diagnostic').ids];assert.equal(ids.length,24);
 for(let i=0;i<24;i++){const q=QUESTIONS.find(q=>q.id===s.session.ids[s.session.index]);recordAnswer(s,q.answer);advance(s);}
 assert.equal(s.session,null);assert.deepEqual(score(s.attempts[0]),{correct:24,total:24});
 for(const t of TOPICS)assert.equal(topicStats(s,t.id).percent,100);
 const restored=restoreState(JSON.stringify(s));assert.equal(restored.attempts.length,1);
 const next=beginSession(restored,'diagnostic');assert.ok(next.ids.every(id=>!ids.includes(id)));
});
test('План реагирует на ошибки и на успешное повторение',()=>{
 const s=freshState();beginSession(s,'diagnostic');
 for(let i=0;i<24;i++){const q=QUESTIONS.find(q=>q.id===s.session.ids[s.session.index]);recordAnswer(s,q.topic==='functions'?(q.answer+1)%q.options.length:q.answer);advance(s);}
 assert.equal(buildPlan(s)[0].id,'functions');
 beginSession(s,'practice','functions');for(let i=0;i<4;i++){const q=QUESTIONS.find(q=>q.id===s.session.ids[s.session.index]);recordAnswer(s,q.answer);advance(s);}
 assert.equal(topicStats(s,'functions').percent,100);assert.equal(buildPlan(s)[0].id,'logic');
 assert.equal(s.attempts[0].responses.filter(r=>r.correct).length,20);
});
test('Неподтверждённый навык не становится 100 процентами темы',()=>{
 const s=freshState();beginSession(s,'practice','numbers');const q=QUESTIONS.find(q=>q.id===s.session.ids[0]);recordAnswer(s,q.answer);
 assert.equal(topicStats(s,'numbers').percent,25);assert.throws(()=>beginSession(s,'practice','unknown'));
});
test('Повреждённое хранилище безопасно восстанавливается',()=>{
 for(const raw of [null,'bad json','{}','{"version":2}'])assert.deepEqual(restoreState(raw),freshState());
 const s=freshState();s.session={ids:['bad'],index:0,responses:[],order:{},kind:'diagnostic'};
 assert.equal(restoreState(JSON.stringify(s)).session,null);
});
test('Варианты одного навыка меняются по кругу, включая третий', () => {
 const state = freshState();
 for (const id of ['l1a','l1b','l1c','l1a']) {
  const session = beginSession(state, 'practice', 'logic');
  assert.equal(session.ids[0], id);
  recordAnswer(state, 0);
 }
});
test('Серия учитывает календарные дни, сохраняется и обнуляется после пропуска', () => {
 const date = day => new Date(2026, 10, day, 23, 55);
 let state = freshState();
 beginSession(state, 'practice', 'logic');
 recordAnswer(state, 0, date(1));
 advance(state);
 recordAnswer(state, 0, date(1));
 assert.equal(state.studyDays.length, 1);
 advance(state);
 recordAnswer(state, 1, date(2));
 state = restoreState(JSON.stringify(state));
 assert.deepEqual(studyStreak(state, date(2)), {count:2, studiedToday:true});
 assert.deepEqual(studyStreak(state, date(3)), {count:2, studiedToday:false});
 assert.deepEqual(studyStreak(state, date(4)), {count:0, studiedToday:false});
});
test('Сохранение предыдущей версии сохраняет старую диагностику и восстанавливает дни', () => {
 const date = new Date(2026, 11, 1, 21, 17);
 const state = freshState();
 const session = beginSession(state, 'diagnostic');
 session.ids = session.ids.filter(id => !id.startsWith('g'));
 while (state.session) {
  const question = QUESTIONS.find(q => q.id===session.ids[session.index]);
  recordAnswer(state, question.answer, date);
  advance(state);
 }
 delete state.studyDays;
 const restored = restoreState(JSON.stringify(state));
 assert.deepEqual(score(restored.attempts[0]), {correct:20,total:20});
 assert.deepEqual(studyStreak(restored, date), {count:1, studiedToday:true});
 const legacySession=beginSession(state,'diagnostic');
 legacySession.ids=legacySession.ids.slice(0,20);
 state.session=legacySession;
 assert.equal(restoreState(JSON.stringify(state)).session.ids.length,20);
});
test('Все четыре работы и конспекты открываются из PDF в составе проекта', () => {
 assert.deepEqual(SOURCES.map(source => source.id), ['r1', 'r2', 'r3', 'r4']);
 for (const {id, url, guide} of SOURCES) {
  assert.equal(url, 'materials/'+id+'.pdf');
  assert.equal(guide, 'materials/'+id+'-notes.pdf');
  for (const path of [url, guide]) {
   const bytes = readFileSync(new URL('../dist/'+path, import.meta.url));
   assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
  }
 }
});
