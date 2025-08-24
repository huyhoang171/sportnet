import React from 'react';
import { Animated, Dimensions, PanResponder, Image } from 'react-native';
import { mockVideos, VideoItem } from './data';
import type { WebView as WebViewType } from 'react-native-webview';

const { width, height } = Dimensions.get('window');

export function useVideoLogic() {
  const [currentVideoIndex, setCurrentVideoIndex] = React.useState<number>(0);
  const [isLiked, setIsLiked] = React.useState(false);
  const [isFollowing, setIsFollowing] = React.useState(false);
  const [isPlaying, setIsPlaying] = React.useState(false);

  const translateY = React.useRef(new Animated.Value(0)).current;
  const webViewRef = React.useRef<WebViewType | null>(null);

  const currentIndexRef = React.useRef(currentVideoIndex);
  React.useEffect(() => { currentIndexRef.current = currentVideoIndex; }, [currentVideoIndex]);

  const isTogglingRef = React.useRef(false);
  const webViewReadyRef = React.useRef(false);

  const panResponder = React.useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dy) > 10,
      onPanResponderMove: (_, gestureState) => { translateY.setValue(gestureState.dy); },
      onPanResponderRelease: (_, gestureState) => {
        const { dy, vy } = gestureState;
        const cur = currentIndexRef.current;
        const isSwipeDown = dy > 30 || (dy > 20 && vy > 0.3);
        const isSwipeUp = dy < -30 || (dy < -20 && vy < -0.3);

        if (isSwipeDown && cur > 0) {
          setCurrentVideoIndex(prev => Math.max(prev - 1, 0));
          setIsPlaying(false);
        } else if (isSwipeUp && cur < mockVideos.length - 1) {
          setCurrentVideoIndex(prev => Math.min(prev + 1, mockVideos.length - 1));
          setIsPlaying(false);
        }

        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateY, { toValue: 0, useNativeDriver: true }).start();
      },
    })
  ).current;

  const toggleLike = () => setIsLiked(prev => !prev);
  const toggleFollow = () => setIsFollowing(prev => !prev);

  const handleUploadPress = () => {
    console.log('Upload tapped: open upload screen / picker here');
  };

  const togglePlayPause = () => {
    setIsPlaying(prev => !prev);
    if (!webViewRef.current) {
      console.log('WebView not ready');
      return;
    }
    if (isTogglingRef.current) {
      console.log('Toggle blocked: waiting for webview response');
      return;
    }
    isTogglingRef.current = true;

    const toggleScript = `
      (function(){
        var v = document.getElementById('videoPlayer') || document.querySelector('video');
        if(!v){ window.ReactNativeWebView.postMessage('no-video'); return; }
        try {
          if (v.paused) {
            try { v.muted = false; v.volume = 1.0; } catch(e) {}
            v.play();
            window.ReactNativeWebView.postMessage('playing');
          } else {
            v.pause();
            window.ReactNativeWebView.postMessage('paused');
          }
        } catch(e) {
          window.ReactNativeWebView.postMessage('error:' + (e && e.message));
        }
      })();
      true;
    `;
    // @ts-ignore
    webViewRef.current.injectJavaScript && webViewRef.current.injectJavaScript(toggleScript);

    setTimeout(() => {
      if (isTogglingRef.current) {
        isTogglingRef.current = false;
        console.log('isTogglingRef reset by timeout');
      }
    }, 1000);
  };

  const [videoFrameUri, setVideoFrameUri] = React.useState<string | null>(null);

  const onWebViewMessage = (event: any) => {
    const data = String(event.nativeEvent.data || '');
    if (data === 'playing') {
      setIsPlaying(true);
      isTogglingRef.current = false;
      webViewReadyRef.current = true;
    } else if (data === 'paused') {
      setIsPlaying(false);
      isTogglingRef.current = false;
      webViewReadyRef.current = true;
    } else if (data === 'ready') {
      webViewReadyRef.current = true;
    } else if (data === 'no-video') {
      isTogglingRef.current = false;
    } else if (data.startsWith('frame:')) {
      const frameData = data.slice(6); // Remove 'frame:' prefix
      setVideoFrameUri(frameData);
    } else if (data.startsWith('error:')) {
      console.warn('WebView video error:', data);
      isTogglingRef.current = false;
    }
  };

  const currentVideo: VideoItem | undefined = mockVideos[currentVideoIndex];

  const resolveAssetUri = (src: any) => {
    if (!src) return '';
    if (typeof src === 'number') {
      const resolved = Image.resolveAssetSource(src);
      return resolved?.uri ?? '';
    }
    if (typeof src === 'string') return src;
    return '';
  };

  const getVideoHTML = (video: VideoItem) => {
    const uri = encodeURI(resolveAssetUri(video.videoUrl));
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body{margin:0;padding:0;background:black;font-family:Arial, sans-serif}
          .video-container{position:relative;width:100%;height:100vh;background:black}
          video{width:100%;height:100%;object-fit:cover;background:black}
          .custom-controls{position:absolute;bottom:0;left:0;right:0;background:linear-gradient(transparent, rgba(0,0,0,0.6));padding:12px 16px;opacity:1;transition:opacity .25s,transform .25s;pointer-events:auto;transform:translateY(0)}
          .progress-bar{width:100%;height:6px;background:rgba(255,255,255,0.18);border-radius:4px;cursor:pointer;overflow:hidden}
          .progress-fill{height:100%;background:#4CAF50;width:0%;transition:width .15s linear}
          .play-pause-btn{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:72px;height:72px;background:rgba(0,0,0,0.5);border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;opacity:0.85;transition:opacity .25s,transform .25s}
          .play-pause-btn svg{width:36px;height:36px;fill:white}
          .controls-hidden{opacity:0 !important;pointer-events:none !important;transform:translateY(8px)}
        </style>
      </head>
      <body>
        <div class="video-container">
          <video id="videoPlayer" src="${uri}" autoplay muted playsinline webkit-playsinline loop 
            onplay="window.ReactNativeWebView.postMessage('playing')" 
            onpause="window.ReactNativeWebView.postMessage('paused')" 
            ontimeupdate="updateProgress()" 
            onloadedmetadata="captureFrame()"
            >Your browser does not support the video tag.</video>
          <div class="play-pause-btn" onclick="togglePlayPause()" aria-label="PlayPause">
            <svg id="playIcon" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
          </div>
          <div class="custom-controls" aria-hidden="false">
            <div class="progress-bar" onclick="seekVideo(event)"><div class="progress-fill" id="progressFill"></div></div>
          </div>
        </div>
        <script>
          const video = document.getElementById('videoPlayer');
          const progressFill = document.getElementById('progressFill');
          const playIcon = document.getElementById('playIcon');
          const controls = document.querySelector('.custom-controls');
          const playBtn = document.querySelector('.play-pause-btn');
          function clamp(n,a,b){return Math.max(a,Math.min(b,n));}
          try{ if(video){ video.muted=false; video.volume=1.0; } } catch(e){}
          var hideControlsTimeout=null; var HIDE_DELAY=2000;
          function hideControls(){ try{ if(video && video.paused) return; controls && controls.classList.add('controls-hidden'); playBtn && playBtn.classList.add('controls-hidden'); }catch(e){}}
          function showControls(){ try{ controls && controls.classList.remove('controls-hidden'); playBtn && playBtn.classList.remove('controls-hidden'); if(hideControlsTimeout){clearTimeout(hideControlsTimeout);} if(video && !video.paused){ hideControlsTimeout = setTimeout(hideControls, HIDE_DELAY); } }catch(e){}}
          ['mousemove','mousedown','touchstart','touchmove','click'].forEach(evt=>{document.addEventListener(evt, showControls, { passive: true });});
          if(video){
            video.addEventListener('play', function(){ playIcon.innerHTML = '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>'; showControls(); });
            video.addEventListener('pause', function(){ playIcon.innerHTML = '<path d="M8 5v14l11-7z"/>'; showControls(); if(hideControlsTimeout){ clearTimeout(hideControlsTimeout); hideControlsTimeout=null; }});
            video.addEventListener('loadedmetadata', function(){ updateProgress(); showControls(); });
            video.addEventListener('seeking', function(){ showControls(); });
            video.addEventListener('ended', function(){ showControls(); if(hideControlsTimeout){ clearTimeout(hideControlsTimeout); hideControlsTimeout=null; }});
          }
          function updateProgress(){ try{ if(!video || !progressFill) return; var dur = video.duration || 0; var cur = video.currentTime || 0; var progress = dur>0 ? (cur/dur)*100 : 0; progress = clamp(progress,0,100); progressFill.style.width = progress + '%'; }catch(e){} }
          var fallbackInterval = setInterval(function(){ updateProgress(); }, 250);
          function seekVideo(event){ if(!video || !video.duration) return; const progressBar = event.currentTarget; const rect = progressBar.getBoundingClientRect(); const clickX = (event.touches && event.touches[0]) ? event.touches[0].clientX - rect.left : event.clientX - rect.left; const progressBarWidth = rect.width || 1; const seekTime = (clickX / progressBarWidth) * video.duration; video.currentTime = Math.max(0, Math.min(video.duration, seekTime)); updateProgress(); showControls(); }
          function togglePlayPause(){ if(!video) return; showControls(); if(video.paused){ try{ video.muted=false; video.volume=1.0; }catch(e){} video.play(); } else { video.pause(); } }
          function captureFrame() {
            try {
              if (!video) return;
              const canvas = document.createElement('canvas');
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
              const frameData = canvas.toDataURL('image/jpeg', 0.8);
              window.ReactNativeWebView.postMessage('frame:' + frameData);
            } catch(e) {
              console.error('Frame capture error:', e);
            }
          }

          window.ReactNativeWebView && window.ReactNativeWebView.postMessage('ready');
          setTimeout(function(){ try{ if(video && !video.paused){ hideControlsTimeout = setTimeout(hideControls, HIDE_DELAY); } }catch(e){} }, 800);
          window.addEventListener('unload', function(){ clearInterval(fallbackInterval); if(hideControlsTimeout) clearTimeout(hideControlsTimeout); });
        </script>
      </body>
      </html>
    `;
  };

  return {
    currentVideoIndex,
    currentVideo,
    isLiked,
    isFollowing,
    isPlaying,
    translateY,
    panResponder,
    webViewRef,
    toggleLike,
    toggleFollow,
    togglePlayPause,
    handleUploadPress,
    getVideoHTML,
    onWebViewMessage,
    setCurrentVideoIndex,
    videoFrameUri,
  };
}

// Default export to avoid Next.js "missing default export" warning in this folder
export default null;