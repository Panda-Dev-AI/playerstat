import React, { useState, useEffect } from 'react';
import Layout from './Layout'; // Import the Layout component
// import './LiveTracking.css';
import '../styles/LiveTracking.css';

const DEFAULT_METER_LENGTH = 105;
const DEFAULT_METER_WIDTH = 68;

function LiveTracking() {
  const [selectedView, setSelectedView] = useState('field');
  const [showSettings, setShowSettings] = useState(false);
  const [meterDimensions, setMeterDimensions] = useState({
    length: DEFAULT_METER_LENGTH,
    width: DEFAULT_METER_WIDTH
  });
  const [isWideScreen, setIsWideScreen] = useState(window.innerWidth >= 1800);

  useEffect(() => {
    const handleResize = () => {
      setIsWideScreen(window.innerWidth >= 1800);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // SVG constants
  const FIXED_LENGTH = isWideScreen ? 1050 : 1300; // wider field for <1800px
  const FIXED_WIDTH = 300;   // 30m * 10
  const MARGIN = 50;
  const SVG_WIDTH = FIXED_LENGTH + (MARGIN * 2);
  const SVG_HEIGHT = FIXED_WIDTH + (MARGIN * 2);
  const CIRCLE_RADIUS = 5;
  const PLAYER_RADIUS = Math.min(FIXED_LENGTH, FIXED_WIDTH) * 0.05;

  // Static players (11)
  const playerCount = 11;
  const spacing = SVG_WIDTH / (playerCount + 1);
  const players = Array.from({ length: playerCount }, (_, i) => ({
    id: i + 1,
    number: String(i + 1),
    x: spacing * (i + 1),
    y: MARGIN / 2
  }));

  return (
    <Layout 
      pageTitle="LIVE PLAYER TRACKING" 
      pageSubtitle="Real-time player position and movement data"
    >
      <div className="ltj-live-tracking-content">
        <div className="ltj-tracking-placeholder">
        </div>
        <div className="ltj-tracking-buttons">
          <div className="ltj-tracking-btn-group">
            <button 
              className={`ltj-tracking-btn${selectedView === 'field' ? ' selected' : ''}`}
              onClick={() => setSelectedView('field')}
            >
              Field View
            </button>
            <button 
              className={`ltj-tracking-btn${selectedView === 'heatmap' ? ' selected' : ''}`}
              onClick={() => setSelectedView('heatmap')}
            >
              Heat Map
            </button>
          </div>
          {selectedView === 'field' && (
            <button
              className="ltj-settings-button"
              onClick={() => setShowSettings(true)}
            >
              Settings
            </button>
          )}
        </div>
        <div className="ltj-ground-container">
          {selectedView === 'field' ? (
            <svg className="ltj-ground-svg" viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`} preserveAspectRatio="xMidYMid meet">
              <rect width={SVG_WIDTH} height={SVG_HEIGHT} fill="#2E7D32" />
              <g stroke="white" strokeWidth="4" fill="none" transform={`translate(${MARGIN},${MARGIN})`}>
                <rect width={FIXED_LENGTH} height={FIXED_WIDTH} />
                <line x1={FIXED_LENGTH / 2} y1="0" x2={FIXED_LENGTH / 2} y2={FIXED_WIDTH} />
                <circle cx={FIXED_LENGTH / 2} cy={FIXED_WIDTH / 2} r={FIXED_WIDTH * 0.122} />
                <rect x="0" y={(FIXED_WIDTH - FIXED_WIDTH * 0.533) / 2} width={FIXED_LENGTH * 0.15} height={FIXED_WIDTH * 0.533} />
                <rect x={FIXED_LENGTH - FIXED_LENGTH * 0.15} y={(FIXED_WIDTH - FIXED_WIDTH * 0.533) / 2} width={FIXED_LENGTH * 0.15} height={FIXED_WIDTH * 0.533} />
                <rect x="0" y={(FIXED_WIDTH - FIXED_WIDTH * 0.247) / 2} width={FIXED_LENGTH * 0.05} height={FIXED_WIDTH * 0.247} />
                <rect x={FIXED_LENGTH - FIXED_LENGTH * 0.05} y={(FIXED_WIDTH - FIXED_WIDTH * 0.247) / 2} width={FIXED_LENGTH * 0.05} height={FIXED_WIDTH * 0.247} />
                <circle cx={FIXED_LENGTH / 2} cy={FIXED_WIDTH / 2} r={CIRCLE_RADIUS * 2} fill="white" />
                <circle cx={FIXED_LENGTH * 0.15} cy={FIXED_WIDTH / 2} r={CIRCLE_RADIUS} fill="white" />
                <circle cx={FIXED_LENGTH - FIXED_LENGTH * 0.15} cy={FIXED_WIDTH / 2} r={CIRCLE_RADIUS} fill="white" />
                <path d={`M0,${FIXED_WIDTH * 0.1} A${FIXED_WIDTH * 0.1},${FIXED_WIDTH * 0.1} 0 0,1 ${FIXED_WIDTH * 0.1},0`} />
                <path d={`M${FIXED_LENGTH},${FIXED_WIDTH * 0.1} A${FIXED_WIDTH * 0.1},${FIXED_WIDTH * 0.1} 0 0,0 ${FIXED_LENGTH - FIXED_WIDTH * 0.1},0`} />
                <path d={`M0,${FIXED_WIDTH - FIXED_WIDTH * 0.1} A${FIXED_WIDTH * 0.1},${FIXED_WIDTH * 0.1} 0 0,0 ${FIXED_WIDTH * 0.1},${FIXED_WIDTH}`} />
                <path d={`M${FIXED_LENGTH},${FIXED_WIDTH - FIXED_WIDTH * 0.1} A${FIXED_WIDTH * 0.1},${FIXED_WIDTH * 0.1} 0 0,1 ${FIXED_LENGTH - FIXED_WIDTH * 0.1},${FIXED_WIDTH}`} />
              </g>
              {players.map((player) => (
                <g key={player.id} transform={`translate(${player.x},${player.y})`}>
                  <circle
                    r={PLAYER_RADIUS}
                    fill="#DE6464"
                    opacity="0.95"
                  />
                  <text
                    y={PLAYER_RADIUS * 0.4}
                    fill="white"
                    fontSize={PLAYER_RADIUS * 0.9}
                    textAnchor="middle"
                    fontWeight="bold"
                  >
                    {player.number}
                  </text>
                </g>
              ))}
              <text x={SVG_WIDTH / 2} y={MARGIN + FIXED_WIDTH + 30} textAnchor="middle" fill="white" fontSize="18" fontWeight="500">{`${meterDimensions.length}m × ${meterDimensions.width}m`}</text>
            </svg>
          ) : (
            <svg className="ltj-ground-svg" viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`} preserveAspectRatio="xMidYMid meet">
              <defs>
                <radialGradient id="heatmapGradient" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FFD700" stopOpacity="0.9" />
                  <stop offset="60%" stopColor="#FF4500" stopOpacity="0.7" />
                  <stop offset="100%" stopColor="#2E7D32" stopOpacity="0.8" />
                </radialGradient>
              </defs>
              <rect width={SVG_WIDTH} height={SVG_HEIGHT} fill="#2E7D32" />
              <g stroke="white" strokeWidth="4" fill="none" transform={`translate(${MARGIN},${MARGIN})`}>
                <rect width={FIXED_LENGTH} height={FIXED_WIDTH} />
                <line x1={FIXED_LENGTH / 2} y1="0" x2={FIXED_LENGTH / 2} y2={FIXED_WIDTH} />
                <circle cx={FIXED_LENGTH / 2} cy={FIXED_WIDTH / 2} r={FIXED_WIDTH * 0.122} />
                <rect x="0" y={(FIXED_WIDTH - FIXED_WIDTH * 0.533) / 2} width={FIXED_LENGTH * 0.15} height={FIXED_WIDTH * 0.533} />
                <rect x={FIXED_LENGTH - FIXED_LENGTH * 0.15} y={(FIXED_WIDTH - FIXED_WIDTH * 0.533) / 2} width={FIXED_LENGTH * 0.15} height={FIXED_WIDTH * 0.533} />
                <rect x="0" y={(FIXED_WIDTH - FIXED_WIDTH * 0.247) / 2} width={FIXED_LENGTH * 0.05} height={FIXED_WIDTH * 0.247} />
                <rect x={FIXED_LENGTH - FIXED_LENGTH * 0.05} y={(FIXED_WIDTH - FIXED_WIDTH * 0.247) / 2} width={FIXED_LENGTH * 0.05} height={FIXED_WIDTH * 0.247} />
                <circle cx={FIXED_LENGTH / 2} cy={FIXED_WIDTH / 2} r={CIRCLE_RADIUS * 2} fill="white" />
                <circle cx={FIXED_LENGTH * 0.15} cy={FIXED_WIDTH / 2} r={CIRCLE_RADIUS} fill="white" />
                <circle cx={FIXED_LENGTH - FIXED_LENGTH * 0.15} cy={FIXED_WIDTH / 2} r={CIRCLE_RADIUS} fill="white" />
                <path d={`M0,${FIXED_WIDTH * 0.1} A${FIXED_WIDTH * 0.1},${FIXED_WIDTH * 0.1} 0 0,1 ${FIXED_WIDTH * 0.1},0`} />
                <path d={`M${FIXED_LENGTH},${FIXED_WIDTH * 0.1} A${FIXED_WIDTH * 0.1},${FIXED_WIDTH * 0.1} 0 0,0 ${FIXED_LENGTH - FIXED_WIDTH * 0.1},0`} />
                <path d={`M0,${FIXED_WIDTH - FIXED_WIDTH * 0.1} A${FIXED_WIDTH * 0.1},${FIXED_WIDTH * 0.1} 0 0,0 ${FIXED_WIDTH * 0.1},${FIXED_WIDTH}`} />
                <path d={`M${FIXED_LENGTH},${FIXED_WIDTH - FIXED_WIDTH * 0.1} A${FIXED_WIDTH * 0.1},${FIXED_WIDTH * 0.1} 0 0,1 ${FIXED_LENGTH - FIXED_WIDTH * 0.1},${FIXED_WIDTH}`} />
              </g>
              {/* Dummy heat spots */}
              <circle cx={SVG_WIDTH/2} cy={SVG_HEIGHT/2} r={90} fill="url(#heatmapGradient)" opacity="0.7" />
              <circle cx={SVG_WIDTH/2-200} cy={SVG_HEIGHT/2-60} r={60} fill="url(#heatmapGradient)" opacity="0.5" />
              <circle cx={SVG_WIDTH/2+180} cy={SVG_HEIGHT/2+40} r={70} fill="url(#heatmapGradient)" opacity="0.6" />
              <text x={SVG_WIDTH / 2} y={MARGIN + FIXED_WIDTH + 30} textAnchor="middle" fill="white" fontSize="18" fontWeight="500">{`${meterDimensions.length}m × ${meterDimensions.width}m`}</text>
            </svg>
          )}
        </div>
        {showSettings && (
          <div className="ltj-settings-modal-overlay">
            <div className="ltj-settings-modal">
              <h2>Field Settings</h2>
              <div className="ltj-settings-form">
                <label>
                  Field Length (m):
                  <input
                    type="number"
                    value={meterDimensions.length}
                    onChange={e => setMeterDimensions(prev => ({ ...prev, length: Number(e.target.value) }))}
                  />
                </label>
                <label>
                  Field Width (m):
                  <input
                    type="number"
                    value={meterDimensions.width}
                    onChange={e => setMeterDimensions(prev => ({ ...prev, width: Number(e.target.value) }))}
                  />
                </label>
              </div>
              <div className="ltj-settings-actions">
                <button
                  className="ltj-cancel-button"
                  onClick={() => setShowSettings(false)}
                >
                  Cancel
                </button>
                <button
                  className="ltj-save-button"
                  onClick={() => setShowSettings(false)}
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default LiveTracking;

