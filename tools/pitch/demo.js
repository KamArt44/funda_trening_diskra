// The same two sets of four errors as in the coursework demonstration.
const profiles={a:['induction-1','induction-2','induction-3','induction-4'],
                b:['logic-3','numbers-1','functions-2','generating-4']};
let demoHash='#plan';
const demoRoute={
  get hash(){return demoHash},
  set hash(value){demoHash='#'+value.replace(/^#/,'');render(true)}
};
function pickProfile(profile){
  if(!Object.hasOwn(profiles,profile))return;
  state=freshState();
  currentResult=null;
  if(attemptDialog.open)attemptDialog.close('cancel');
  const diag=beginSession(state,'diagnostic');
  for(const id of diag.ids){
    const task=QUESTIONS.find(t=>t.id===id);
    recordAnswer(state, profiles[profile].includes(task.concept) ? (task.answer+1)%task.options.length : task.answer);
    advance(state);
  }
  demoHash='#plan';
  render();
  scrollTo(0,0);
}
document.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#"]');
  if(!link)return;
  e.preventDefault();
  const hash=link.getAttribute('href');
  if(hash==='#main'){main.focus();return}
  demoRoute.hash=hash;
});
window.addEventListener('message',e=>{
  if(e.source!==parent)return;
  if(e.data?.action==='pick')pickProfile(e.data.profile);
});
document.addEventListener('keydown',e=>{
  if(attemptDialog.open||e.target.matches('input,textarea,select'))return;
  if(['ArrowLeft','ArrowRight','PageDown','PageUp','Escape'].includes(e.key)){
    e.preventDefault();parent.postMessage({action:'move',dir:['ArrowLeft','PageUp'].includes(e.key)?-1:1},'*');
  }
});
pickProfile('a');
parent.postMessage({action:'ready'},'*');
