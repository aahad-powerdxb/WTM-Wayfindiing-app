import React, { useState, useMemo } from "react";
// Player animation removed — blink feature no longer used
import backgroundImage from "./assets/bgImage.png";
import back from "./assets/back.png";
import "./App.css";
import { basicDatas } from "./components/basicDatas.js";
import Column from "./components/Column.jsx";
import { groupItemsAlphabetically } from "./utils/dataUtils.js";

function App() {
  const [selectedData, setSelectedData] = useState(false);
  const [eventData, setEventData] = useState([]);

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
  const [currentMap, setCurrentMap] = useState(defaultMap);

  function handleClick(data) {
    if (!data.inactive) {
      setEventData(data);
      setSelectedData(true);
      // Update map based on booth number
      setCurrentMap(`src/assets/maps/map - ${data.booth}.png`);
    }
  }

  function handleBackClick() {
    setSelectedData(false);
    setEventData([]);
    // Reset map to default when going back
    setCurrentMap(defaultMap);
  }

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

        {selectedData && (
          <div className="event-container">
            <div className="inner-first">
              <div className="logoContainer">
                <img
                  alt=""
                  src={`/media/${eventData.title.replace(/<br>/g, ' ').trim()}/logo.png`}
                  className="img-first"
                  onError={(e) => e.target.style.display = 'none'}
                />
              </div>

              <div className="bgImage">
                {/* Try to play video first, fallback to video thumbnail if video doesn't exist */}
                <video 
                  autoPlay 
                  loop
                  onError={(e) => {
                    e.target.style.display = 'none';
                    e.target.nextElementSibling.style.display = 'block';
                  }}
                >
                  <source src={`/media/${eventData.title.replace(/<br>/g, ' ').trim()}/video.mp4`} type="video/mp4" />
                </video>
                <img 
                  src={`/media/${eventData.title.replace(/<br>/g, ' ').trim()}/video.jpg`} 
                  alt=""
                  style={{display: 'none'}}
                  onError={(e) => e.target.style.display = 'none'}
                />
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
