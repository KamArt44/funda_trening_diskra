import {QUESTIONS,TOPICS,SKILLS_PER_TOPIC} from './bank.js';
export const KEY='diskretno-state-v1';
export const freshState=()=>({version:1,evidence:{},attempts:[],session:null,examDate:'',studyDays:[]});
const DAY_MS = 86400000;
const pad = n => String(n).padStart(2, '0');
const localDay = date => Number.isNaN(date.getTime()) ? '' :
 `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const dayNumber = day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
 ? Date.parse(day + 'T00:00:00Z') / DAY_MS : NaN;

export function studyStreak(state, now = new Date()) {
 const today = dayNumber(localDay(now));
 const days = new Set(state.studyDays.map(dayNumber).filter(Number.isFinite));
 const studiedToday = days.has(today);
 let day = studiedToday ? today : today - 1;
 let count = 0;
 while (days.has(day)) {
  count++;
  day--;
 }
 return {count, studiedToday};
}
export function restoreState(raw){
 try{const s=JSON.parse(raw);if(s?.version!==1 || !s.evidence || typeof s.evidence!=='object' || !Array.isArray(s.attempts))return freshState();
 const out=freshState();out.examDate=/^\d{4}-\d{2}-\d{2}$/.test(s.examDate)?s.examDate:'';
 for(const [key,v] of Object.entries(s.evidence))if(QUESTIONS.some(q=>q.concept===key&&q.id===v?.questionId)&&typeof v.correct==='boolean')out.evidence[key]=v;
 out.attempts=s.attempts.filter(a=>Array.isArray(a.responses)&&a.responses.every(r=>QUESTIONS.some(q=>q.id===r.id)&&Number.isInteger(r.selected))&&['diagnostic','practice'].includes(a.kind));
 if(s.session && Array.isArray(s.session.ids) && s.session.ids.length && s.session.ids.every(id=>QUESTIONS.some(q=>q.id===id)) && Number.isInteger(s.session.index)&&s.session.index>=0&&s.session.index<s.session.ids.length && Array.isArray(s.session.responses) && s.session.responses.length<=s.session.ids.length && s.session.order && ['diagnostic','practice'].includes(s.session.kind)){
  const valid=s.session.ids.every(id=>{const q=QUESTIONS.find(q=>q.id===id);const o=s.session.order[id];return Array.isArray(o)&&o.length===q.options.length&&new Set(o).size===o.length&&o.every(i=>Number.isInteger(i)&&i>=0&&i<q.options.length);});
  if(valid)out.session=s.session;
 }
 const dates = Object.values(out.evidence).map(v => v.at);
 for (const attempt of out.attempts) dates.push(...attempt.responses.map(r => r.at));
 if (out.session) dates.push(...out.session.responses.map(r => r?.at));
 // Older saves have answer timestamps but no separate calendar history.
 const studyDays = Array.isArray(s.studyDays) ? s.studyDays :
  dates.filter(date => typeof date === 'string').map(date => localDay(new Date(date)));
 out.studyDays = [...new Set(studyDays.filter(day => Number.isFinite(dayNumber(day))))].sort();
 return out;
 }catch{return freshState();}
}
const shuffled=items=>{const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
export function beginSession(state,kind,topicId=null){
 if(!['diagnostic','practice'].includes(kind))throw new Error('Unknown session');
 const topics=topicId?TOPICS.filter(t=>t.id===topicId):TOPICS;
 if(!topics.length)throw new Error('Unknown topic');
 const chosen=[];
 for(const t of topics)for(let n=1;n<=SKILLS_PER_TOPIC;n++){
 const concept=t.id+'-'+n;const prev=state.evidence[concept];
 const variants=QUESTIONS.filter(q=>q.concept===concept);
 const previousIndex=variants.findIndex(q=>q.id===prev?.questionId);
 chosen.push(variants[(previousIndex+1)%variants.length].id);
 }
 state.session={kind,topicId,ids:chosen,index:0,responses:[],order:Object.fromEntries(chosen.map(id=>[id,shuffled(QUESTIONS.find(q=>q.id===id).options.map((_,i)=>i))])),startedAt:new Date().toISOString(),selected:null};
 return state.session;
}
export function recordAnswer(state,selected,now=new Date()){
 const s=state.session;if(!s)throw new Error('No session');const q=QUESTIONS.find(q=>q.id===s.ids[s.index]);
 if(s.responses.some(r=>r.id===q.id))return false;
 if(!Number.isInteger(selected)||selected<0||selected>=q.options.length)throw new Error('Choose an answer');
 const correct=selected===q.answer;const at=now.toISOString();
 s.responses.push({id:q.id,selected,correct,at});s.selected=selected;
 state.evidence[q.concept]={questionId:q.id,correct,at};
 const day=localDay(now);
 if(!state.studyDays.includes(day))state.studyDays.push(day);
 return correct;
}
export function advance(state){
 const s=state.session;if(!s)return null;
 if(!s.responses.some(r=>r.id===s.ids[s.index]))throw new Error('Answer first');
 if(s.index<s.ids.length-1){s.index++;s.selected=null;return null;}
 const result={id:globalThis.crypto?.randomUUID?.()??String(Date.now()),kind:s.kind,topicId:s.topicId,responses:[...s.responses],completedAt:new Date().toISOString()};
 state.attempts.push(result);state.session=null;return result;
}
export function topicStats(state,topicId){
 const items=Object.entries(state.evidence).filter(([k])=>k.startsWith(topicId+'-')).map(([,v])=>v);
 const correct=items.filter(v=>v.correct).length;
 return {answered:items.length,correct,total:SKILLS_PER_TOPIC,percent:Math.round(correct/SKILLS_PER_TOPIC*100),mistakes:items.filter(v=>!v.correct).length};
}
export function buildPlan(state){
 return TOPICS.map((t,index)=>({...t,...topicStats(state,t.id),index})).sort((a,b)=>a.percent-b.percent||a.answered-b.answered||a.index-b.index);
}
export function score(attempt){return attempt?{correct:attempt.responses.filter(r=>r.correct).length,total:attempt.responses.length}: {correct:0,total:0};}
