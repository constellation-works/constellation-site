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
