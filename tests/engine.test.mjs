import test from 'node:test';
import assert from 'node:assert/strict';
import {QUESTIONS,TOPICS} from '../dist/bank.js';
import {freshState,restoreState,beginSession,recordAnswer,advance,topicStats,buildPlan,score} from '../dist/engine.js';
test('Банк содержит по два варианта каждого из 20 навыков',()=>{
 assert.equal(QUESTIONS.length,40);assert.equal(new Set(QUESTIONS.map(q=>q.id)).size,40);
 for(const t of TOPICS)for(let i=1;i<=4;i++){
 const variants=QUESTIONS.filter(q=>q.concept===t.id+'-'+i);assert.equal(variants.length,2);
 assert.deepEqual(variants.map(q=>q.variant).sort(),['a','b']);
 for(const q of variants){assert.ok(q.answer>=0&&q.answer<q.options.length);assert.equal(new Set(q.options).size,q.options.length);assert.ok(q.explanation&&q.hint);}
 }
});
test('Численные ответы сверены независимыми вычислениями',()=>{
 const gcd=(a,b)=>b?gcd(b,a%b):a,phi=n=>Array.from({length:n},(_,i)=>i+1).filter(i=>gcd(i,n)===1).length;
 const tau=n=>Array.from({length:n},(_,i)=>i+1).filter(i=>n%i===0).length;
 const modpow=(a,n,m)=>{let r=1;for(let i=0;i<n;i++)r=r*a%m;return r;};
 const answers={n1a:gcd(48,18),n1b:gcd(84,30),n2a:5,n2b:5,n4a:modpow(3,13,7),n4b:modpow(2,10,7),i2b:55,i4b:1+2*2+3*6,f1a:phi(12),f1b:phi(18),f2a:tau(12),f2b:tau(18),f3a:0,f3b:-1,f4b:3*5};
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
 const s=freshState();const ids=[...beginSession(s,'diagnostic').ids];assert.equal(ids.length,20);
 for(let i=0;i<20;i++){const q=QUESTIONS.find(q=>q.id===s.session.ids[s.session.index]);recordAnswer(s,q.answer);advance(s);}
 assert.equal(s.session,null);assert.deepEqual(score(s.attempts[0]),{correct:20,total:20});
 for(const t of TOPICS)assert.equal(topicStats(s,t.id).percent,100);
 const restored=restoreState(JSON.stringify(s));assert.equal(restored.attempts.length,1);
 const next=beginSession(restored,'diagnostic');assert.ok(next.ids.every(id=>!ids.includes(id)));
});
test('План реагирует на ошибки и на успешное повторение',()=>{
 const s=freshState();beginSession(s,'diagnostic');
 for(let i=0;i<20;i++){const q=QUESTIONS.find(q=>q.id===s.session.ids[s.session.index]);recordAnswer(s,q.topic==='functions'?(q.answer+1)%q.options.length:q.answer);advance(s);}
 assert.equal(buildPlan(s)[0].id,'functions');
 beginSession(s,'practice','functions');for(let i=0;i<4;i++){const q=QUESTIONS.find(q=>q.id===s.session.ids[s.session.index]);recordAnswer(s,q.answer);advance(s);}
 assert.equal(topicStats(s,'functions').percent,100);assert.equal(buildPlan(s)[0].id,'logic');
 assert.equal(s.attempts[0].responses.filter(r=>r.correct).length,16);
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
