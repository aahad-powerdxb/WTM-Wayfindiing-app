import React, { useState } from "react";
import { Player } from "@lottiefiles/react-lottie-player";
import blink from "./assets/redBlink.json";
import backgroundImage from "./assets/bgImage.png";
import back from "./assets/back.png";
import "./App.css";
import { basicDatas } from "./components/basicDatas.js";

function App() {
  const [selectedData, setSelectedData] = useState(false);
  const [eventData, setEventData] = useState([]);

  function handleClick(data) {
    if (!data.inactive) {
      setEventData(data);
      setSelectedData(true);
    }
  }

  function handleBackClick() {
    setSelectedData(false);
    setEventData([]);
  }

  return (
    <div className="main-container">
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
              {/* Column 1: IDs 1–30 */}
              <div className="first">
                {basicDatas.map((data) =>
                  data.id >= 1 && data.id <= 30 ? (
                    <div
                      key={data.id}
                      onClick={() => handleClick(data)}
                      className="link"
                    >
                      <span>{data.id}.</span>{" "}
                      <span
                        dangerouslySetInnerHTML={{ __html: data.title }}
                      ></span>
                    </div>
                  ) : null
                )}
              </div>

              {/* Column 2: IDs 31–64 */}
              <div className="second">
                {basicDatas.map((data) =>
                  data.id >= 31 && data.id <= 64 ? (
                    <div
                      key={data.id}
                      onClick={() => handleClick(data)}
                      className="link"
                    >
                      <span>{data.id}.</span>{" "}
                      <span
                        dangerouslySetInnerHTML={{ __html: data.title }}
                      ></span>
                    </div>
                  ) : null
                )}
              </div>

              {/* Column 3: IDs 65–96 */}
              <div className="third">
                {basicDatas.map((data) => {
                  if (data.id >= 65 && data.id <= 96) {
                    return (
                      <React.Fragment key={data.id}>
                        {/* Add spacing before item 71 and 82 */}
                        {data.id === 71 && (
                          <div style={{ margin: "1.2rem 0" }} />
                        )}
                        {data.id === 83 && (
                          <div style={{ margin: "1.2rem 0" }} />
                        )}
                        <div
                          onClick={() => handleClick(data)}
                          className="link"
                        >
                          <span>{data.id}.</span>{" "}
                          <span
                            dangerouslySetInnerHTML={{ __html: data.title }}
                          ></span>
                        </div>
                      </React.Fragment>
                    );
                  }
                  return null;
                })}
              </div>
            </div>
          </div>
        )}

        {selectedData && (
          <div className="event-container">
            <div className="inner-first">
              {eventData.imgSrc && (
                <div className="logoContainer">
                  <img
                    alt=""
                    src={eventData.imgSrc}
                    className="img-first"
                  />
                </div>
              )}

              {eventData.video ? (
                <video autoPlay loop>
                  <source src={eventData.videoSrc} type="video/mp4" />
                </video>
              ) : (
                <div className="bgImage">
                  <img src={eventData.videoSrc} alt="" />
                </div>
              )}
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

        {selectedData && (
          <div className="blink-container"
              style={{
                left: `${eventData.left}`,
                top: `${eventData.top}`
              }}>
            <Player autoplay loop src={blink}></Player>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
