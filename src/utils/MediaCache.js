// MediaCache.js
// Singleton cache for detecting and preloading media files under /media/<folder>
// Note: do not encode paths here; use raw sanitized folder paths that match the public/media folder names

export class MediaCache {
  constructor() {
    this.cache = new Map();
    this.queue = [];
    this.processing = false;
  }

  get(folder) {
    return this.cache.get(folder);
  }

  set(folder, info) {
    this.cache.set(folder, info);
  }

  has(folder) {
    return this.cache.has(folder);
  }

  // Check existence using HEAD; fallback to Image preload for images
  async checkFile(url) {
    const debugLog = (msg, ...args) => {
      console.debug(`[MediaCache] ${url}: ${msg}`, ...args);
    };

    try {
      const res = await fetch(url, { method: 'HEAD' });
      if (!res.ok) {
        debugLog('HEAD failed:', res.status);
        return false;
      }
      const contentType = (res.headers && res.headers.get('content-type')) || '';
      debugLog('HEAD content-type:', contentType);
      
      // If server returns an HTML page (SPA fallback), treat as missing
      if (/text\/html/i.test(contentType)) {
        debugLog('HEAD returned HTML, trying Range GET');
        // Try a small-range GET for binary verification (useful when HEAD routes to index.html)
        try {
          const rangeRes = await fetch(url, { method: 'GET', headers: { Range: 'bytes=0-1023' } });
          if (!rangeRes.ok) {
            debugLog('Range GET failed:', rangeRes.status);
            return false;
          }
          const rangeCt = (rangeRes.headers && rangeRes.headers.get('content-type')) || '';
          debugLog('Range GET content-type:', rangeCt);
          if (/text\/html/i.test(rangeCt)) {
            debugLog('Range GET returned HTML, rejecting');
            return false;
          }
          return /^(image|video)\//i.test(rangeCt) || /application\/octet-stream/i.test(rangeCt);
        } catch (err) {
          debugLog('Range GET error:', err);
          return false;
        }
      }
      // Accept images, videos, or generic binary responses
      if (/^(image|video)\//i.test(contentType) || /application\/octet-stream/i.test(contentType)) return true;
      // Unknown content-type but ok; allow as a last resort
      return true;
    } catch (err) {
      // If HEAD blocked, use image load check for images
      if (/\.(png|jpg|jpeg|gif)$/i.test(url)) {
        return new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(true);
          img.onerror = () => resolve(false);
          img.src = url;
        });
      }
      // For non-image resources, try a small-range GET as a fallback to verify resource is binary/video
      try {
        const rangeRes = await fetch(url, { method: 'GET', headers: { Range: 'bytes=0-1023' } });
        if (!rangeRes.ok) return false;
        const rangeCt = (rangeRes.headers && rangeRes.headers.get('content-type')) || '';
        if (/text\/html/i.test(rangeCt)) return false;
        return /^(image|video)\//i.test(rangeCt) || /application\/octet-stream/i.test(rangeCt);
      } catch (err2) {
        return false;
      }
    }
  }

  // Preload and detect media info for a folder
  // Returns an object: { type: 'video'|'static'|null, formats: { webm, mp4, mov }, format: 'png'|'jpg'|null, thumbnail: boolean }
  async preloadMedia(folder) {
    const debugLog = (msg, ...args) => {
      console.debug(`[MediaCache] Folder ${folder}: ${msg}`, ...args);
    };

    if (!folder) {
      debugLog('No folder provided');
      return null;
    }
    if (this.has(folder)) {
      const cached = this.get(folder);
      debugLog('Cache hit:', cached);
      return cached;
    }

    debugLog('Cache miss, checking media types...');
    const info = {
      type: null,
      formats: { webm: false, mp4: false, mov: false },
      format: null,
      thumbnail: false,
      error: null,
    };

    try {
  // Check video formats (prefer webm, mp4, mov) using raw folder paths
  debugLog('Checking video formats...');
  const webm = await this.checkFile(`${folder}/video.webm`);
  const mp4 = await this.checkFile(`${folder}/video.mp4`);
  const mov = await this.checkFile(`${folder}/video.mov`);
      debugLog('Video format results:', { webm, mp4, mov });

      if (webm || mp4 || mov) {
        info.type = 'video';
        info.formats = { webm, mp4, mov };
        debugLog('Found video, checking thumbnail...');
        info.thumbnail = await this.checkFile(`${folder}/video.jpg`);
        debugLog('Video thumbnail exists:', info.thumbnail);
      } else {
        // No video: check static images
        debugLog('No video found, checking static images...');
        const png = await this.checkFile(`${folder}/static.png`);
        const jpg = await this.checkFile(`${folder}/static.jpg`);
        debugLog('Static image results:', { png, jpg });
        if (png || jpg) {
          info.type = 'static';
          info.format = png ? 'png' : 'jpg';
          debugLog('Found static image:', info.format);
        } else {
          debugLog('No media found');
        }
      }

      debugLog('Caching result:', info);
      this.set(folder, info);
      return info;
    } catch (err) {
      info.error = err && err.message ? err.message : String(err);
      this.set(folder, info);
      return info;
    }
  }

  // Queue a preload (simple FIFO)
  queuePreload(folder) {
    const debugLog = (msg, ...args) => {
      console.debug(`[MediaCache] Queue: ${msg}`, ...args);
    };

    if (!folder) {
      debugLog('No folder provided');
      return;
    }
    if (this.has(folder)) {
      debugLog('Folder already cached:', folder);
      return;
    }
    debugLog('Queueing folder:', folder);
    this.queue.push(folder);
    this._processQueue();
  }

  async _processQueue() {
    const debugLog = (msg, ...args) => {
      console.debug(`[MediaCache] Queue: ${msg}`, ...args);
    };

    if (this.processing) {
      debugLog('Queue already processing');
      return;
    }

    debugLog('Starting queue processing');
    this.processing = true;
    while (this.queue.length > 0) {
      const folder = this.queue.shift();
      debugLog('Processing folder:', folder);
      try {
        await this.preloadMedia(folder);
        debugLog('Folder processed successfully:', folder);
      } catch (err) {
        // ignore per-folder failures but log them
        debugLog('Processing error:', folder, err);
        console.error('MediaCache preload error for', folder, err);
      }
    }
    debugLog('Queue processing complete');
    this.processing = false;
  }
}

export const mediaCache = new MediaCache();
