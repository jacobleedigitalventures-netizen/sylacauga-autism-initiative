
const $=id=>document.getElementById(id);
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el};
const safePhoto=s=>typeof s==='string'&&/^\/(assets|media)\/[a-zA-Z0-9_./%-]+\.(jpg|jpeg|png|webp)$/i.test(s)&&!s.includes('..');
export function renderGallery(photos=[]){
 const root=$('cms-gallery');if(!root)return;
 const track=$('gallery-track'),controls=$('gallery-controls'),prev=$('gallery-prev'),next=$('gallery-next'),play=$('gallery-play'),dialog=$('gallery-dialog'),full=$('gallery-full'),caption=$('gallery-caption');
 const published=photos.filter(p=>safePhoto(p.photo)&&p.status==='published');if(!published.length)return;
 root.hidden=false;track.dataset.count=String(published.length);let origin=null;
 for(const p of published){const fig=make('figure','gallery-card'),button=make('button','gallery-photo'),img=make('img');button.type='button';button.setAttribute('aria-label','View photo: '+p.alt);img.src=p.photo;img.alt=p.alt;img.loading='lazy';img.decoding='async';button.append(img);fig.append(button);if(p.description)fig.append(make('figcaption','',p.description));track.append(fig);button.addEventListener('click',()=>{if(typeof dialog.showModal!=='function'){location.href=p.photo;return}origin=button;full.src=p.photo;full.alt=p.alt;caption.textContent=p.description||'';dialog.showModal()})}
 $('gallery-close').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{full.removeAttribute('src');origin?.focus({preventScroll:true})});dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),mobile=matchMedia('(max-width: 760px)');let paused=reduced.matches||mobile.matches,hover=false,focused=false,visible=false,timer=null;
 const canScroll=()=>track.scrollWidth>track.clientWidth+4;
 const step=direction=>{const card=track.firstElementChild;if(!card||!canScroll())return;const amount=card.getBoundingClientRect().width+12,max=track.scrollWidth-track.clientWidth,current=track.scrollLeft;let target=current+direction*amount;if(direction>0&&current>=max-6)target=0;if(direction<0&&current<=6)target=max;track.scrollTo({left:Math.max(0,Math.min(max,target)),behavior:reduced.matches?'instant':'smooth'})};
 function schedule(){clearInterval(timer);timer=null;if(!paused&&!hover&&!focused&&visible&&!document.hidden&&!dialog.open&&canScroll())timer=setInterval(()=>step(1),6500)}
 const label=()=>{play.setAttribute('aria-label',paused?'Start automatic scrolling':'Pause automatic scrolling');play.title=paused?'Play':'Pause';const svg=play.querySelector('path');svg.setAttribute('d',paused?'m8 5 11 7-11 7z':'M9 5v14m6-14v14')};
 function setPaused(value){paused=value;label();schedule()}
 function layout(){const scroll=canScroll();controls.hidden=!scroll;$('gallery-hint').hidden=published.length<2;label();schedule()}
 prev.onclick=()=>{setPaused(true);step(-1)};next.onclick=()=>{setPaused(true);step(1)};play.onclick=()=>setPaused(!paused);
 track.addEventListener('keydown',e=>{if(e.target!==track||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();setPaused(true);step(e.key==='ArrowRight'?1:-1)});
 track.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')setPaused(true)});
 root.addEventListener('mouseenter',()=>{hover=true;schedule()});root.addEventListener('mouseleave',()=>{hover=false;schedule()});root.addEventListener('focusin',e=>{focused=e.target!==play;schedule()});root.addEventListener('focusout',e=>{focused=!!(e.relatedTarget&&root.contains(e.relatedTarget)&&e.relatedTarget!==play);schedule()});
 dialog.addEventListener('close',schedule);document.addEventListener('visibilitychange',schedule);
 reduced.addEventListener('change',e=>{if(e.matches)setPaused(true);else schedule()});mobile.addEventListener('change',e=>{if(e.matches)setPaused(true);layout()});
 if('IntersectionObserver' in window)new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);schedule()},{threshold:.2}).observe(root);else visible=true;
 if('ResizeObserver' in window)new ResizeObserver(layout).observe(track);else window.addEventListener('resize',layout);layout();
}
