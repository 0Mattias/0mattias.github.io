/* the ground's script and its yarn come `late` ms after the page, as over a slow connection */
(function(){var me=document.currentScript,ms=+me.dataset.ms;setTimeout(function(){var s=document.createElement('script');s.src=me.dataset.src;s.async=false;document.head.appendChild(s)},ms)})();
