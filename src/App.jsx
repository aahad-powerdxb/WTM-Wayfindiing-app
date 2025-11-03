import React, { useState, useMemo, useLayoutEffect, useCallback, useEffect } from "react";
// Player animation removed — blink feature no longer used
import backgroundImage from "./assets/bgImage.png";
import back from "./assets/back.png";
import "./App.css";
import { basicDatas } from "./components/basicDatas.js";
import Column from "./components/Column.jsx";
import { groupItemsAlphabetically } from "./utils/dataUtils.js";

function App() {
  const [selectedData, setSelectedData] = useState(false);
  const [eventData, setEventData] = useState(null); // Changed to null for safety
  // mediaType and mediaState are now used to manage which asset to display
  const [mediaState, setMediaState] = useState({
    folder: '',
    hasVideo: false,
    videoType: null, // 'mp4' or 'mov'
    hasStatic: false,
    staticType: null // 'png' or 'jpg'
  });

  // Group data alphabetically and memoize the result
  const groupedData = useMemo(() => {
    return groupItemsAlphabetically(basicDatas);
  }, []);

  // Define fixed ranges for the three columns
  const columnRanges = useMemo(() => {
    return [
      { start: 'A', end: 'G' },  // First column: A to G
      { start: 'H', end: 'Q' },  // Second column: H to Q
      { start: 'R', end: 'Z' }   // Third column: R to Z
    ];
  }, []);

  // Get the default map for initial render
  const defaultMap = "src/assets/maps/map.png";  // Default map in the maps directory
  const [currentMap, setCurrentState] = useState(defaultMap); // Corrected typo in function name

  // Helper: clean up titles to build folder names (remove <br> variants and other tags)
  const sanitizeTitle = useCallback((title = '') => {
    if (!title) return '';
    
    // 1. Replace <br> tags with spaces
    const noBr = title.replace(/<br\s*\/?\>/gi, ' ');
    
    // 2. Strip any remaining HTML tags
    const stripped = noBr.replace(/<[^>]+>/g, '');
    
    // 3. Trim and normalize whitespace
    const normalized = stripped.trim().replace(/\s+/g, ' ');
    
    // 4. Handle special characters in the title
    return normalized
      .split('')
      .map(char => {
        // Keep alphanumeric, spaces, and specific special characters as-is
        if (/[a-zA-Z0-9\s&(),]/.test(char)) return char;
        // Encode other special characters
        return encodeURIComponent(char);
      })
      .join('');
  }, []);

  // NOTE: we intentionally do not encode folder paths. The folder variable
  // represents the sanitized directory name inside `public/media` and should
  // be used as-is when building URLs so the dev server matches filesystem names.

  // Cleanup utility: pause and fully release any existing <video> elements so the browser
  // can free decoders and memory. Call this before mounting new videos or when leaving a view.
  function cleanupAllVideos() {
    try {
      document.querySelectorAll('video').forEach((v) => {
        try {
          v.pause();
        } catch (e) {}
        try {
          // Remove src so UA can drop internal buffers
          v.removeAttribute('src');
        } catch (e) {}
        try {
          // If used, clear any MediaStream
          if ('srcObject' in v) v.srcObject = null;
        } catch (e) {}
        try {
          // Instruct the element to reset
          v.load();
        } catch (e) {}
      });
    } catch (err) {
      // swallow errors - cleanup is best-effort
    }
  }

  // Memoize the raw (sanitized) folder path. Encoding is applied only when building URLs.
  const folder = useMemo(() => {
    if (!eventData?.title) return '';
    return `/media/${sanitizeTitle(eventData.title)}`;
  }, [eventData, sanitizeTitle]);

  // On app load, check if we need to reopen a previously selected entry after a reload
  useEffect(() => {
    try {
      const reopenId = sessionStorage.getItem('reopen-id');
      if (reopenId) {
        const idNum = parseInt(reopenId, 10);
        const found = basicDatas.find(d => Number(d.id) === idNum);
        if (found) {
          // Clear the flag immediately to avoid loops
          sessionStorage.removeItem('reopen-id');
          // Restore selection
          setEventData(found);
          setSelectedData(true);
          setMediaState({
            folder: `/media/${sanitizeTitle(found.title)}`,
            hasVideo: false,
            videoType: null,
            hasStatic: false,
            staticType: null
          });
        } else {
          sessionStorage.removeItem('reopen-id');
        }
      }
    } catch (e) {
      // ignore
    }
  }, []);

  function handleClick(data) {
    if (!data.inactive) {
      // Free any existing video resources before navigating to a new item
      cleanupAllVideos();
      setEventData(data);
      setSelectedData(true);
      // Update map based on booth number
      setCurrentState(`src/assets/maps/map - ${data.booth}.png`);
      // **Initialize media check by setting the folder**
        setMediaState({
          folder: `/media/${sanitizeTitle(data.title)}`,
          hasVideo: false,
          videoType: null,
          hasStatic: false,
          staticType: null
        });
    }
  }

  function handleBackClick() {
    // Free video resources immediately when going back
    cleanupAllVideos();
    setSelectedData(false);
    setEventData(null);
    setMediaState({
      folder: '',
      hasVideo: false,
      videoType: null,
      hasStatic: false,
      staticType: null
    });
    // Reset map to default when going back
    setCurrentState(defaultMap);
  }

  // If a media fails to load with HTML content (server returned index.html),
  // attempt a small retry and then force a full reload that re-opens the same entry.
  const handleMediaError = async (mediaUrl) => {
    try {
      // Try a light HEAD request to inspect content-type
      const res = await fetch(mediaUrl, { method: 'HEAD', cache: 'no-store' });
      const ct = res.headers.get('content-type') || '';
      if (/text\/html/i.test(ct)) {
        // Server returned HTML instead of video — prepare to reload and reopen
        const reopenId = eventData?.id;
        if (reopenId) {
          // Track retries to avoid reload loops
          const key = `reopen-retries-${reopenId}`;
          const retries = parseInt(sessionStorage.getItem(key) || '0', 10);
          if (retries >= 2) {
            console.warn('Media failed after retries, not reloading again:', mediaUrl);
            return;
          }
          sessionStorage.setItem(key, String(retries + 1));
          sessionStorage.setItem('reopen-id', String(reopenId));
          // Give the browser a moment to settle then reload
          setTimeout(() => location.reload(), 250);
        } else {
          // no event id — just reload once
          if (!sessionStorage.getItem('reopen-once')) {
            sessionStorage.setItem('reopen-once', '1');
            setTimeout(() => location.reload(), 250);
          }
        }
      } else {
        // Not HTML; let the normal video element handle playback errors
        console.debug('Media HEAD returned non-HTML content-type:', ct, mediaUrl);
      }
    } catch (err) {
      console.error('Error probing media URL head:', err, mediaUrl);
      // As a fallback, attempt a reload once
      if (!sessionStorage.getItem('reopen-once')) {
        sessionStorage.setItem('reopen-once', '1');
        setTimeout(() => location.reload(), 250);
      }
    }
  };

  // Effect to check for media existence (videos and static images)
  useLayoutEffect(() => {
    if (!selectedData || !folder) return;

    let videoFound = false;
    let staticFound = false;
    let finalVideoType = null;
    let finalStaticType = null;

    // Helper to update state only after all checks are done
    const updateMediaState = () => {
      setMediaState(prev => ({
        ...prev,
        hasVideo: videoFound,
        videoType: finalVideoType,
        hasStatic: staticFound,
        staticType: finalStaticType
      }));
    };

  // 1. Check for Video.mp4 (use raw folder path)
  const videoMp4 = document.createElement('video');
  videoMp4.src = `${folder}/video.mp4`;
    videoMp4.oncanplay = () => {
      videoFound = true;
      finalVideoType = 'mp4';
      updateMediaState();
    };
    videoMp4.onerror = () => {
      // 2. Check for Video.mov if mp4 fails
  const videoMov = document.createElement('video');
  videoMov.src = `${folder}/video.mov`;
      videoMov.oncanplay = () => {
        videoFound = true;
        finalVideoType = 'mov';
        updateMediaState();
      };
      videoMov.onerror = () => {
        // 3. If both videos fail, check for static.png
        const staticPng = new Image();
        staticPng.onload = () => {
          staticFound = true;
          finalStaticType = 'png';
          updateMediaState();
        };
        staticPng.onerror = () => {
          // 4. Check for static.jpg if png fails
          const staticJpg = new Image();
          staticJpg.onload = () => {
            staticFound = true;
            finalStaticType = 'jpg';
            updateMediaState();
          };
          staticJpg.onerror = () => {
            // Neither video nor static image found, keep hasVideo/hasStatic as false
            updateMediaState();
          };
          staticJpg.src = `${folder}/static.jpg`;
        };
        staticPng.src = `${folder}/static.png`;
      };
    };
  }, [selectedData, folder]);

  // Determine the source path for the media being displayed
  const mediaSource = useMemo(() => {
    if (mediaState.hasVideo && mediaState.videoType) {
      return `${mediaState.folder}/video.${mediaState.videoType}`;
    }
    if (mediaState.hasStatic && mediaState.staticType) {
      return `${mediaState.folder}/static.${mediaState.staticType}`;
    }
    return null;
  }, [mediaState]);

  // Determine the source path for the logo image
  const logoSource = useMemo(() => {
    if (!folder) return null;
    return `${folder}/logo.png`;
  }, [folder]);


  return (
    <div className="main-container">
      <div className="map-container">
        <img
          src={currentMap}
          alt="Map"
          onError={(e) => {
            console.warn(`Map not found for booth ${eventData?.booth}`);
            e.target.src = defaultMap;
          }}
        />
      </div>
      <div className="top">
        <img src={backgroundImage} alt="" />
      </div>

      <div className="top-container">
        <div className="text-container"></div>
      </div>

      <div className="bottom-container">
        {!selectedData && (
          <div>
            <div className="data-container three-columns">
              <Column
                groupedData={groupedData}
                startLetter={columnRanges[0].start}
                endLetter={columnRanges[0].end}
                className="first"
                onItemClick={handleClick}
              />
              <Column
                groupedData={groupedData}
                startLetter={columnRanges[1].start}
                endLetter={columnRanges[1].end}
                className="second"
                onItemClick={handleClick}
              />
              <Column
                groupedData={groupedData}
                startLetter={columnRanges[2].start}
                endLetter={columnRanges[2].end}
                className="third"
                onItemClick={handleClick}
              />
            </div>
          </div>
        )}

        {selectedData && eventData && (
          <div className="event-container">
            <div className="inner-first">
              <div className="logoContainer">
                <img
                  alt=""
                  src={logoSource}
                  className="img-first"
                  onError={(e) => {
                    // Fallback from logo.png to logo.jpg
                    try {
                      const cur = e.target.getAttribute('src') || '';
                      if (/\.png$/i.test(cur)) {
                        e.target.src = cur.replace(/\.png$/i, '.jpg');
                        return;
                      }
                    } catch (err) {
                      // ignore
                    }
                    e.target.style.display = 'none';
                  }}
                />
              </div>

              <div className="bgImage">
                {/* Conditional Rendering: Only render the video OR the static image based on mediaState */}
                {mediaState.hasVideo && mediaSource && (
                  <video
                    preload="metadata"
                    autoPlay
                    loop
                    muted
                    playsInline
                    poster={`${mediaState.folder}/video.jpg`}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    key={mediaSource} // Key change ensures video element is re-created when source changes
                    onError={() => handleMediaError(mediaSource)}
                  >
                    <source src={mediaSource} type={`video/${mediaState.videoType === 'mp4' ? 'mp4' : 'quicktime'}`} />
                    {/* Fallback to static if video is found but still fails to play (rare) */}
                    {mediaState.hasStatic && (
                      <img
                        src={`${mediaState.folder}/static.${mediaState.staticType}`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        alt="Static fallback"
                      />
                    )}
                  </video>
                )}
                
                {mediaState.hasStatic && !mediaState.hasVideo && mediaSource && (
                  <div className="static-image-container" style={{ width: '100%', height: '100%' }}>
                    <img
                      src={mediaSource}
                      alt="Static Media"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </div>
                )}
                
                {/* Removed: The "No Media Available" fallback message. The container will simply be empty if no mediaSource is found. */}
              </div>
            </div>

            <div className="inner-second">
              <h1
                dangerouslySetInnerHTML={{ __html: eventData.title }}
              ></h1>
              <p
                dangerouslySetInnerHTML={{ __html: eventData.content }}
              ></p>
            </div>

            <div className="inner-third">
              <button onClick={handleBackClick}>
                <img src={back} alt="Back" />
              </button>
            </div>
          </div>
        )}

        {/* blink container removed — positioning circle not used anymore */}
      </div>
    </div>
  );
}

export default App;