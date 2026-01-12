import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import mqtt from 'mqtt';
import 'react-circular-progressbar/dist/styles.css';
import '../styles/SensorDashboard.css';
import { useNavigate } from 'react-router-dom';
import api, { getDevices } from '../services/api';

// MQTT Configuration
// Jetson Nano MQTT broker IP (where predictions are published)
// For WebSocket MQTT (browser connections), use port 8083
// For standard MQTT, use port 1883 (but browsers need WebSocket)
const MQTT_BROKER_IP = process.env.REACT_APP_MQTT_BROKER || '192.168.5.135';
// Jetson Nano IP where predictions are published
// If using environment variable, set REACT_APP_MQTT_BROKER=192.168.5.135
const MQTT_PORT = 1883 ; // WebSocket port for browser connections (must match MQTT broker WebSocket config)
// If WebSocket is not available on 8083, you may need to use a WebSocket proxy or configure broker
const MQTT_BROKER = MQTT_BROKER_IP;
const MQTT_CLIENT_ID = 'ml-dashboard-' + Math.random().toString(16).substring(2, 8);

// Generate device IDs from PM001 to PM030
const DEVICE_IDS = Array.from({ length: 30 }, (_, i) =>
  `PM${(i + 1).toString().padStart(3, '0')}`
);

// Default to device PM001
const DEFAULT_DEVICE = 'PM001';

const circleContainerStyle = {
  width: '50%',
  minWidth: '50%',
  maxWidth: '50%'
};

