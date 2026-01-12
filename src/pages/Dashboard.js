import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import '../styles/Dashboard.css';
// Import Font Awesome
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faArrowLeft } from '@fortawesome/free-solid-svg-icons';
// Import for navigation
import { useNavigate } from 'react-router-dom';

// Import player images directly
import emmetImage from '../images/emmet.png';
import chrisImage from '../images/chris.png';
import jasonImage from '../images/jason.png';
import michaelImage from '../images/michael.png';

function Dashboard() {
  // Navigation hook
  const navigate = useNavigate();
  
  // State to track the current player being displayed
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  
  // State for image loading
  const [imagesLoaded, setImagesLoaded] = useState(false);
  
  // Array of player data
  const players = [
    {
      name: "EMMET MATHEWS",
      position: "WR",
      number: "#7",
      image: emmetImage
    },
    {
      name: "JASON RODRIGUEZ",
      position: "QB",
      number: "#9",
      image: jasonImage
    },
    {
      name: "MICHAEL JOHNSON",
      position: "QB",
      number: "#10",
      image: michaelImage
    },
    {
      name: "CHRIS BROWN",
      position: "WR",
      number: "#8",
      image: chrisImage
    }
  ];
  
  // Function to navigate to live tracking page
  const handleTrackPlayerClick = () => {
    navigate('/live-tracking');
  };
  
  // Set up the player rotation effect
  useEffect(() => {
    const playerInterval = setInterval(() => {
      setCurrentPlayerIndex((prevIndex) => (prevIndex + 1) % players.length);
    }, 5000); // Change player every 5 seconds
    
    // Clean up the interval on unmount
    return () => clearInterval(playerInterval);
  }, [players.length]);
  
  // Enhanced image preloading that tracks loading state
  useEffect(() => {
    console.log("Starting image preload...");
    setImagesLoaded(false);
    
    // Create array of promises for image loading
    const imagePromises = players.map((player, index) => {
      return new Promise((resolve, reject) => {
        console.log(`Preloading image ${index}:`, player.image);
        const img = new Image();
        img.onload = () => {
          console.log(`Image ${index} loaded successfully`);
          resolve();
        };
        img.onerror = (err) => {
          console.error(`Failed to load image ${index}:`, err);
          reject(err);
        };
        img.src = player.image;
      });
    });
    
    // Wait for all images to load
    Promise.all(imagePromises)
      .then(() => {
        console.log('All player images preloaded successfully');
        setImagesLoaded(true);
      })
      .catch(err => {
        console.error('Error during image preloading:', err);
        // Set loaded anyway so the UI isn't stuck
        setImagesLoaded(true);
      });
      
    // If dashboard unmounts during loading, still mark as loaded to avoid state updates on unmounted component
    return () => setImagesLoaded(true);
  }, []);
  
  // Get the current player to display
  const currentPlayer = players[currentPlayerIndex];

  // Function to render the player image with proper loading handling
  const renderPlayerImage = (player, index) => {
    if (!imagesLoaded) {
      return <div className="loading-placeholder">Loading player...</div>;
    }
    
    return (
      <img 
        key={`player-${index}`} 
        src={player.image} 
        alt={player.name} 
        onError={(e) => {
          console.error("Image failed to load:", player.image);
          e.target.src = "/fallback-image.png"; // Add a fallback image
        }}
      />
    );
  };

  return (
    <Layout
      pageTitle="DASHBOARD"
      pageSubtitle="Team Performance Overview"
    >
      <div className="dashboard-content">
        <div className="dashboard-main-row">
          {/* Stats Cards Section */}
          <div className="stats-section">
            <div className="stats-card performance">
              <div className="card-title">Team Performance</div>
              <div className="card-value">82%</div>
            </div>
            
            <div className="stats-card players">
              <div className="card-title">Active Players</div>
              <div className="card-value">45</div>
            </div>
            
            <div className="stats-card injuries">
              <div className="card-title">Injuries</div>
              <div className="card-value">3</div>
            </div>
            
            <div className="stats-card endurance">
              <div className="card-title">Endurance Score</div>
              <div className="card-value">76%</div>
            </div>
          </div>
          
          {/* Live Player Tracking Section */}
          <div className="tracking-section">
            <div className="section-header">
              <h2>Live Player Tracking</h2>
              <div className="live-badge">LIVE</div>
            </div>
            
            <div className="tracking-content">
              <div className="field-map">
                <div className="player-dot" style={{ top: '35%', left: '20%' }}>
                  <span>7</span>
                </div>
                <div className="player-dot" style={{ top: '50%', left: '60%' }}>
                  <span>9</span>
                </div>
                <div className="player-dot" style={{ top: '80%', left: '35%' }}>
                  <span>10</span>
                </div>
              </div>
              
              <div className="stats-container">
                <div className="stats-row">
                  <div className="track-stat total-distance">
                    <div className="stat-label">Total Distance</div>
                    <div className="stat-value">8.1 km</div>
                  </div>
                  
                  <div className="track-stat top-speed">
                    <div className="stat-label">Top Speed</div>
                    <div className="stat-value">14.4 mph</div>
                  </div>
                </div>
                
                <div className="stats-row">
                  <div className="track-stat sprint-distance">
                    <div className="stat-label">Sprint Distance</div>
                    <div className="stat-value">1.2 km</div>
                  </div>
                  
                  <div className="track-stat avg-speed">
                    <div className="stat-label">Avg Speed</div>
                    <div className="stat-value">12.1 mph</div>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="track-button" onClick={handleTrackPlayerClick}>
              Track Player Live Movement <FontAwesomeIcon icon={faArrowRight} />
            </div>
          </div>
        </div>

        {/* New bottom row containing Players and Substitutions */}
        <div className="dashboard-bottom-row">
          {/* Players On The Field Section */}
          <div className="players-on-field-section">
            <div className="section-header">
              <h2>Players On The Field</h2>
              <div className="dots-indicator">
                {players.map((_, index) => (
                  <span 
                    key={index} 
                    className={`dot ${index === currentPlayerIndex ? 'active' : ''}`}
                    onClick={() => setCurrentPlayerIndex(index)}
                  ></span>
                ))}
              </div>
            </div>
            
            <div className="players-content">
              <div className="player-profile">
                <div className="player-image">
                  {renderPlayerImage(currentPlayer, currentPlayerIndex)}
                </div>
                <div className="player-info">
                  <h3 className="player-name">{currentPlayer.name}</h3>
                  <div className="player-position">{currentPlayer.position}</div>
                  <div className="player-number">{currentPlayer.number}</div>
                  <div className="view-more-btn">View More <FontAwesomeIcon icon={faArrowRight} /></div>
                </div>
              </div>
            </div>
          </div>
          
          {/* Recommended Substitutions Section */}
          <div className="substitutions-section">
            <div className="section-header">
              <div className="sub-title">
                <h2>Recommended Substitutions</h2>
                <div className="sub-subtitle">Based on real-time performance and health metrics</div>
              </div>
              <div className="live-updates">Live Updates</div>
            </div>
            
            <div className="substitutions-rows">
              {/* First Substitution Row */}
              <div className="substitution-row">
                <div className="player-sub-card">
                  <div className="player-sub-image">
                    {imagesLoaded ? (
                      <img src={jasonImage} alt="Jason Rodriguez" />
                    ) : (
                      <div className="loading-placeholder">Loading...</div>
                    )}
                  </div>
                  <div className="player-sub-info">
                    <div className="player-sub-name">Jason Rodriguez <span className="status-tag high">HIGH</span></div>
                    <div className="player-sub-position">QB - Shoulder fatigue</div>
                    <div className="player-sub-metrics">
                      <div className="metric">
                        <div className="metric-label">Health</div>
                        <div className="metric-bar">
                          <div className="metric-fill" style={{ width: '55%', backgroundColor: '#FB7112' }}></div>
                        </div>
                        <div className="metric-value">55%</div>
                      </div>
                      <div className="metric">
                        <div className="metric-label">Stamina</div>
                        <div className="metric-bar">
                          <div className="metric-fill" style={{ width: '48%', backgroundColor: '#E24345' }}></div>
                        </div>
                        <div className="metric-value">48%</div>
                      </div>
                      <div className="metric">
                        <div className="metric-label">Performance</div>
                        <div className="metric-bar">
                          <div className="metric-fill" style={{ width: '70%', backgroundColor: '#28AD5C' }}></div>
                        </div>
                        <div className="metric-value">70%</div>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="substitution-arrows">
                  <div className="arrow-right">
                    <FontAwesomeIcon icon={faArrowRight} />
                  </div>
                  <div className="arrow-left">
                    <FontAwesomeIcon icon={faArrowLeft} />
                  </div>
                </div>
                
                <div className="player-sub-card">
                  <div className="player-sub-image">
                    {imagesLoaded ? (
                      <img src={michaelImage} alt="Michael Johnson" />
                    ) : (
                      <div className="loading-placeholder">Loading...</div>
                    )}
                  </div>
                  <div className="player-sub-info">
                    <div className="player-sub-name">Michael Johnson <span className="status-tag ready">READY</span></div>
                    <div className="player-sub-position">QB - No Active Status</div>
                    <div className="player-sub-metrics">
                      <div className="metric">
                        <div className="metric-label">Health</div>
                        <div className="metric-bar">
                          <div className="metric-fill" style={{ width: '92%', backgroundColor: '#28AD5C' }}></div>
                        </div>
                        <div className="metric-value">92%</div>
                      </div>
                      <div className="metric">
                        <div className="metric-label">Stamina</div>
                        <div className="metric-bar">
                          <div className="metric-fill" style={{ width: '88%', backgroundColor: '#28AD5C' }}></div>
                        </div>
                        <div className="metric-value">88%</div>
                      </div>
                      <div className="metric">
                        <div className="metric-label">Performance</div>
                        <div className="metric-bar">
                          <div className="metric-fill" style={{ width: '78%', backgroundColor: '#28AD5C' }}></div>
                        </div>
                        <div className="metric-value">78%</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Second Substitution Row */}
              <div className="substitution-row">
                <div className="player-sub-card">
                  <div className="player-sub-image">
                    {imagesLoaded ? (
                      <img src={emmetImage} alt="Emmet Mathews" />
                    ) : (
                      <div className="loading-placeholder">Loading...</div>
                    )}
                  </div>
                  <div className="player-sub-info">
                    <div className="player-sub-name">Emmet Mathews <span className="status-tag high">HIGH</span></div>
                    <div className="player-sub-position">WR - Minor strain</div>
                    <div className="player-sub-metrics">
                      <div className="metric">
                        <div className="metric-label">Health</div>
                        <div className="metric-bar">
                          <div className="metric-fill" style={{ width: '45%', backgroundColor: '#E24345' }}></div>
                        </div>
                        <div className="metric-value">45%</div>
                      </div>
                      <div className="metric">
                        <div className="metric-label">Stamina</div>
                        <div className="metric-bar">
                          <div className="metric-fill" style={{ width: '60%', backgroundColor: '#FB7112' }}></div>
                        </div>
                        <div className="metric-value">60%</div>
                      </div>
                      <div className="metric">
                        <div className="metric-label">Performance</div>
                        <div className="metric-bar">
                          <div className="metric-fill" style={{ width: '80%', backgroundColor: '#28AD5C' }}></div>
                        </div>
                        <div className="metric-value">80%</div>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="substitution-arrows">
                  <div className="arrow-right">
                    <FontAwesomeIcon icon={faArrowRight} />
                  </div>
                  <div className="arrow-left">
                    <FontAwesomeIcon icon={faArrowLeft} />
                  </div>
                </div>
                
                <div className="player-sub-card">
                  <div className="player-sub-image">
                    {imagesLoaded ? (
                      <img src={chrisImage} alt="Chris Brown" />
                    ) : (
                      <div className="loading-placeholder">Loading...</div>
                    )}
                  </div>
                  <div className="player-sub-info">
                    <div className="player-sub-name">Chris Brown <span className="status-tag ready">READY</span></div>
                    <div className="player-sub-position">WR - No Active Status</div>
                    <div className="player-sub-metrics">
                      <div className="metric">
                        <div className="metric-label">Health</div>
                        <div className="metric-bar">
                          <div className="metric-fill" style={{ width: '95%', backgroundColor: '#28AD5C' }}></div>
                        </div>
                        <div className="metric-value">95%</div>
                      </div>
                      <div className="metric">
                        <div className="metric-label">Stamina</div>
                        <div className="metric-bar">
                          <div className="metric-fill" style={{ width: '90%', backgroundColor: '#28AD5C' }}></div>
                        </div>
                        <div className="metric-value">90%</div>
                      </div>
                      <div className="metric">
                        <div className="metric-label">Performance</div>
                        <div className="metric-bar">
                          <div className="metric-fill" style={{ width: '75%', backgroundColor: '#28AD5C' }}></div>
                        </div>
                        <div className="metric-value">75%</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}

export default Dashboard;