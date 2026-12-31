/* jump.html?page,W,H,look,section,go,kind;... : a reader goes down to a section `go` ms after the page's document is there, by a jump, or by the wheel; every
   frame from then on is kept small, as the ground is seen (its strips, their opacity, what is under them), and each is held against the next */
var o=document.getElementById('o'),out=[],fr=function(w){return new Promise(function(r){w.requestAnimationFrame(r)})};
async function one(page,W,H,look,sec,go,kind){
  var f=document.createElement('iframe');f.width=W;f.height=H;f.src=page+'.html?look='+look;var t00=performance.now();document.body.appendChild(f);
  var w,d;for(;;){await fr(window);w=f.contentWindow;d=f.contentDocument;if(d&&d.URL.indexOf('look=')>0&&d.getElementById('main')&&d.querySelector('.stratum.sky')&&w.getComputedStyle(d.getElementById('main')).position==='relative')break}
  var why=[],t0=performance.now(),q=4,c=document.createElement('canvas');c.width=W/q;c.height=H/q;var x=c.getContext('2d',{willReadFrequently:true}),frames=[],from=0,held=0,end=0,whole=0,asked=0;
  function dest(){var r=d.querySelector('.stratum.'+sec).getBoundingClientRect();return Math.min(r.top+w.pageYOffset+(sec==='sky'?H:Math.max(r.height-H,0)/2),d.documentElement.scrollHeight-H)}
  function snap(){
    x.globalAlpha=1;x.fillStyle='#4a2a1c';x.fillRect(0,0,c.width,c.height);var blank=0;
    Array.prototype.forEach.call(d.querySelectorAll('.ground div div'),function(s){var r=s.getBoundingClientRect();if(r.bottom<=0||r.top>=H)return;
      var bg=w.getComputedStyle(s).backgroundColor;if(bg&&bg!=='rgba(0, 0, 0, 0)'){x.globalAlpha=1;x.fillStyle=bg;x.fillRect(0,r.top/q,c.width,r.height/q)}
      var k=s.querySelectorAll('canvas'),no=Array.prototype.indexOf.call(s.parentNode.children,s);if(!k.length){blank=1;why.push('t'+(performance.now()-asked).toFixed(0)+' strip '+no+' none top '+r.top.toFixed(1)+' y '+w.pageYOffset)}
      Array.prototype.forEach.call(k,function(v){if(!v.width)return;var b=v.getBoundingClientRect(),a=+w.getComputedStyle(v).opacity;if(a<.99){blank=1;why.push('t'+(performance.now()-asked).toFixed(0)+' strip '+no+' op '+a.toFixed(2)+' y '+w.pageYOffset)}x.globalAlpha=a;x.drawImage(v,b.left/q,b.top/q,b.width/q,b.height/q)})});
    return {px:x.getImageData(0,0,c.width,c.height).data,blank:blank,y:w.pageYOffset,t:performance.now()}}
  while(performance.now()-t0<go)await fr(w);
  asked=performance.now();var to=dest();
  if(kind==='jump')w.scrollTo({top:to,behavior:'instant'});
  else if(kind==='flick'){var id=1,yy=H*.8,T=function(n,y){var o=y===null?[]:[new w.Touch({identifier:1,target:d.body,clientX:100,clientY:y})];var e=new w.TouchEvent(n,{touches:o,changedTouches:o,bubbles:true,cancelable:true});d.body.dispatchEvent(e);return e};for(var r=0;r<4;r++){yy=H*.8;T('touchstart',yy);for(n=0;n<6;n++){yy-=H*.09;var e=T('touchmove',yy);if(!e.defaultPrevented)w.scrollBy({top:H*.09,behavior:'instant'});else held=performance.now()-asked;frames.push(snap());await fr(w)}T('touchend',null);for(n=0;n<9;n++){frames.push(snap());await fr(w)}}}
  else for(var n=0,left=to-w.pageYOffset;left>0&&n<400;n++){var by=Math.min(left,+kind||220),e=new w.WheelEvent('wheel',{deltaY:by,bubbles:true,cancelable:true});d.body.dispatchEvent(e);left-=by;if(!e.defaultPrevented)w.scrollBy({top:by,behavior:'instant'});else held=performance.now()-asked;frames.push(snap());await fr(w)}
  var t1=performance.now();
  while(performance.now()-t1<(go?2600:4600)){frames.push(snap());await fr(w)}
  /* frames in which what is seen is not the ground, or changes by more than the ground itself moves */
  var bad=0,pop=0,worst=0,usual=[],P=0,shift=[],i,j;
  for(i=0;i<frames.length;i++){var a=frames[i];if(a.y<H*.5)continue;P++;if(a.blank)bad++;var b=frames[i+1];if(!b||b.y!==a.y)continue;var m=0;for(j=0;j<a.px.length;j+=4)if(Math.abs(a.px[j]-b.px[j])+Math.abs(a.px[j+1]-b.px[j+1])+Math.abs(a.px[j+2]-b.px[j+2])>60)m++;m=400*m/a.px.length;shift.push(m);if(m>3)pop++;if(m>worst)worst=m}
  shift.sort(function(a,b){return a-b});
  var going=0,hold=0,leap=0;for(i=1;i<frames.length;i++){var dy=frames[i].y-frames[i-1].y;leap=Math.max(leap,dy);if(dy)going=i}var last=frames[0]&&frames[0].t;for(i=1;i<=going;i++){if(frames[i].y!==frames[i-1].y)last=frames[i].t;else hold=Math.max(hold,frames[i].t-last)}
  var trail=frames.slice(0,going+2).map(function(f){return Math.round(f.t-asked)+':'+Math.round(f.y)}).join(' ');
  var gaps=[];for(i=1;i<frames.length;i++)gaps.push(frames[i].t-frames[i-1].t);gaps.sort(function(a,b){return a-b});
  out.push([page,W+'x'+H,look,sec,'at '+go,kind].join(' ')+': to '+to.toFixed(0)+' came to '+w.pageYOffset.toFixed(0)+' whole '+d.documentElement.classList.contains('whole')+' deep '+d.documentElement.classList.contains('deep')+', '+P+' frames down there, '+bad+' not the finished ground, '+pop+' sudden changes (largest '+worst.toFixed(1)+'% of the picture, usual '+(shift[shift.length>>1]||0).toFixed(2)+'%), held '+held.toFixed(0)+' ms, frame median '+gaps[gaps.length>>1].toFixed(0)+' worst '+gaps[gaps.length-1].toFixed(0));if(location.hash)out.push('   '+trail);if(bad)out.push('   '+why.filter(function(z){return +z.split(' y ')[1]>=H*.5}).slice(0,3).join(' | ')+' ... '+why.slice(-1));o.textContent=out.join('\n');f.remove()}
(async function(){var s=location.search.slice(1).split(';');for(var i=0;i<s.length;i++){var a=s[i].split(',');try{await one(a[0],+a[1],+a[2],a[3],a[4],+a[5],a[6])}catch(e){out.push(s[i]+' '+e)}}out.push('all done');o.textContent=out.join('\n');document.title='jump done'})();