const MLData = () => {
  // State for ML metrics
  const [mlMetrics, setMlMetrics] = useState({
    velocity: '-',
    distance: '-',
    predicted_hr: '-',
    hrv_rmssd: '-',
    avg_stress: '-',
    tee_total: '-',
    total_trimp: '-',
    vo2_max: '-'
  });

  const [mqttClient, setMqttClient] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isBrokerConnected, setIsBrokerConnected] = useState(false);
  // default to device 001
  const [selectedDevice, setSelectedDevice] = useState(DEFAULT_DEVICE);
  const [currentTopic, setCurrentTopic] = useState(`${DEFAULT_DEVICE}/predictions`);
  const [deviceStatus, setDeviceStatus] = useState(() => {
    const status = {};
    DEVICE_IDS.forEach(id => status[id] = false);
    return status;
  });

  const [deviceList, setDeviceList] = useState([]);

  const navigate = useNavigate();

  // Setup MQTT connection
  useEffect(() => {
    console.log('Initializing MQTT connection...', {
      broker: MQTT_BROKER,
      port: MQTT_PORT,
      clientId: MQTT_CLIENT_ID,
      topic: currentTopic
    });

    // Use WebSocket protocol for browser connections
    // Format: ws:// for WebSocket, wss:// for secure WebSocket
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const mqttUrl = `${wsProtocol}//${MQTT_BROKER}:${MQTT_PORT}`;

    const client = mqtt.connect(mqttUrl, {
      clientId: MQTT_CLIENT_ID,
      clean: true,
      connectTimeout: 4000,
      reconnectPeriod: 1000
    });

    client.on('connect', () => {
      console.log('Connected to MQTT broker successfully');
      setIsBrokerConnected(true);

      // Subscribe to predictions topics for all devices (001 to 030)
      DEVICE_IDS.forEach(deviceId => {
        const predictionsTopic = `${deviceId}/predictions`;
        client.subscribe(predictionsTopic, (err) => {
          if (!err) {
            console.log(`Successfully subscribed to ${predictionsTopic}`);
          } else {
            console.error(`Subscription error for ${predictionsTopic}:`, err);
          }
        });
      });

      // Subscribe to unitStatus topics for all devices
      DEVICE_IDS.forEach(deviceId => {
        const statusTopic = `${deviceId}/unitStatus`;
        client.subscribe(statusTopic, (err) => {
          if (!err) {
            console.log(`Subscribed to status topic: ${statusTopic}`);
          }
        });
      });
    });

    client.on('message', (topic, message) => {
      // Handle unitStatus messages
      if (topic.endsWith('/unitStatus')) {
        const deviceId = topic.split('/')[0];
        const status = message.toString().trim();
        const isDeviceOnline = status === '1';

        console.log('Received unitStatus:', {
          deviceId,
          status,
          isOnline: isDeviceOnline
        });

        setDeviceStatus(prev => ({
          ...prev,
          [deviceId]: isDeviceOnline
        }));

        // Update connection status if this is the selected device
        if (deviceId === selectedDevice) {
          setIsConnected(isDeviceOnline);
        }
        return;
      }

      // Handle prediction data
      if (topic.endsWith('/predictions')) {
        const deviceId = topic.split('/')[0];

        // Only process data for the selected device
        if (deviceId === selectedDevice) {
          try {
            const data = JSON.parse(message.toString());
            console.log('Received prediction data:', {
              topic,
              deviceId,
              data,
              timestamp: new Date().toISOString()
            });

            // Create new metrics object with current values
            const newMetrics = { ...mlMetrics };
            let hasValidData = false;

            // Update each metric if it exists in the data
            if (data.velocity !== undefined) {
              newMetrics.velocity = parseFloat(data.velocity).toFixed(1);
              hasValidData = true;
            }
            if (data.distance !== undefined) {
              newMetrics.distance = parseFloat(data.distance).toFixed(0);
              hasValidData = true;
            }
            if (data.heart_rate !== undefined) {
              newMetrics.predicted_hr = parseFloat(data.heart_rate).toFixed(0);
              hasValidData = true;
            }
            if (data.hrv_rmssd !== undefined) {
              newMetrics.hrv_rmssd = parseFloat(data.hrv_rmssd).toFixed(1);
              hasValidData = true;
            }
            if (data.avg_stress !== undefined) {
              newMetrics.avg_stress = parseFloat(data.avg_stress).toFixed(1);
              hasValidData = true;
            }
            if (data.Total_active_energy_expenditure !== undefined) {
              newMetrics.tee_total = parseFloat(data.Total_active_energy_expenditure).toFixed(1);
              hasValidData = true;
            }
            if (data.total_trimp !== undefined) {
              newMetrics.total_trimp = parseFloat(data.total_trimp).toFixed(1);
              hasValidData = true;
            }
            if (data.vo2_max !== undefined && data.vo2_max !== '-') {
              // vo2_max can be a string or number
              const vo2Value = typeof data.vo2_max === 'string' ? parseFloat(data.vo2_max) : data.vo2_max;
              if (!isNaN(vo2Value)) {
                newMetrics.vo2_max = vo2Value.toFixed(1);
                hasValidData = true;
              }
            }

            // Update metrics if we received any valid data
            if (hasValidData) {
              console.log('Updating metrics with:', newMetrics);
              setMlMetrics(newMetrics);
            } else {
              console.warn('No valid data fields found in message:', data);
            }
          } catch (error) {
            console.error('Error processing message:', error);
          }
        }
      }
    });

    client.on('error', (err) => {
      console.error('MQTT connection error:', err);
      setIsBrokerConnected(false);
      setIsConnected(false);
    });

    client.on('close', () => {
      console.log('MQTT connection closed');
      setIsBrokerConnected(false);
      setIsConnected(false);
    });

    client.on('reconnect', () => {
      console.log('Attempting to reconnect to MQTT broker');
      setIsBrokerConnected(false);
      setIsConnected(false);
    });

    setMqttClient(client);

    // Cleanup on component unmount
    return () => {
      if (client) {
        console.log('Cleaning up MQTT connection');
        // Unsubscribe from all topics
        DEVICE_IDS.forEach(deviceId => {
          client.unsubscribe(`${deviceId}/predictions`);
          client.unsubscribe(`${deviceId}/unitStatus`);
        });
        client.end();
      }
    };
  }, []);

  // Handle device selection change
  useEffect(() => {
    if (mqttClient && mqttClient.connected) {
      const newTopic = `${selectedDevice}/predictions`;
      console.log('Changing device subscription:', {
        oldTopic: currentTopic,
        newTopic,
        connected: mqttClient.connected,
        deviceStatus: deviceStatus[selectedDevice]
      });

      // Reset metrics when changing device
      setMlMetrics({
        velocity: '-',
        distance: '-',
        predicted_hr: '-',
        hrv_rmssd: '-',
        avg_stress: '-',
        tee_total: '-',
        total_trimp: '-',
        vo2_max: '-'
      });

      // Update connection status based on device status
      setIsConnected(deviceStatus[selectedDevice] || false);

      // Note: We're already subscribed to all prediction topics, so no need to unsubscribe/subscribe
      // Just update the current topic reference
      setCurrentTopic(newTopic);
    }
  }, [selectedDevice, mqttClient]);

  // Fetch device list on mount
  useEffect(() => {
    getDevices().then(setDeviceList).catch(() => setDeviceList([]));
  }, []);

  // Circular indicator component
  const CircularIndicator = ({ value, maxValue, label, unit = '' }) => {
    // If value is '-', show no progress
    if (value === '-') {
      return (
        <div className="tm-circle">
          <div className="w-full h-full">
            <CircularProgressbar
              value={0}
              text="-"
              strokeWidth={10}
              styles={buildStyles({
                rotation: 0,
                strokeLinecap: 'round',
                textSize: '16px',
                pathTransitionDuration: 0.5,
                pathColor: '#E77B00',
                textColor: '#ffffff',
                trailColor: 'rgba(255, 255, 255, 0.2)',
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
              })}
            />
          </div>
          <div className="tm-circle-label">{label}</div>
        </div>
      );
    }

    const percentage = (parseFloat(value) / maxValue) * 100;

    return (
      <div className="tm-circle">
        <div className="w-full h-full">
          <CircularProgressbar
            value={percentage}
            text={`${value}${unit}`}
            strokeWidth={10}
            styles={buildStyles({
              rotation: 0,
              strokeLinecap: 'round',
              textSize: '16px',
              pathTransitionDuration: 0.5,
              pathColor: '#E77B00',
              textColor: '#ffffff',
              trailColor: 'rgba(255, 255, 255, 0.2)',
              backgroundColor: 'rgba(255, 255, 255, 0.1)',
            })}
          />
        </div>
        <div className="tm-circle-label">{label}</div>
      </div>
    );
  };

  return (
    <Layout
      pageTitle={
        <div className="tm-heading-container">
          <div className="tm-heading-wrapper">
            <span>ML DATA</span>
            <div className="tm-status-indicator" style={{ fontSize: '0.45em' }}>
              <svg
                width="8"
                height="8"
                viewBox="0 0 24 24"
                style={{
                  fill: isConnected ? '#4ade80' : '#f87171',
                  animation: 'pulseAnimation 2s infinite',
                  marginRight: '3px'
                }}
              >
                <circle cx="12" cy="12" r="6" />
              </svg>
              <span style={{
                color: isConnected ? '#4ade80' : '#f87171',
                fontWeight: '500'
              }}>
                Device {selectedDevice} - {isConnected ? 'Online' : 'Offline'}
              </span>
            </div>
          </div>
          <div className="tm-heading-wrapper" style={{ marginTop: '10px' }}>
            <div className="tm-device-selector">
              <select
                value={selectedDevice}
                onChange={(e) => setSelectedDevice(e.target.value)}
                className="tm-device-select"
              >
                {DEVICE_IDS.map(deviceId => (
                  <option key={deviceId} value={deviceId}>
                    {deviceId}
                  </option>
                ))}
              </select>
            </div>
            <div className="tm-button-group">
              <button className="tm-track-buttons" onClick={() => navigate('/test-mode')}>
                Back
              </button>
            </div>
          </div>
        </div>
      }
      pageSubtitle="Machine Learning Metrics"
    >
      <div className="tm-test-mode-content">
        <div className="tm-test-mode-container">
          <div className="tm-sensor-dashboard">
            <div className="tm-background">
              <div className="tm-boxes-container">
                <div className="tm-box" style={{ width: '24%' }}>
                  <div className="tm-box-text">Velocity</div>
                  <div className="tm-circle-container" style={circleContainerStyle}>
                    <CircularIndicator
                      value={mlMetrics.velocity}
                      maxValue={10}
                      label="m/s"
                    />
                  </div>
                </div>

                <div className="tm-box" style={{ width: '24%' }}>
                  <div className="tm-box-text">Distance</div>
                  <div className="tm-circle-container" style={circleContainerStyle}>
                    <CircularIndicator
                      value={mlMetrics.distance}
                      maxValue={1000}
                      label="m"
                    />
                  </div>
                </div>

                <div className="tm-box" style={{ width: '24%' }}>
                  <div className="tm-box-text">Predicted Heart Rate</div>
                  <div className="tm-circle-container" style={circleContainerStyle}>
                    <CircularIndicator
                      value={mlMetrics.predicted_hr}
                      maxValue={200}
                      label="Bpm"
                    />
                  </div>
                </div>

                <div className="tm-box" style={{ width: '24%' }}>
                  <div className="tm-box-text">Average Stress</div>
                  <div className="tm-circle-container" style={circleContainerStyle}>
                    <CircularIndicator
                      value={mlMetrics.avg_stress}
                      maxValue={100}
                      label="%"
                    />
                  </div>
                </div>
              </div>

              <div className="tm-boxes-container" style={{ marginTop: '20px' }}>
                <div className="tm-box" style={{ width: '24%' }}>
                  <div className="tm-box-text">HRV (RMSSD)</div>
                  <div className="tm-circle-container" style={circleContainerStyle}>
                    <CircularIndicator
                      value={mlMetrics.hrv_rmssd}
                      maxValue={100}
                      label="ms"
                    />
                  </div>
                </div>

                <div className="tm-box" style={{ width: '24%' }}>
                  <div className="tm-box-text">Energy Expenditure</div>
                  <div className="tm-circle-container" style={circleContainerStyle}>
                    <CircularIndicator
                      value={mlMetrics.tee_total}
                      maxValue={5000}
                      label="kcal"
                    />
                  </div>
                </div>

                <div className="tm-box" style={{ width: '24%' }}>
                  <div className="tm-box-text">Total TRIMP</div>
                  <div className="tm-circle-container" style={circleContainerStyle}>
                    <CircularIndicator
                      value={mlMetrics.total_trimp}
                      maxValue={500}
                      label=""
                    />
                  </div>
                </div>

                <div className="tm-box" style={{ width: '24%' }}>
                  <div className="tm-box-text">VO2 Max</div>
                  <div className="tm-circle-container" style={circleContainerStyle}>
                    <CircularIndicator
                      value={mlMetrics.vo2_max}
                      maxValue={80}
                      label="ml/kg/min"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default MLData;

