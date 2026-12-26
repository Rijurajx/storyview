// The official players, wrapped so the app's own buttons can speak to them.
// The page's address names this app, which YouTube requires of every player.
export const playerHome = "https://local.storyview.dev";
const shell = (body: string) =>
  `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"><style>html,body{margin:0;height:100%;background:transparent;overflow:hidden}#p,iframe{width:100%!important;height:100%!important;border:0;display:block}</style><div id="p"></div><script>
var tell=function(m){window.ReactNativeWebView.postMessage(JSON.stringify(m))};
var late=setTimeout(function(){tell({failed:1})},15000);
${body}</script>`;
const script = (src: string) =>
  `var s=document.createElement('script');s.src=${JSON.stringify(src)};s.onerror=function(){tell({failed:1})};document.head.appendChild(s);`;
export function officialPlayer(src: string) {
  const [, spotify] =
    /^https:\/\/open\.spotify\.com\/embed\/track\/([a-zA-Z0-9]{22})$/.exec(
      src,
    ) || [];
  if (spotify)
    return shell(`
window.onSpotifyIframeApiReady=function(api){
 api.createController(document.getElementById('p'),{uri:'spotify:track:${spotify}',width:'100%',height:'232'},function(c){
  var on=false;
  window.go=function(what,v){
   if(what==='play')on?c.resume():c.play();
   if(what==='pause')c.pause();
   if(what==='seek')c.seek(v);
  };
  c.addListener('ready',function(){clearTimeout(late);tell({ready:1});c.play()});
  c.addListener('playback_update',function(e){
   var d=e.data;if(!d.isPaused)on=true;
   if(on&&d.isPaused&&d.duration&&d.position>=d.duration-400){on=false;return tell({ended:1})}
   tell({playing:!d.isPaused,time:d.position/1000,length:d.duration/1000});
  });
 });
};
${script("https://open.spotify.com/embed/iframe-api/v1")}`);
  const [, video] =
    /^https:\/\/www\.youtube-nocookie\.com\/embed\/([\w-]{11})$/.exec(src) ||
    [];
  if (video)
    return shell(`
window.onYouTubeIframeAPIReady=function(){
 var y=new YT.Player('p',{host:'https://www.youtube-nocookie.com',videoId:'${video}',playerVars:{playsinline:1,rel:0,autoplay:1,origin:'${playerHome}'},events:{
  onReady:function(){clearTimeout(late);tell({ready:1});y.playVideo();setInterval(say,500)},
  onStateChange:function(e){if(e.data===0)tell({ended:1});else say()},
  onError:function(){tell({failed:1})}
 }});
 function say(){tell({playing:y.getPlayerState()===1,time:y.getCurrentTime()||0,length:y.getDuration()||0})}
 window.go=function(what,v){
  if(what==='play')y.playVideo();
  if(what==='pause')y.pauseVideo();
  if(what==='seek')y.seekTo(v,true);
  if(what==='volume'){y.setVolume(v);v?y.unMute():y.mute()}
 };
};
${script("https://www.youtube.com/iframe_api")}`);
  return null;
}
