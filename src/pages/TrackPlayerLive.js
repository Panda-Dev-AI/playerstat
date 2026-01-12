import React, { useState, useEffect, useRef } from 'react';
import Layout from '../components/Layout';
import mqtt from 'mqtt';
import '../styles/TrackPlayerLive.css';

// MQTT Configuration
const MQTT_CLIENT_ID = 'track-player-live-' + Math.random().toString(16).substring(2, 8);
const CONNECTION_TIMEOUT = 2000;

// Fixed Field Dimensions for Visualization (in SVG units)
const FIXED_LENGTH = 1050; // 105m * SCALE_FACTOR
const FIXED_WIDTH = 300;   // 30m * SCALE_FACTOR
const MARGIN = 50;
const SCALE_FACTOR = 10;

// Default Field Dimensions in Meters (configurable)
const DEFAULT_METER_LENGTH = 105;
const DEFAULT_METER_WIDTH = 30;

const Field = ({ setConnectedPlayers, meterLength, meterWidth, mqttClient }) => {
  const SVG_WIDTH = FIXED_LENGTH + (MARGIN * 2);
  const SVG_HEIGHT = FIXED_WIDTH + (MARGIN * 2);

  const PLAYER_RADIUS = Math.min(FIXED_LENGTH, FIXED_WIDTH) * 0.05;
  const OUTER_RADIUS = PLAYER_RADIUS + 3;
  const STROKE_WIDTH = Math.min(FIXED_LENGTH, FIXED_WIDTH) * 0.005;
  const CIRCLE_RADIUS = Math.min(FIXED_LENGTH, FIXED_WIDTH) * 0.01;

  const [players, setPlayers] = useState(() => {
    const initialPlayers = getInitialPlayers();
    console.log('Initial Players Setup:', initialPlayers);
    return initialPlayers;
  });
  const previousPositions = useRef(players);
  const animationFrame = useRef();
  const lastUpdateRef = useRef({});

  const PLAYER_COLORS = {
    connected: "#1E88E5",
    disconnected: "#9e9e9e"
  };

  function getInitialPlayers() {
    const playerCount = 11;
    const spacing = SVG_WIDTH / (playerCount + 1);
    return Array.from({ length: playerCount }, (_, i) => ({
      id: i + 1,
      number: String(i + 1),
      x: spacing * (i + 1),
      y: MARGIN / 2, // Position at the top, outside the field
      isConnected: false,
      lastUpdate: 0
    }));
  }

  const checkConnectionStatus = () => {
    const now = Date.now();
    const updatedPlayers = players.map(player => ({
      ...player,
      isConnected: (now - (lastUpdateRef.current[player.id] || 0)) < CONNECTION_TIMEOUT
    }));

    // Move disconnected players to the top
    const finalPlayers = updatedPlayers.map(player => {
      if (!player.isConnected) {
        const initialPlayer = getInitialPlayers().find(p => p.id === player.id);
        return { ...player, x: initialPlayer.x, y: initialPlayer.y };
      }
      return player;
    });

    setPlayers(finalPlayers);
    const connectedCount = finalPlayers.filter(p => p.isConnected).length;
    console.log('Connection Status Check:', {
      updatedPlayers: finalPlayers.map(p => ({
        id: p.id,
        number: p.number,
        isConnected: p.isConnected,
        x: p.x.toFixed(2),
        y: p.y.toFixed(2)
      })),
      connectedCount
    });
    setConnectedPlayers(connectedCount > 0 ? finalPlayers.filter(p => p.isConnected) : []);
  };

  const interpolatePositions = (startPos, endPos, progress) => {
    return startPos + (endPos - startPos) * progress;
  };

  const animatePlayerMovement = (targetPositions, startTime) => {
    const ANIMATION_DURATION = 100;

    const animate = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / ANIMATION_DURATION, 1);

      const interpolatedPlayers = players.map((player, index) => {
        const prevPos = previousPositions.current[index];
        const targetPos = targetPositions[index];

        return {
          ...player,
          x: interpolatePositions(prevPos.x, targetPos.x, progress),
          y: interpolatePositions(prevPos.y, targetPos.y, progress),
          isConnected: targetPos.isConnected
        };
      });

      setPlayers(interpolatedPlayers);

      if (progress < 1) {
        animationFrame.current = requestAnimationFrame((timestamp) => animate(timestamp));
      } else {
        previousPositions.current = targetPositions;
      }
    };

    animationFrame.current = requestAnimationFrame((timestamp) => animate(timestamp));
  };

  // Process MQTT message for player position
  const processPlayerPosition = (playerId, payload) => {
    try {
      // Expected format: "x_value/y_value"
      const [xValue, yValue] = payload.split('/');
      
      if (xValue && yValue) {
        const now = Date.now();
        const playerIndex = players.findIndex(p => p.id === parseInt(playerId));
        
        if (playerIndex !== -1) {
          const newPositions = [...players];
          
          // Scale the raw values to our field dimensions
          const scaledX = MARGIN + (parseFloat(xValue) * (FIXED_LENGTH / meterLength));
          const scaledY = MARGIN + (parseFloat(yValue) * (FIXED_WIDTH / meterWidth));
          
          newPositions[playerIndex].x = scaledX;
          newPositions[playerIndex].y = scaledY;
          newPositions[playerIndex].isConnected = true;
          
          lastUpdateRef.current[playerId] = now;
          
          console.log(`Player ${playerId} Updated:`, {
            meterValues: { x: xValue, y: yValue },
            pixelValues: { x: scaledX.toFixed(2), y: scaledY.toFixed(2) },
            isConnected: true
          });
          
          animatePlayerMovement(newPositions, performance.now());
        }
      }
    } catch (error) {
      console.error('Error processing player position:', error);
    }
  };

  // Effect for MQTT subscription
  useEffect(() => {
    if (!mqttClient) return;

    console.log('Setting up MQTT subscriptions for all players...');
    
    // Subscribe to all player position topics with the new format
    for (let i = 1; i <= 11; i++) {
      const playerTopic = `${i.toString().padStart(3, '0')}/trackLps`;
      mqttClient.subscribe(playerTopic, (err) => {
        if (!err) {
          console.log(`Successfully subscribed to player ${i} topic: ${playerTopic}`);
        } else {
          console.error(`Failed to subscribe to player ${i} topic ${playerTopic}:`, err);
        }
      });
    }

    // Handle message reception
    const messageHandler = (topic, message) => {
      const payload = message.toString();
      const topicParts = topic.split('/');
      
      // Check if the topic follows our expected format deviceID/trackLps
      if (topicParts.length === 2 && topicParts[1] === 'trackLps') {
        const deviceId = parseInt(topicParts[0]);
        
        console.log(`Received MQTT message:`, {
          topic,
          deviceId,
          payload,
          timestamp: new Date().toISOString()
        });
        
        if (!isNaN(deviceId)) {
          processPlayerPosition(deviceId, payload);
        }
      }
    };

    mqttClient.on('message', messageHandler);

    return () => {
      console.log('Cleaning up MQTT subscriptions...');
      mqttClient.removeListener('message', messageHandler);
    };
  }, [mqttClient, meterLength, meterWidth]);

  // Effect for connection status checking
  useEffect(() => {
    const statusInterval = setInterval(checkConnectionStatus, 500);
    
    return () => {
      clearInterval(statusInterval);
      if (animationFrame.current) {
        cancelAnimationFrame(animationFrame.current);
      }
    };
  }, []);

  return (
    <svg className="tp-w-full tp-h-full" viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`} preserveAspectRatio="xMidYMid meet">
      <rect width={SVG_WIDTH} height={SVG_HEIGHT} fill="#2E7D32" />
      <g stroke="white" strokeWidth={STROKE_WIDTH} fill="none" transform={`translate(${MARGIN},${MARGIN})`}>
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
        <g key={player.id} transform={`translate(${player.x},${player.y})`} className="tp-player-group">
          <circle
            r={PLAYER_RADIUS}
            fill={player.isConnected ? PLAYER_COLORS.connected : PLAYER_COLORS.disconnected}
            className="tp-player-dot"
          />
          <text
            y={PLAYER_RADIUS * 0.4}
            fill="white"
            fontSize={PLAYER_RADIUS * 0.9}
            textAnchor="middle"
            fontWeight="bold"
            className="tp-player-number"
          >
            {player.number}
          </text>
          {player.isConnected && (
            <circle
              r={OUTER_RADIUS}
              fill="none"
              stroke={PLAYER_COLORS.connected}
              strokeWidth={STROKE_WIDTH}
              opacity="0.5"
              className="tp-player-ring"
            >
              <animate
                attributeName="r"
                values={`${OUTER_RADIUS};${OUTER_RADIUS + 4};${OUTER_RADIUS}`}
                dur="2s"
                repeatCount="indefinite"
              />
              <animate
                attributeName="opacity"
                values="0.5;0.2;0.5"
                dur="2s"
                repeatCount="indefinite"
              />
            </circle>
          )}
        </g>
      ))}

      {/* Display field dimensions below the ground, outside the white line */}
      <text
        x={SVG_WIDTH / 2}
        y={MARGIN + FIXED_WIDTH + 30} // Position below the field's bottom white line
        textAnchor="middle"
        fill="white"
        fontSize="10"
        fontWeight="500"
      >
        {`${meterLength}m × ${meterWidth}m`}
      </text>
    </svg>
  );
};

const TrackPlayerLive = () => {
  const [connectedPlayers, setConnectedPlayers] = useState([]);
  const [showSettings, setShowSettings] = useState(false);
  const [mqttBroker, setMqttBroker] = useState('');
  const [mqttClient, setMqttClient] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [meterDimensions, setMeterDimensions] = useState({
    length: DEFAULT_METER_LENGTH,
    width: DEFAULT_METER_WIDTH
  });

  // Get the current host automatically
  useEffect(() => {
    // Get the hostname and port from current URL
    const currentHost = window.location.hostname;
    
    // Construct MQTT broker URL using the same hostname as the React app is served from
    // This assumes MQTT broker is on the same host as the web server
    const mqttUrl = `mqtt://${currentHost}:8083`;
    
    console.log('Detected MQTT broker address:', mqttUrl);
    setMqttBroker(mqttUrl);
    setIsLoading(false);
  }, []);

  // Initialize MQTT connection once we have the broker address
  useEffect(() => {
    if (!mqttBroker || isLoading) {
      return; // Don't connect until we have the broker address
    }
    
    console.log(`Initializing MQTT connection to ${mqttBroker}`);
    
    // Create MQTT client
    const client = mqtt.connect(mqttBroker, {
      clientId: MQTT_CLIENT_ID,
      clean: true,
      connectTimeout: 4000,
      reconnectPeriod: 1000
    });
    
    // MQTT connection handlers
    client.on('connect', () => {
      console.log('Connected to MQTT broker');
      setIsConnected(true);
    });
    
    // Handle connection errors
    client.on('error', (err) => {
      console.error('MQTT connection error:', err);
      setIsConnected(false);
    });
    
    // Handle reconnect
    client.on('reconnect', () => {
      console.log('Attempting to reconnect to MQTT broker');
      setIsConnected(false);
    });
    
    // Save client reference
    setMqttClient(client);
    
    // Cleanup on component unmount
    return () => {
      console.log('Cleaning up MQTT connection');
      if (client) {
        // Unsubscribe from all topics
        for (let i = 1; i <= 11; i++) {
          const playerTopic = `${i.toString().padStart(3, '0')}/trackLps`;
          client.unsubscribe(playerTopic);
        }
        client.end();
      }
    };
  }, [mqttBroker, isLoading]);

  const handleSaveSettings = () => {
    setMeterDimensions({
      length: meterDimensions.length,
      width: meterDimensions.width
    });
    setShowSettings(false);
  };

  return (
    <Layout 
      pageTitle="TRACK PLAYER LIVE" 
      pageSubtitle="Real-time player tracking and monitoring"
    >
      <div className="tp-track-player-live-content">
        <div className="tp-track-player-container">
          <div className="tp-track-header">
            <h1>
              <span className="tp-status-indicator">
                {isLoading ? (
                  <span className="tp-status-text tp-status-loading">
                    Loading...
                  </span>
                ) : isConnected ? (
                  <span className="tp-status-text tp-status-online">
                    Online ({connectedPlayers.length} Players)
                  </span>
                ) : (
                  <span className="tp-status-text tp-status-offline">
                    Offline
                  </span>
                )}
              </span>
            </h1>
            <div className="tp-button-container">
              <button 
                className="tp-back-button" 
                onClick={() => window.history.back()}
              >
                Back
              </button>
              <button 
                className="tp-settings-button"
                onClick={() => setShowSettings(true)}
              >
                Settings
              </button>
            </div>
          </div>

          <div className="tp-map-container">
            <div className="tp-field-visualization">
              {isLoading ? (
                <div className="tp-loading-indicator">Loading MQTT configuration...</div>
              ) : (
                <Field 
                  setConnectedPlayers={setConnectedPlayers}
                  meterLength={meterDimensions.length}
                  meterWidth={meterDimensions.width}
                  mqttClient={mqttClient}
                />
              )}
            </div>
          </div>

          {showSettings && (
            <div className="tp-settings-modal-overlay">
              <div className="tp-settings-modal">
                <h2>Field Settings</h2>
                <div className="tp-settings-form">
                  <label>
                    Field Length (m):
                    <input
                      type="number"
                      value={meterDimensions.length}
                      onChange={(e) => setMeterDimensions(prev => ({ ...prev, length: Number(e.target.value) }))}
                    />
                  </label>
                  <label>
                    Field Width (m):
                    <input
                      type="number"
                      value={meterDimensions.width}
                      onChange={(e) => setMeterDimensions(prev => ({ ...prev, width: Number(e.target.value) }))}
                    />
                  </label>
                </div>
                <div className="tp-settings-actions">
                  <button
                    className="tp-cancel-button"
                    onClick={() => setShowSettings(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className="tp-save-button"
                    onClick={handleSaveSettings}
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="tp-footer">
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default TrackPlayerLive;