const root=document.documentElement,button=document.querySelector('#theme');
function buttonLabel(){button.setAttribute('aria-label','Switch to '+(root.dataset.theme==='dark'?'light':'dark')+' theme')}
button.hidden=false;buttonLabel();
button.onclick=()=>{root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';buttonLabel();try{localStorage.setItem('theme',root.dataset.theme)}catch{}};
const chapters=[...document.querySelectorAll('#chapters a')];
let selected;
function locate(){
 const current=chapters.filter(a=>document.querySelector(a.hash).getBoundingClientRect().top<=Math.max(175,innerHeight*.26)).pop()||chapters[0];
 if(selected===current)return;
 for(let link of chapters)link.removeAttribute('aria-current');
 current.setAttribute('aria-current','location');selected=current;
}
window.addEventListener('scroll',locate,{passive:true});locate();
const dialog=document.querySelector('dialog');
if(dialog.showModal){
for(let link of document.querySelectorAll('article p a')){
 const term=document.querySelector('dl '+link.hash);
 if(!term)continue;
 link.classList.add('term');link.setAttribute('aria-haspopup','dialog');
 link.addEventListener('click',event=>{
  if(event.ctrlKey||event.shiftKey||event.metaKey||event.altKey)return;
  event.preventDefault();
  dialog.querySelector('h2').textContent=term.querySelector('a').firstChild.textContent.trim();
  dialog.querySelector('p').textContent=term.querySelector('dd').textContent;
  dialog.querySelector('a').href=link.hash;
  dialog.showModal();
 });
}
dialog.querySelector('a').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()};
}
