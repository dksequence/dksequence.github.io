(function(){
var q=function(s,r){return (r||document).querySelector(s)},qa=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
var g=q('#genres');
if(g){g.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;qa('#genres button').forEach(function(x){x.classList.toggle('on',x===b)});
 var id=b.getAttribute('data-g'),n=0;qa('.genre').forEach(function(s){var on=id==='all'||s.getAttribute('data-g')===id;s.hidden=!on;if(on)n+=qa('.card',s).length});
 var f=q('#fcount');if(f)f.textContent=n+(document.documentElement.lang==='ko'?'개 앱':' apps');window.scrollTo(0,0)})}
qa('.yt').forEach(function(w){w.addEventListener('click',function(){var id=w.getAttribute('data-id');w.innerHTML='<iframe src="https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>'})});
var z=q('#zoom');if(z){document.addEventListener('click',function(e){if(e.target.matches('.shots img')){q('img',z).src=e.target.src;z.style.display='flex'}else if(z.style.display==='flex'){z.style.display='none'}});
 document.addEventListener('keydown',function(e){if(e.key==='Escape')z.style.display='none'})}
})();
(function(){var ko=document.documentElement.lang.indexOf('ko')===0;
Array.prototype.forEach.call(document.querySelectorAll('.shots'),function(s){
 var n=document.createElement('div');n.className='shnav';
 [[-1,'\u2190',ko?'이전':'Previous'],[1,'\u2192',ko?'다음':'Next']].forEach(function(a){var b=document.createElement('button');b.type='button';b.textContent=a[1];b.setAttribute('aria-label',a[2]);b.addEventListener('click',function(){s.scrollBy({left:a[0]*s.clientWidth*0.7,behavior:'smooth'})});n.appendChild(b)});
 s.parentNode.insertBefore(n,s.nextSibling);
 function fit(){n.hidden=s.scrollWidth<=s.clientWidth+2}
 fit();window.addEventListener('resize',fit);window.addEventListener('load',fit);
 Array.prototype.forEach.call(s.querySelectorAll('img'),function(i){i.addEventListener('load',fit)});
});})();
