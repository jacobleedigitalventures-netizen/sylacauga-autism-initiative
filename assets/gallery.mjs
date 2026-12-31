
const $=id=>document.getElementById(id);
const make=(tag,cls)=>{const el=document.createElement(tag);if(cls)el.className=cls;return el};
const safePhoto=s=>typeof s==='string'&&/^\/(assets|media)\/[a-zA-Z0-9_./%-]+\.(jpg|jpeg|png|webp)$/i.test(s)&&!s.includes('..');
export function renderGallery(photos=[]){
 const root=$('cms-gallery');if(!root)return;
 const track=$('gallery-track'),controls=$('gallery-controls'),prev=$('gallery-prev'),next=$('gallery-next'),play=$('gallery-play'),dialog=$('gallery-dialog'),full=$('gallery-full');
 const published=photos.filter(p=>safePhoto(p.photo)&&p.status==='published');if(!published.length)return;
 root.hidden=false;track.replaceChildren();track.dataset.count=String(published.length);let origin=null;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let paused=reduced.matches,hover=false,focused=false,visible=false,timer=null;
 const canScroll=()=>published.length>1&&track.clientWidth>0&&track.scrollWidth>track.clientWidth+4;
 const step=direction=>{if(!canScroll())return;const width=track.clientWidth,max=track.scrollWidth-width,current=Math.round(track.scrollLeft/width),target=(current+direction+published.length)%published.length;const wrap=(current===published.length-1&&direction>0)||(current===0&&direction<0);track.scrollTo({left:Math.max(0,Math.min(max,target*width)),behavior:reduced.matches||wrap?'instant':'smooth'})};
 function schedule(){clearInterval(timer);timer=null;if(!paused&&!hover&&!focused&&visible&&!document.hidden&&!dialog.open&&canScroll())timer=setInterval(()=>step(1),5000)}
 const label=()=>{play.setAttribute('aria-label',paused?'Start automatic slideshow':'Pause automatic slideshow');play.title=paused?'Play':'Pause';play.querySelector('path').setAttribute('d',paused?'m8 5 11 7-11 7z':'M9 5v14m6-14v14')};
 function setPaused(value){paused=value;label();schedule()}
 for(const [i,p] of published.entries()){
  const fig=make('figure','gallery-card'),button=make('button','gallery-photo'),img=make('img');
  fig.setAttribute('role','group');fig.setAttribute('aria-roledescription','slide');fig.setAttribute('aria-label',(i+1)+' of '+published.length);
  button.type='button';button.setAttribute('aria-label','View photo: '+(p.alt||'Community photograph'));img.src=p.photo;img.alt=p.alt||'Community photograph';img.loading=i<2?'eager':'lazy';img.decoding='async';button.append(img);fig.append(button);track.append(fig);
  button.addEventListener('click',()=>{setPaused(true);if(typeof dialog.showModal!=='function'){location.href=p.photo;return}origin=button;full.src=p.photo;full.alt=img.alt;dialog.showModal();schedule()})
 }
 $('gallery-close').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{full.removeAttribute('src');origin?.focus({preventScroll:true});schedule()});dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 function layout(){controls.hidden=!canScroll();label();schedule()}
 prev.onclick=()=>{setPaused(true);step(-1)};next.onclick=()=>{setPaused(true);step(1)};play.onclick=()=>setPaused(!paused);
 track.addEventListener('keydown',e=>{if(e.target!==track||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();setPaused(true);step(e.key==='ArrowRight'?1:-1)});
 track.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')setPaused(true)});
 root.addEventListener('mouseenter',()=>{hover=matchMedia('(hover: hover)').matches;schedule()});root.addEventListener('mouseleave',()=>{hover=false;schedule()});
 root.addEventListener('focusin',e=>{focused=e.target!==play;schedule()});root.addEventListener('focusout',e=>{focused=!!(e.relatedTarget&&root.contains(e.relatedTarget)&&e.relatedTarget!==play);schedule()});
 document.addEventListener('visibilitychange',schedule);reduced.addEventListener('change',e=>{if(e.matches)setPaused(true);else schedule()});
 if('IntersectionObserver' in window)new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);schedule()},{threshold:.15}).observe(track);else visible=true;
 if('ResizeObserver' in window)new ResizeObserver(layout).observe(track);else window.addEventListener('resize',layout);layout();
}
