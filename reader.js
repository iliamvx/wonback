/* Runs the text reader (Tesseract) in the background. Once the reader is loaded and before it is given a photo, every way to reach the network is switched off in here. */
self.addEventListener('message',function(e){if(e.data&&e.data.action==='recognize')['fetch','XMLHttpRequest','WebSocket','EventSource','WebTransport','importScripts','Worker'].forEach(function(k){try{Object.defineProperty(self,k,{value:function(){throw Error('The reader is offline')},configurable:false,writable:false})}catch(x){}})});
importScripts('worker.min.js');
