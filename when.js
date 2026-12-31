var o=document.getElementById('o'),out=[],wait=function(ms){return new Promise(function(r){setTimeout(r,ms)})},fr=function(w){return new Promise(function(r){w.requestAnimationFrame(r)})};
/* for a page: when each strip is knitted, and, where a reader goes straight down to the lava, how long any of what they see is still plain or part let in */
async function one(page,W,H,go){
  var f=document.createElement('iframe');f.width=W;f.height=H;document.body.appendChild(f);f.src=page+'.html?look=day';await new Promise(function(r){f.onload=r});var w=f.contentWindow,t0=w.performance.now(),dug=0,done=0,lava=0,blank=0,seen=0,last=t0,gone=false,d=w.document,worst=0,frames=[],pr=0;
  while(w.performance.now()-t0<9000){await fr(w);var t=w.performance.now(),S=w.__strips(),dt=t-last;last=t;
    if(!S.length)continue;if(!dug&&S[0].cv)dug=t-t0;
    if(!lava&&S.filter(function(s){return s.cave}).every(function(s){return s.cv}))lava=t-t0;
    if(!done&&S.every(function(s){return s.cv}))done=t-t0;
    if(go&&!gone&&t-t0>go){w.scrollTo({top:d.getElementById('baritone').offsetTop+H*.1,behavior:'instant'});gone=true;pr=t}
    if(gone){var bad=S.some(function(s){if(s.bottom<=0||s.top>=H)return false;var c=s.el.lastElementChild;return !s.cv||+w.getComputedStyle(c).opacity<.99});if(bad)blank+=dt;frames.push(dt)}
  }
  frames.sort(function(a,b){return a-b});
  out.push(page+' '+W+'x'+H+(go?' jump at '+go:'')+': first strip '+dug.toFixed(0)+' ms after load, lava all knitted '+(lava?lava.toFixed(0):'never')+', whole page '+(done?done.toFixed(0):'not in 9 s')+(go?'; plain or part let in for '+blank.toFixed(0)+' ms':'')+(frames.length?'; frames median '+frames[frames.length>>1].toFixed(1)+' worst '+frames[frames.length-1].toFixed(0):''));o.textContent=out.join('\n');f.remove()}
(async function(){var s=location.search.slice(1).split(';');for(var i=0;i<s.length;i++){var a=s[i].split(',');await one(a[0],+a[1],+a[2],+a[3]||0)}out.push('done');o.textContent=out.join('\n');document.title='when done'})();
