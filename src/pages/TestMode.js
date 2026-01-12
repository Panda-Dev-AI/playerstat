import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import mqtt from 'mqtt';
import 'react-circular-progressbar/dist/styles.css';
import '../styles/SensorDashboard.css';
import api, { getPlayers, addPlayer, deletePlayer, getDevices } from '../services/api';
import { FaPlus, FaUsers, FaCog, FaEllipsisH, FaUserPlus, FaUserFriends, FaCogs, FaUserCheck, FaFilePdf } from 'react-icons/fa';
import { generateReport } from '../services/reportService';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

const mobileHeaderStyle = {
  '@media (max-width: 768px)': {
    flexDirection: 'column !important',
    alignItems: 'flex-start !important',
    gap: '4px !important'
  }
};

// Client ID remains the same
const MQTT_CLIENT_ID = 'sensor-dashboard-' + Math.random().toString(16).substring(2, 8);
const MQTT_TOPICS = [
  'rawData/+',
  '+/PMStatus',
];

// List of all countries
const countryOptions = [
  "Afghanistan", "Albania", "Algeria", "Andorra", "Angola", "Antigua and Barbuda", "Argentina", "Armenia", "Australia", "Austria", "Azerbaijan",
  "Bahamas", "Bahrain", "Bangladesh", "Barbados", "Belarus", "Belgium", "Belize", "Benin", "Bhutan", "Bolivia", "Bosnia and Herzegovina", "Botswana", "Brazil", "Brunei", "Bulgaria", "Burkina Faso", "Burundi",
  "Cabo Verde", "Cambodia", "Cameroon", "Canada", "Central African Republic", "Chad", "Chile", "China", "Colombia", "Comoros", "Congo, Democratic Republic of the", "Congo, Republic of the", "Costa Rica", "Cote d'Ivoire", "Croatia", "Cuba", "Cyprus", "Czech Republic",
  "Denmark", "Djibouti", "Dominica", "Dominican Republic",
  "Ecuador", "Egypt", "El Salvador", "Equatorial Guinea", "Eritrea", "Estonia", "Eswatini", "Ethiopia",
  "Fiji", "Finland", "France",
  "Gabon", "Gambia", "Georgia", "Germany", "Ghana", "Greece", "Grenada", "Guatemala", "Guinea", "Guinea-Bissau", "Guyana",
  "Haiti", "Honduras", "Hungary",
  "Iceland", "India", "Indonesia", "Iran", "Iraq", "Ireland", "Israel", "Italy",
  "Jamaica", "Japan", "Jordan",
  "Kazakhstan", "Kenya", "Kiribati", "Korea, North", "Korea, South", "Kosovo", "Kuwait", "Kyrgyzstan",
  "Laos", "Latvia", "Lebanon", "Lesotho", "Liberia", "Libya", "Liechtenstein", "Lithuania", "Luxembourg",
  "Madagascar", "Malawi", "Malaysia", "Maldives", "Mali", "Malta", "Marshall Islands", "Mauritania", "Mauritius", "Mexico", "Micronesia", "Moldova", "Monaco", "Mongolia", "Montenegro", "Morocco", "Mozambique", "Myanmar (Burma)",
  "Namibia", "Nauru", "Nepal", "Netherlands", "New Zealand", "Nicaragua", "Niger", "Nigeria", "North Macedonia", "Norway",
  "Oman",
  "Pakistan", "Palau", "Palestine", "Panama", "Papua New Guinea", "Paraguay", "Peru", "Philippines", "Poland", "Portugal",
  "Qatar",
  "Romania", "Russia", "Rwanda",
  "Saint Kitts and Nevis", "Saint Lucia", "Saint Vincent and the Grenadines", "Samoa", "San Marino", "Sao Tome and Principe", "Saudi Arabia", "Senegal", "Serbia", "Seychelles", "Sierra Leone", "Singapore", "Slovakia", "Slovenia", "Solomon Islands", "Somalia", "South Africa", "South Sudan", "Spain", "Sri Lanka", "Sudan", "Suriname", "Sweden", "Switzerland", "Syria",
  "Taiwan", "Tajikistan", "Tanzania", "Thailand", "Timor-Leste", "Togo", "Tonga", "Trinidad and Tobago", "Tunisia", "Turkey", "Turkmenistan", "Tuvalu",
  "Uganda", "Ukraine", "United Arab Emirates", "United Kingdom", "United States", "Uruguay", "Uzbekistan",
  "Vanuatu", "Vatican City", "Venezuela", "Vietnam",
  "Yemen",
  "Zambia", "Zimbabwe"
];

const TestMode = () => {
  const navigate = useNavigate();

  // State for MQTT connection
  const [mqttBroker, setMqttBroker] = useState('');
  const [mqttClient, setMqttClient] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [deviceStatus, setDeviceStatus] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDevice, setSelectedDevice] = useState('');

  // State for player management
  const [showAddPlayerModal, setShowAddPlayerModal] = useState(false);
  const [showPlayersListModal, setShowPlayersListModal] = useState(false);
  const [players, setPlayers] = useState([]);
  const [newPlayer, setNewPlayer] = useState({
    name: '',
    age: '',
    weight: '',
    height: '',
    gender: 'M',
    position: '',
    jerseyNumber: '',
    country: '',
    image: null
  });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [playerToDelete, setPlayerToDelete] = useState(null);

  // State for notification
  const [showNotification, setShowNotification] = useState(false);
  const [notificationMessage, setNotificationMessage] = useState('');

  // State for mobile management
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // State for recording per device
  const [recordingStatus, setRecordingStatus] = useState({});

  // Function to publish retained RecordStatus message
  const publishRecordStatus = (deviceId, status) => {
    if (mqttClient && mqttClient.connected) {
      mqttClient.publish(
        `${deviceId}/RecordStatus`,
        status,
        { retain: true, qos: 1 },
        (err) => {
          if (err) {
            console.error('Failed to publish RecordStatus:', err);
          } else {
            console.log(`Published ${status} to ${deviceId}/RecordStatus (retained)`);
          }
        }
      );
    } else {
      console.warn('MQTT client not connected, cannot publish RecordStatus');
    }
  };

  // Handlers for per-device recording
  const handleStartRecording = (deviceId) => {
    setRecordingStatus(prev => ({ ...prev, [deviceId]: true }));
    publishRecordStatus(deviceId, 'start');
  };

  const handleStopRecording = (deviceId) => {
    setRecordingStatus(prev => ({ ...prev, [deviceId]: false }));
    publishRecordStatus(deviceId, 'stop');
  };

  // Publish Training enable/disable
  const publishTrainingStatus = (deviceId, enabled) => {
    if (!deviceId) return;
    if (mqttClient && mqttClient.connected) {
      const status = enabled ? 'enabled' : 'disabled';
      mqttClient.publish(
        `${deviceId}/Training`,
        status,
        { qos: 1 },
        (err) => {
          if (err) {
            console.error('Failed to publish Training status:', err);
          } else {
            console.log(`Published ${status} to ${deviceId}/Training`);
          }
        }
      );
    } else {
      console.warn('MQTT client not connected, cannot publish Training status');
    }
  };

  const handleToggleTraining = (e) => {
    const enabled = e.target.checked;
    if (!selectedPM) return;
    setTrainingByDevice(prev => ({ ...prev, [selectedPM]: enabled }));
    publishTrainingStatus(selectedPM, enabled);
  };

  // State for report generation
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);

  // State for date picker
  const [showDateModal, setShowDateModal] = useState(false);
  const [selectedReportDate, setSelectedReportDate] = useState(null);
  // Add state for player and training label selection in the modal
  const [selectedPlayerLabel, setSelectedPlayerLabel] = useState('');
  const [selectedTrainingLabel, setSelectedTrainingLabel] = useState('');

  // State for device list
  const [deviceList, setDeviceList] = useState([]);
  // New state for separate TM and PM selection
  const [selectedTM, setSelectedTM] = useState('');
  const [selectedPM, setSelectedPM] = useState('');
  // Training toggle tracked per PM device
  const [trainingByDevice, setTrainingByDevice] = useState({});

  // Fetch players from the API
  const fetchPlayers = async () => {
    try {
      const data = await getPlayers();
      setPlayers(data);
    } catch (error) {
      console.error('Error in fetchPlayers:', error);
      // Show error in UI
      setNotificationMessage('Failed to fetch players. Please try again.');
      setShowNotification(true);
      setTimeout(() => setShowNotification(false), 3000);
    }
  };

  // Add new player
  const handleAddPlayer = async (e) => {
    e.preventDefault();
    try {
      await addPlayer(newPlayer);
      setShowAddPlayerModal(false);
      setNewPlayer({
        name: '',
        age: '',
        weight: '',
        height: '',
        gender: 'M',
        position: '',
        jerseyNumber: '',
        country: '',
        image: null
      });
      fetchPlayers(); // Refresh the players list

      // Show success notification
      setNotificationMessage('Player added successfully!');
      setShowNotification(true);
      setTimeout(() => setShowNotification(false), 3000);
    } catch (error) {
      console.error('Error in handleAddPlayer:', error);
      // Show error in UI
      setNotificationMessage('Failed to add player. Please try again.');
      setShowNotification(true);
      setTimeout(() => setShowNotification(false), 3000);
    }
  };

  // Update delete player function
  const handleDeletePlayer = async (playerId) => {
    setPlayerToDelete(playerId);
    setShowDeleteConfirm(true);
  };

  const confirmDelete = async () => {
    try {
      await deletePlayer(playerToDelete);
      fetchPlayers(); // Refresh the players list
      setShowDeleteConfirm(false);
      setPlayerToDelete(null);

      // Show success notification
      setNotificationMessage('Player deleted successfully!');
      setShowNotification(true);
      setTimeout(() => setShowNotification(false), 3000);
    } catch (error) {
      console.error('Error in confirmDelete:', error);
      // Show error in UI
      setNotificationMessage('Failed to delete player. Please try again.');
      setShowNotification(true);
      setTimeout(() => setShowNotification(false), 3000);
    }
  };

  // State for sensor data - now supporting multiple devices
  const [sensorData, setSensorData] = useState(() => {
    // Initialize data structure for all possible devices (TM001-TM099, PM001-PM099)
    const initialData = {};
    for (let i = 1; i <= 99; i++) {
      const tmId = `TM${i.toString().padStart(3, '0')}`;
      const pmId = `PM${i.toString().padStart(3, '0')}`;
      [tmId, pmId].forEach(deviceId => {
        initialData[deviceId] = {
          accelerometer: { X: '0', Y: '0', Z: '0' },
          health: { heartRate: '0', spO2: '0', temperature: '0' },
          device: { battery: '0' },
          gyroscope: { X: '0', Y: '0', Z: '0' },
          magnetometer: { heading: '0' },
          environmental: { temp: '0', humidity: '0', pressure: '0', altitude: '0' },
          gnss: {
            north: '0',
            east: '0',
            speed: '0',
            latitude: '0',
            longitude: '0',
            heading: '0'
          },
          lps: {
            anchor1: '0',
            anchor2: '0',
            anchor3: '0',
            anchor4: '0'
          }
        };
      });
    }
    return initialData;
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
      return;
    }

    console.log('Initializing MQTT connection to', mqttBroker);

    // Initialize device status to offline
    setDeviceStatus(prev => {
      const initialStatus = {};
      for (let i = 1; i <= 99; i++) {
        const tmId = `TM${i.toString().padStart(3, '0')}`;
        const pmId = `PM${i.toString().padStart(3, '0')}`;
        initialStatus[tmId] = 'offline';
        initialStatus[pmId] = 'offline';
      }
      return initialStatus;
    });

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

      // Subscribe to all topics
      MQTT_TOPICS.forEach(topic => {
        client.subscribe(topic, (err) => {
          if (!err) {
            console.log(`Subscribed to ${topic}`);
          } else {
            console.error(`Failed to subscribe to ${topic}:`, err);
          }
        });
      });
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

    // Handle message reception
    client.on('message', (topic, message) => {
      const payload = message.toString();
      // Handle RecordStatus retained messages for any device
      const topicParts = topic.split('/');
      if (topicParts.length === 2 && topicParts[1] === 'RecordStatus') {
        const deviceId = topicParts[0];
        setRecordingStatus(prev => ({
          ...prev,
          [deviceId]: payload === 'start'
        }));
        return;
      }
      // Handle unitStatus messages immediately and separately
      if (topicParts[1] === 'PMStatus') {
        console.log('PM-Status message received:', {
          deviceId: topicParts[0],
          payload,
          timestamp: new Date().toISOString()
        });

        const statusValue = payload.trim();
        if (statusValue === "Online" || statusValue === "Offline") {
          // const newStatus = statusValue === "1" ? 'online' : 'offline';
          console.log(`Immediate status update for device ${topicParts[0]}: ${statusValue}`);
          setDeviceStatus(prev => {
            const updated = { ...prev, [topicParts[0]]: statusValue };
            console.log('New device statuses:', updated);
            return updated;
          });
          if (topicParts[0] === selectedDevice) {
            setIsConnected(statusValue === "Online");
          }
        } else {
          console.warn(`Invalid unitStatus value received: ${statusValue}`);
        }
        return;
      }
      // Process other sensor messages
      processMessage(topic, payload);
    });

    // Save client reference
    setMqttClient(client);

    // Cleanup on component unmount
    return () => {
      console.log('Cleaning up MQTT connection');
      if (client) {
        MQTT_TOPICS.forEach(topic => client.unsubscribe(topic));
        client.end();
      }
    };
  }, [mqttBroker, isLoading]);

  // Subscribe to RecordStatus for selected device on change
  useEffect(() => {
    if (!mqttClient || !mqttClient.connected || !selectedDevice) return;
    mqttClient.subscribe(`${selectedDevice}/RecordStatus`, { qos: 1 });
    return () => {
      if (mqttClient && mqttClient.connected && selectedDevice) {
        mqttClient.unsubscribe(`${selectedDevice}/RecordStatus`);
      }
    };
  }, [mqttClient, selectedDevice]);

  // Process incoming MQTT messages
  const processMessage = (topic, payload) => {
    const topicParts = topic.split('/');
    const deviceId = topicParts[1];
    // const sensorType = topicParts[1];

    // Acceelerometer Values
    try{
      const accX = Number(payload.split('|')[1]).toFixed(2);
      const accY = Number(payload.split('|')[2]).toFixed(2);
      const accZ = Number(payload.split('|')[3]).toFixed(2);

      setSensorData(prevData => ({
        ...prevData,
        [deviceId]: {
          ...prevData[deviceId],
          accelerometer: { X: accX, Y: accY, Z: accZ }
        }
      }));

    } catch (error) {
      console.error(`Error processing message for topic ${topic}:`, error);
    }

    //Gyroscope Values
    try{
      const gyroX = Number(payload.split('|')[4]).toFixed(2);
      const gyroY = Number(payload.split('|')[5]).toFixed(2);
      const gyroZ = Number(payload.split('|')[6]).toFixed(2);

      setSensorData(prevData => ({  
        ...prevData,
        [deviceId]: {
          ...prevData[deviceId],
          gyroscope: { X: gyroX, Y: gyroY, Z: gyroZ }
        }
      }));

    } catch (error) {
      console.error(`Error processing message for topic ${topic}:`, error);
    }


    try {
      const heading = `${Number(payload).toFixed(2)}°`;

      setSensorData(prevData => ({
        ...prevData,
        [deviceId]: {
          ...prevData[deviceId],
          magnetometer: { heading }
        }
      }));

    } catch (error) {
      console.error(`Error processing message for topic ${topic}:`, error);
    }



    //Environmental Values
    try {
      const temp = Number(payload.split('|')[8]).toFixed(2);
      const pressure = Number(payload.split('|')[9]).toFixed(2);
   

      setSensorData(prevData => ({
        ...prevData,
        [deviceId]: {
          ...prevData[deviceId],
          environmental: {
            temp,
            pressure,
            
          }
        }
      }));

    } catch (error) {
      console.error(`Error processing message for topic ${topic}:`, error);
    }

    // Battery Value
    try {
      const battery = Number(payload);

      setSensorData(prevData => ({
        ...prevData,
        [deviceId]: {
          ...prevData[deviceId],
          device: {
            battery: Number(battery.toFixed(2))
          }
        }
      }));

    } catch (error) {
      console.error(`Error processing message for topic ${topic}:`, error);
    }


    //LPS Anchor Distances values
    try {
      const anchor1 = Number(payload.split('|')[11]).toFixed(2);
      const anchor2 = Number(payload.split('|')[12]).toFixed(2);
      const anchor3 = Number(payload.split('|')[13]).toFixed(2);
      const anchor4 = Number(payload.split('|')[14]).toFixed(2);  
      setSensorData(prevData => ({
        ...prevData,
        [deviceId]: {
          ...prevData[deviceId],
          lps: { anchor1, anchor2, anchor3, anchor4 }
        }
      }));

    } catch (error) {
      console.error(`Error processing message for topic ${topic}:`, error);
    }

   // Health metrics Values — only parse heartRate when payload has expected length
    try {
      const heartRate = Number(payload).toFixed(2);
      setSensorData(prevData => ({
        ...prevData,
        [deviceId]: {
          ...prevData[deviceId],
          health: {
            heartRate
          }
        }
      }));

    } catch (error) {
      console.error(`Error processing message for topic ${topic}:`, error);
    }






    // try {
    //   switch (sensorType) {
    //     case 'acc':
    //       // Handle accelerometer data
    //       const accParts = payload.split('/');
    //       if (accParts.length >= 3) {
    //         const x = Number(accParts[0]).toFixed(2);
    //         const y = Number(accParts[1]).toFixed(2);
    //         const z = Number(accParts[2]).toFixed(2);

    //         setSensorData(prevData => ({
    //           ...prevData,
    //           [deviceId]: {
    //             ...prevData[deviceId],
    //             accelerometer: { X: x, Y: y, Z: z }
    //           }
    //         }));
    //       }
    //       break;

    //     case 'gyro':
    //       // Expected format: "x/y/z"
    //       const gyroParts = payload.split('/');
    //       if (gyroParts.length >= 3) {
    //         const x = Number(gyroParts[0]).toFixed(2);
    //         const y = Number(gyroParts[1]).toFixed(2);
    //         const z = Number(gyroParts[2]).toFixed(2);

    //         setSensorData(prevData => ({
    //           ...prevData,
    //           [deviceId]: {
    //             ...prevData[deviceId],
    //             gyroscope: { X: x, Y: y, Z: z }
    //           }
    //         }));
    //       }
    //       break;

    //     case 'magno':
    //       // Expected format: "x/y/z"
    //       const magnoParts = payload.split('/');
    //       if (magnoParts.length >= 3) {
    //         const x = Number(magnoParts[0]).toFixed(2);
    //         const y = Number(magnoParts[1]).toFixed(2);
    //         const z = Number(magnoParts[2]).toFixed(2);

    //         setSensorData(prevData => ({
    //           ...prevData,
    //           [deviceId]: {
    //             ...prevData[deviceId],
    //             magnetometer: { X: x, Y: y, Z: z }
    //           }
    //         }));
    //       }
    //       break;

    //     case 'ambient':
    //       // Format: "temp/pressure/humidity" 
    //       const ambientParts = payload.split('/');
    //       if (ambientParts.length >= 3) {
    //         const temp = Number(ambientParts[0]).toFixed(2);
    //         const pressure = Number(ambientParts[1]).toFixed(2);
    //         const humidity = Number(ambientParts[2]).toFixed(2);

    //         setSensorData(prevData => ({
    //           ...prevData,
    //           [deviceId]: {
    //             ...prevData[deviceId],
    //             environmental: {
    //               ...prevData[deviceId].environmental,
    //               temp,
    //               pressure,
    //               humidity
    //             }
    //           }
    //         }));
    //       }
    //       break;

    //     case 'altitude':
    //       // Format: "altitude_value"
    //       const altitude = Number(payload).toFixed(2);

    //       setSensorData(prevData => ({
    //         ...prevData,
    //         [deviceId]: {
    //           ...prevData[deviceId],
    //           environmental: {
    //             ...(prevData[deviceId]?.environmental || {}),
    //             altitude
    //           }
    //         }
    //       }));
    //       break;

    //     case 'lps':
    //       // Format: "anchor1/anchor2/anchor3/anchor4"
    //       const lpsParts = payload.split('/');
    //       if (lpsParts.length >= 4) {
    //         const anchor1 = Number(lpsParts[0]).toFixed(2);
    //         const anchor2 = Number(lpsParts[1]).toFixed(2);
    //         const anchor3 = Number(lpsParts[2]).toFixed(2);
    //         const anchor4 = Number(lpsParts[3]).toFixed(2);

    //         setSensorData(prevData => ({
    //           ...prevData,
    //           [deviceId]: {
    //             ...prevData[deviceId],
    //             lps: { anchor1, anchor2, anchor3, anchor4 }
    //           }
    //         }));
    //       }
    //       break;

    //     case 'bpm':
    //       // Format: "heart_rate"
    //       const heartRate = Number(payload).toFixed(2);

    //       setSensorData(prevData => ({
    //         ...prevData,
    //         [deviceId]: {
    //           ...prevData[deviceId],
    //           health: {
    //             ...prevData[deviceId].health,
    //             heartRate
    //           }
    //         }
    //       }));
    //       break;

    

    //     case 'bodyTemp':
    //       // Format: "temperature"
    //       const temperature = Number(payload).toFixed(2);

    //       setSensorData(prevData => ({
    //         ...prevData,
    //         [deviceId]: {
    //           ...prevData[deviceId],
    //           health: {
    //             ...prevData[deviceId].health,
    //             temperature
    //           }
    //         }
    //       }));
    //       break;

    //     case 'btyVolt':
    //       // Format: "voltage"
    //       const battery = Number(payload).toFixed(2);

    //       setSensorData(prevData => ({
    //         ...prevData,
    //         [deviceId]: {
    //           ...prevData[deviceId],
    //           device: { battery }
    //         }
    //       }));
    //       break;

    //     default:
    //       console.log(`Unhandled topic type: ${sensorType}`);
    //   }

    // } catch (error) {
    //   console.error(`Error processing message for topic ${topic}:`, error);
    // }
  };

  // Check connection status
  useEffect(() => {
    const checkConnection = () => {
      const currentStatus = deviceStatus[selectedDevice];
      console.log('Connection check:', {
        selectedDevice,
        currentStatus,
        allStatuses: deviceStatus
      });

      // Strictly set connection based on current device status
      setIsConnected(currentStatus === 'online');
    };

    // Run check immediately and set up interval
    checkConnection();
    const connectionInterval = setInterval(checkConnection, 1000);

    return () => clearInterval(connectionInterval);
  }, [deviceStatus, selectedDevice]);

  // Fetch device list on mount
  useEffect(() => {
    getDevices().then(setDeviceList).catch(() => setDeviceList([]));
  }, []);

  // Defensive effect: prefer Player Module (PM) only, ignore TM selection
  useEffect(() => {
    if (deviceList.length > 0) {
      const firstPM = deviceList.find(d => d.device_id && d.device_id.startsWith('PM'));
      if (!selectedPM && firstPM) {
        setSelectedPM(firstPM.device_id);
        setSelectedDevice(firstPM.device_id);
      } else if (selectedPM && selectedDevice !== selectedPM) {
        setSelectedDevice(selectedPM);
      }
      if (selectedTM) {
        setSelectedTM('');
      }
    }
  }, [deviceList, selectedTM, selectedPM, selectedDevice]);

  // Circular indicator component
  const CircularIndicator = ({ value, maxValue, label, unit = '', isMotionSensor = false, minValue = 0 }) => {
    let displayValue = value;
    let percentage = 0;

    if (isMotionSensor) {
      const absValue = Math.abs(parseFloat(value) || 0);
      const absMaxValue = Math.abs(maxValue);
      percentage = (absValue / absMaxValue) * 100;
      displayValue = Number(value).toFixed(2);
    } else {
      const numValue = parseFloat(value) || 0;
      // For battery, use minValue and maxValue for percentage calculation
      if (label === 'Battery' && minValue !== undefined) {
        percentage = ((numValue - minValue) / (maxValue - minValue)) * 100;
        percentage = Math.max(0, Math.min(percentage, 100));
        displayValue = numValue.toFixed(2);
      } else {
        percentage = (numValue / maxValue) * 100;
        displayValue = value;
      }
    }

    // Limit percentage to 100
    percentage = Math.min(percentage, 100);

    return (
      <div className="tm-circle">
        <div className="w-full h-full">
          <CircularProgressbar
            value={percentage}
            text={`${displayValue}${unit}`}
            strokeWidth={10}
            counterClockwise={isMotionSensor && parseFloat(value) < 0}
            styles={buildStyles({
              rotation: 0,
              strokeLinecap: 'round',
              textSize: '16px',
              pathTransitionDuration: 0.5,
              pathColor: isMotionSensor ? (parseFloat(value) < 0 ? '#ff4d4d' : '#E77B00') : '#E77B00',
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

  // Updated handler for Track Player button
  const handleTrackPlayer = () => {
    navigate('/track-player-live');
  };

  // Add handler for Device Management
  const handleDeviceManagement = () => {
    navigate('/device-management');
  };

  // Add handler for generating report
  const handleGenerateReport = () => {
    setShowDateModal(true);
  };

  const handleDateConfirm = async () => {
    if (!selectedReportDate || !selectedPlayerLabel) return;
    setIsGeneratingReport(true);
    setShowDateModal(false);
    try {
      // Pass player label and optional training label to generateReport
      const result = await generateReport(selectedDevice, selectedReportDate, selectedPlayerLabel, selectedTrainingLabel || '');
      setNotificationMessage(result.message);
      setShowNotification(true);
      setTimeout(() => setShowNotification(false), 3000);
    } catch (error) {
      setNotificationMessage(error.response?.data?.error || 'Failed to generate report. Please try again.');
      setShowNotification(true);
      setTimeout(() => setShowNotification(false), 3000);
    } finally {
      setIsGeneratingReport(false);
    }
  };

  // In the component body, filter deviceList
  const tmDevices = deviceList.filter(device => device.device_id && device.device_id.startsWith('TM'));
  const pmDevices = deviceList.filter(device => device.device_id && device.device_id.startsWith('PM'));

  // Compute heading (degrees) and cardinal direction. Accepts either
  // an object with `heading` (degrees) or an {X, Y} vector.
  const computeMagHeading = (mag = {}) => {
    let deg = 0;

    if (mag && (mag.heading !== undefined && mag.heading !== null)) {
      deg = Number(parseFloat(mag.heading) || 0);
      deg = Number(deg.toFixed(2));
    } else {
      const x = parseFloat(mag.X) || 0;
      const y = parseFloat(mag.Y) || 0;
      // atan2 returns radians; convert to degrees and normalize to [0,360)
      const rad = Math.atan2(y, x);
      deg = (rad * 180 / Math.PI + 360) % 360;
      deg = Number(deg.toFixed(2));
    }

    // Map to 4 primary cardinal directions
    let dir = 'North';
    if (deg >= 45 && deg < 135) dir = 'East';
    else if (deg >= 135 && deg < 225) dir = 'South';
    else if (deg >= 225 && deg < 315) dir = 'West';
    else dir = 'North';

    return { deg, dir };
  };

  return (
    <Layout
      pageTitle={
        <div className="mobile-header-container" style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: '100%',
          ...mobileHeaderStyle
        }}>
          <span style={{
            display: 'inline-block',
            whiteSpace: 'nowrap'
          }}>DEVELOPER MODE</span>
          <span className="tm-status-indicator" style={{
            fontSize: '0.45em',
            whiteSpace: 'nowrap',
            display: 'flex',
            alignItems: 'center'
          }}>
            <svg
              width="8"
              height="8"
              viewBox="0 0 24 24"
              style={{
                fill: deviceStatus[selectedDevice] === 'online' ? '#4ade80' : '#f87171',
                animation: 'pulseAnimation 2s infinite',
                marginRight: '3px',
                flexShrink: 0
              }}
            >
              <circle cx="12" cy="12" r="6" />
            </svg>
            {selectedDevice ? (
              <span style={{
                color: deviceStatus[selectedDevice] === 'online' ? '#4ade80' : '#f87171',
                fontWeight: '500',
                display: 'inline-block',
                marginRight: '10px'
              }}>
                Device {selectedDevice} - {deviceStatus[selectedDevice] === 'online' ? 'Online' : 'Offline'}
              </span>
            ) : (
              <span style={{ color: '#9ca3af', fontWeight: '500', marginRight: '10px' }}>No device selected</span>
            )}
            {selectedDevice && (
              <button
                onClick={() => {
                  if (recordingStatus[selectedDevice]) {
                    handleStopRecording(selectedDevice);
                  } else {
                    handleStartRecording(selectedDevice);
                  }
                }}
                disabled={recordingStatus[selectedDevice]}
                style={{
                  backgroundColor: recordingStatus[selectedDevice] ? '#28a745' : '#1A2142CC', // Green highlight if already started
                  color: 'white',
                  border: 'none',
                  padding: '6px 16px',
                  borderRadius: '6px',
                  fontSize: '1em',
                  cursor: recordingStatus[selectedDevice] ? 'not-allowed' : 'pointer',
                  transition: 'background-color 0.3s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginRight: '8px',
                  opacity: recordingStatus[selectedDevice] ? 0.85 : 1
                }}
              >
                <svg
                  width="10"
                  height="10"
                  viewBox="0 0 24 24"
                  style={{
                    fill: '#ffffff'
                  }}
                >
                  <circle cx="12" cy="12" r="6" />
                </svg>
                {recordingStatus[selectedDevice] ? 'Recording (Already Started)' : 'Start Recording'}
              </button>
            )}
            {selectedDevice && recordingStatus[selectedDevice] && (
              <button
                onClick={() => handleStopRecording(selectedDevice)}
                style={{
                  backgroundColor: '#dc3545',
                  color: 'white',
                  border: 'none',
                  padding: '6px 16px',
                  borderRadius: '6px',
                  fontSize: '1em',
                  cursor: 'pointer',
                  transition: 'background-color 0.3s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginRight: '8px',
                  marginLeft: '8px'
                }}
              >
                <svg
                  width="10"
                  height="10"
                  viewBox="0 0 24 24"
                  style={{
                    fill: '#ffffff'
                  }}
                >
                  <circle cx="12" cy="12" r="6" />
                </svg>
                Stop Recording
              </button>
            )}
            <button
              onClick={handleGenerateReport}
              disabled={isGeneratingReport}
              style={{
                backgroundColor: isGeneratingReport ? '#6c757d' : '#1A2142CC',
                color: 'white',
                border: 'none',
                padding: '6px 16px',
                borderRadius: '6px',
                fontSize: '1em',
                cursor: isGeneratingReport ? 'not-allowed' : 'pointer',
                transition: 'background-color 0.3s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                opacity: isGeneratingReport ? 0.7 : 1
              }}
            >
              <FaFilePdf size={10} />
              {isGeneratingReport ? 'Generating...' : 'Generate Report'}
            </button>
          </span>
        </div>
      }
      pageSubtitle="Development and testing environment"
    >
      <div className="tm-test-mode-content">
        <div className="tm-test-mode-container">

          {isLoading ? (
            <div className="tm-loading">
              <p>Loading MQTT configuration...</p>
            </div>
          ) : (
            <div className="tm-sensor-dashboard">
              <div className="tm-background">
                <div className="tm-heading-container">
                  <div className="tm-heading-wrapper">
                    <div className="tm-device-selector" style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                      {/* TM Dropdown - commented out as Training Module is not needed */}
                      {false && (
                        <select
                          value={selectedTM}
                          onChange={e => {
                            setSelectedTM(e.target.value);
                            setSelectedPM('');
                            setSelectedDevice(e.target.value);
                          }}
                          className="tm-device-select"
                          style={{ minWidth: 120 }}
                        >
                          <option value="">Training Module</option>
                          {tmDevices.map(device => (
                            <option key={device.device_id} value={device.device_id}>
                              {device.device_id}
                            </option>
                          ))}
                        </select>
                      )}
                      {/* PM Dropdown */}
                      <select
                        value={selectedPM}
                        onChange={e => {
                          setSelectedPM(e.target.value);
                          setSelectedTM('');
                          setSelectedDevice(e.target.value);
                        }}
                        className="tm-device-select"
                        style={{ minWidth: 120 }}
                        disabled={pmDevices.length === 0}
                      >
                        {pmDevices.length === 0 ? (
                          <option value="">No Devices</option>
                        ) : (
                          pmDevices.map(device => (
                            <option key={device.device_id} value={device.device_id}>
                              {device.device_id}
                            </option>
                          ))
                        )}
                      </select>
                      {/* Training toggle button */}
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleTraining({
                                target: { checked: !(trainingByDevice[selectedPM] || false) },
                              })
                            }
                            disabled={!selectedPM}
                            aria-pressed={trainingByDevice[selectedPM] || false}
                            title={(trainingByDevice[selectedPM] || false) ? 'Training enabled' : 'Training disabled'}
                            style={{
                              width: 120,
                              height: 40,
                              backgroundColor: (trainingByDevice[selectedPM] || false) ? '#10b981' : '#374151',
                              borderRadius: 8,
                              border: 'none',
                              position: 'relative',
                              padding: 0,
                              cursor: !selectedPM ? 'not-allowed' : 'pointer',
                              outline: 'none',
                            }}
                          >
                            <span
                              style={{
                                position: 'absolute',
                                left: 0,
                                top: 0,
                                width: '100%',
                                height: '100%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: (trainingByDevice[selectedPM] || false) ? 'flex-start' : 'flex-end',
                                paddingLeft: 10,
                                paddingRight: 10,
                                color: '#ffffff',
                                fontSize: 10,
                                fontWeight: 900,
                                textTransform: 'uppercase',
                                pointerEvents: 'none',
                              }}
                            >
                              Training<br />mode
                            </span>

                            <span
                              aria-hidden="true"
                              style={{
                                position: 'absolute',
                                top: 4,
                                left: (trainingByDevice[selectedPM] || false) ? 84 : 4,
                                width: 32,
                                height: 32,
                                borderRadius: '50%',
                                backgroundColor: '#ffffff',
                                transition: 'left 0.2s ease',
                              }}
                            />
                          </button>

                          {(trainingByDevice[selectedPM] || false) && selectedPM && (
                            <span style={{ color: '#10b981', fontSize: 12 }}>
                              Training mode enabled for {selectedPM}
                            </span>
                          )}
                        </div>

                    </div>
                    <div className="tm-button-group">
                      <button className="tm-track-buttons" onClick={() => navigate('/graph')}>
                        Graph
                      </button>
                      <button className="tm-track-buttons" onClick={() => navigate('/ml-data')}>
                        ML Data
                      </button>
                      {/* <button className="tm-track-buttons" onClick={() => setShowAddPlayerModal(true)}>
                        Add Player
                      </button>
                      <button className="tm-track-buttons" onClick={() => {
                        fetchPlayers();
                        setShowPlayersListModal(true);
                      }}>
                        View Players
                      </button> */}
                      {/* <button className="tm-track-buttons" onClick={handleTrackPlayer}>
                        Track Player
                      </button> */}
                      <button className="tm-track-buttons" onClick={handleDeviceManagement}>
                        Device Management
                      </button>
                      <button className="tm-track-buttons" onClick={() => navigate('/subhosts')}>
                        Subhosts
                      </button>
                      <button className="tm-track-buttons" onClick={() => navigate('/match-lineup')}>
                        Match Lineup
                      </button>
                    </div>
                  </div>
                </div>

                {pmDevices.length === 0 && (
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '40vh' }}>
                    <div style={{ color: '#9ca3af', fontSize: 16 }}>No devices available</div>
                  </div>
                )}
                <div className="tm-boxes-container">
                  {selectedDevice && sensorData[selectedDevice] ? (
                    <>
                      <div className="tm-box">
                        <div className="tm-box-text">Accelerometer</div>
                        <div className="tm-circle-container">
                          <CircularIndicator value={sensorData[selectedDevice].accelerometer.X} maxValue={2} label="X-axis" isMotionSensor={true} />
                          <CircularIndicator value={sensorData[selectedDevice].accelerometer.Y} maxValue={2} label="Y-axis" isMotionSensor={true} />
                          <CircularIndicator value={sensorData[selectedDevice].accelerometer.Z} maxValue={2} label="Z-axis" isMotionSensor={true} />
                        </div>
                      </div>
                      <div className="tm-box">
                        <div className="tm-box-text">Health Metrics</div>
                        <div className="tm-rectangle-grid tm-single-row tm-rect-center">
                          {(() => {
                            const hr = (sensorData[selectedDevice].health && sensorData[selectedDevice].health.heartRate) || 0;
                            return (
                              <div className="tm-rectangle-box" style={{ justifyContent: 'center', alignItems: 'center' }}>
                                <div className="tm-rectangle-text">{hr}</div>
                                <div className="tm-rectangle-label">Bpm</div>
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                      <div className="tm-box">
                        <div className="tm-box-text">Battery</div>
                        <div className="tm-circle-container">
                          <CircularIndicator value={sensorData[selectedDevice].device.battery} minValue={3.0} maxValue={4.2} label="Battery" unit="V" />
                        </div>
                      </div>
                    </>
                  ) : null}
                </div>

                <div className="tm-boxes-container">
                  {selectedDevice && sensorData[selectedDevice] ? (
                    <>
                      <div className="tm-box" style={{ width: '55%' }}>
                        <div className="tm-box-text">Gyroscope</div>
                        <div className="tm-circle-container">
                          <CircularIndicator value={sensorData[selectedDevice].gyroscope.X} maxValue={4} label="X-axis" isMotionSensor={true} />
                          <CircularIndicator value={sensorData[selectedDevice].gyroscope.Y} maxValue={4} label="Y-axis" isMotionSensor={true} />
                          <CircularIndicator value={sensorData[selectedDevice].gyroscope.Z} maxValue={4} label="Z-axis" isMotionSensor={true} />
                        </div>
                      </div>
                      <div className="tm-box" style={{ width: '45%' }}>
                        <div className="tm-box-text">Environmental Sensors</div>
                        <div className="tm-circle-container tm-environmental">
                          {/* <CircularIndicator value={sensorData[selectedDevice].environmental.temp} maxValue={50} label="Temp" unit="°C" /> */}
                          {/* <CircularIndicator value={sensorData[selectedDevice].environmental.humidity} maxValue={100} label="Humidity" unit="%" /> */}
                          <CircularIndicator value={sensorData[selectedDevice].environmental.pressure} maxValue={1100} label="Pressure" unit="hpa" />
                          <CircularIndicator value={sensorData[selectedDevice].environmental.altitude} maxValue={300} label="Altitude" unit="m" />
                        </div>
                      </div>
                    </>
                  ) : null}
                </div>

                <div className="tm-boxes-container">
                  {selectedDevice && sensorData[selectedDevice] ? (
                    <>
                      <div className="tm-box" style={{ width: '30%' }}>
                        <div className="tm-box-text">Magnetometer</div>
                        <div className="tm-rectangle-grid tm-single-row tm-rect-center">
                          {(() => {
                            const mag = sensorData[selectedDevice].magnetometer || { heading: '0' };
                            const { deg, dir } = computeMagHeading(mag);
                            return (
                              <div className="tm-rectangle-box" style={{ justifyContent: 'center', alignItems: 'center' }}>
                                <div className="tm-rectangle-text">{deg.toFixed(2)}°</div>
                                <div className="tm-rectangle-label">{dir}</div>
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                      <div className="tm-box" style={{ width: '70%' }}>
                        <div className="tm-box-text">LPS Anchor Distance</div>
                        <div className="tm-rectangle-grid tm-single-row">
                          {Object.entries(sensorData[selectedDevice].lps).map(([key, value], index) => (
                            <div key={key} className="tm-rectangle-box">
                              <div className="tm-rectangle-text">{value} m</div>
                              <div className="tm-rectangle-label">Anchor {index + 1}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : null}
                </div>

                {/* Mobile Management Toggle */}
                <div className="tm-mobile-management">
                  <button
                    className="tm-mobile-toggle"
                    onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                  >
                    <FaEllipsisH />
                  </button>

                  <div className={`tm-mobile-menu ${isMobileMenuOpen ? 'open' : ''}`}>
                    <button
                      className="tm-mobile-menu-item"
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        navigate('/ml-data');
                      }}
                    >
                      <FaCog /> ML Data
                    </button>
                    <button
                      className="tm-mobile-menu-item"
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        setShowAddPlayerModal(true);
                      }}
                    >
                      <FaUserPlus /> Add Player
                    </button>
                    <button
                      className="tm-mobile-menu-item"
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        setShowPlayersListModal(true);
                      }}
                    >
                      <FaUserFriends /> View Players
                    </button>
                    <button
                      className="tm-mobile-menu-item"
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        // handleTrackPlayer();
                      }}
                    >
                      <FaUserCheck /> Track Player
                    </button>
                    <button
                      className="tm-mobile-menu-item"
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        handleDeviceManagement();
                      }}
                    >
                      <FaCogs /> Device & Host Management
                    </button>
                    <button
                      className="tm-mobile-menu-item"
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        navigate('/match-lineup');
                      }}
                    >
                      <FaCogs /> Match Lineup
                    </button>
                  </div>
                </div>

                {/* Add Player Modal */}
                {showAddPlayerModal && (
                  <div className="tm-modal-overlay">
                    <div className="tm-modal">
                      <div className="tm-modal-header">
                        <h2>Add New Player</h2>
                        <button
                          className="tm-modal-close"
                          onClick={() => setShowAddPlayerModal(false)}
                        >
                          ×
                        </button>
                      </div>
                      <form onSubmit={handleAddPlayer} className="tm-modal-form">
                        <div className="tm-form-grid">
                          <div className="tm-form-group">
                            <label>Name</label>
                            <input
                              type="text"
                              value={newPlayer.name}
                              onChange={(e) => setNewPlayer({ ...newPlayer, name: e.target.value })}
                              placeholder="Enter player name"
                              required
                            />
                          </div>
                          <div className="tm-form-group">
                            <label>Age</label>
                            <input
                              type="number"
                              value={newPlayer.age}
                              onChange={(e) => setNewPlayer({ ...newPlayer, age: e.target.value })}
                              placeholder="Enter age in years"
                              required
                            />
                          </div>
                          <div className="tm-form-group">
                            <label>Weight (kg)</label>
                            <input
                              type="number"
                              step="0.01"
                              value={newPlayer.weight}
                              onChange={(e) => setNewPlayer({ ...newPlayer, weight: e.target.value })}
                              placeholder="Enter weight"
                              required
                            />
                          </div>
                          <div className="tm-form-group">
                            <label>Height (cm)</label>
                            <input
                              type="number"
                              step="0.01"
                              value={newPlayer.height}
                              onChange={(e) => setNewPlayer({ ...newPlayer, height: e.target.value })}
                              placeholder="Enter height"
                              required
                            />
                          </div>
                          <div className="tm-form-group">
                            <label>Gender</label>
                            <select
                              value={newPlayer.gender}
                              onChange={(e) => setNewPlayer({ ...newPlayer, gender: e.target.value })}
                              required
                            >
                              <option value="M">Male</option>
                              <option value="F">Female</option>
                            </select>
                          </div>
                          <div className="tm-form-group">
                            <label>Position</label>
                            <select
                              value={newPlayer.position}
                              onChange={(e) => setNewPlayer({ ...newPlayer, position: e.target.value })}
                              required
                            >
                              <option value="">Select position</option>
                              <option value="Goalkeeper">Goalkeeper</option>
                              <option value="Defender">Defender</option>
                              <option value="Midfielder">Midfielder</option>
                              <option value="Forward">Forward</option>
                            </select>
                          </div>
                          <div className="tm-form-group">
                            <label>Jersey Number</label>
                            <input
                              type="number"
                              value={newPlayer.jerseyNumber}
                              onChange={(e) => setNewPlayer({ ...newPlayer, jerseyNumber: e.target.value })}
                              placeholder="Enter jersey number"
                              required
                            />
                          </div>
                          <div className="tm-form-group">
                            <label>Country</label>
                            <select
                              value={newPlayer.country}
                              onChange={(e) => setNewPlayer({ ...newPlayer, country: e.target.value })}
                              required
                            >
                              <option value="">Select country</option>
                              {countryOptions.map((country) => (
                                <option key={country} value={country}>{country}</option>
                              ))}
                            </select>
                          </div>
                          <div className="tm-form-group">
                            <label>Player Image</label>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => setNewPlayer({ ...newPlayer, image: e.target.files[0] })}
                              className="tm-file-input"
                            />
                          </div>
                        </div>
                        <div className="tm-modal-actions">
                          <button type="button" className="tm-modal-cancel" onClick={() => setShowAddPlayerModal(false)}>
                            Cancel
                          </button>
                          <button type="submit" className="tm-modal-submit">
                            Add Player
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}

                {/* Players List Modal */}
                {showPlayersListModal && (
                  <div className="tm-modal-overlay">
                    <div className="tm-modal tm-players-modal">
                      <div className="tm-modal-header">
                        <h2>Players List</h2>
                        <button
                          className="tm-modal-close"
                          onClick={() => setShowPlayersListModal(false)}
                        >
                          ×
                        </button>
                      </div>
                      <div className="tm-players-grid">
                        {players.length > 0 ? (
                          players.map((player) => (
                            <div key={player.id} className="tm-player-card">
                              <div className="tm-player-card-header">
                                <h3>{player.name}</h3>
                                <button
                                  className="tm-player-delete"
                                  onClick={() => handleDeletePlayer(player.id)}
                                  title="Delete Player"
                                >
                                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                                  </svg>
                                </button>
                              </div>
                              <div className="tm-player-details">
                                {player.image_path && (
                                  <div className="tm-player-image">
                                    <img
                                      src={`${api.defaults.baseURL.replace('/api', '')}/uploads/player_images/${player.image_path}`}
                                      alt={player.name}
                                      onError={(e) => {
                                        e.target.onerror = null;
                                        e.target.src = '/images/default_player.png';
                                      }}
                                    />
                                  </div>
                                )}
                                <div className="tm-player-stats">
                                  <div className="tm-player-stat">
                                    <span className="tm-stat-label">Age</span>
                                    <span className="tm-stat-value">{player.age} years</span>
                                  </div>
                                  <div className="tm-player-stat">
                                    <span className="tm-stat-label">Weight</span>
                                    <span className="tm-stat-value">{player.weight} kg</span>
                                  </div>
                                  <div className="tm-player-stat">
                                    <span className="tm-stat-label">Height</span>
                                    <span className="tm-stat-value">{player.height} cm</span>
                                  </div>
                                  <div className="tm-player-stat">
                                    <span className="tm-stat-label">Gender</span>
                                    <span className="tm-stat-value">{player.gender === 'M' ? 'Male' : 'Female'}</span>
                                  </div>
                                  <div className="tm-player-stat">
                                    <span className="tm-stat-label">Position</span>
                                    <span className="tm-stat-value">{player.position}</span>
                                  </div>
                                  <div className="tm-player-stat">
                                    <span className="tm-stat-label">Jersey #</span>
                                    <span className="tm-stat-value">{player.jersey_number}</span>
                                  </div>
                                  <div className="tm-player-stat">
                                    <span className="tm-stat-label">Country</span>
                                    <span className="tm-stat-value">{player.country}</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="tm-empty-state">
                            <div className="tm-empty-state-icon">
                              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                                <circle cx="9" cy="7" r="4" />
                                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                              </svg>
                            </div>
                            <div className="tm-empty-state-message">No Players Found</div>
                            <div className="tm-empty-state-submessage">Add new players to start tracking their performance</div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Custom Delete Confirmation Dialog */}
                {showDeleteConfirm && (
                  <div className="tm-confirm-dialog-overlay">
                    <div className="tm-confirm-dialog">
                      <div className="tm-confirm-dialog-title">Delete Player</div>
                      <div className="tm-confirm-dialog-message">
                        Are you sure you want to delete this player? This action cannot be undone.
                      </div>
                      <div className="tm-confirm-dialog-actions">
                        <button
                          className="tm-confirm-dialog-button cancel"
                          onClick={() => {
                            setShowDeleteConfirm(false);
                            setPlayerToDelete(null);
                          }}
                        >
                          Cancel
                        </button>
                        <button
                          className="tm-confirm-dialog-button confirm"
                          onClick={confirmDelete}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Success Notification */}
                {showNotification && (
                  <div className="tm-notification">
                    <div className="tm-notification-icon">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                    <div className="tm-notification-message">
                      {notificationMessage}
                    </div>
                  </div>
                )}

                {/* Date Picker Modal */}
                {showDateModal && (
                  <div className="tm-modal-overlay">
                    <div className="tm-modal">
                      <div className="tm-modal-header">
                        <h2>Select Report Date & Labels</h2>
                        <button className="tm-modal-close" onClick={() => setShowDateModal(false)}>×</button>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
                        <DatePicker
                          selected={selectedReportDate}
                          onChange={date => setSelectedReportDate(date)}
                          maxDate={new Date()}
                          dateFormat="ddMMMyyyy"
                          placeholderText="Select a date"
                          inline
                        />
                        {/* Training Label Dropdown removed as TM is not needed */}
                        {false && (
                          <select
                            value={selectedTrainingLabel}
                            onChange={e => setSelectedTrainingLabel(e.target.value)}
                            style={{ marginTop: 8, minWidth: 180 }}
                          >
                            <option value="">Select Training Label (TM)</option>
                            {tmDevices.map(device => (
                              <option key={device.device_id} value={device.device_id}>{device.device_id}</option>
                            ))}
                          </select>
                        )}
                        {/* Player Label Dropdown */}
                        <select
                          value={selectedPlayerLabel}
                          onChange={e => setSelectedPlayerLabel(e.target.value)}
                          style={{ marginTop: 8, minWidth: 180 }}
                        >
                          <option value="">Select Player Label (PM)</option>
                          {pmDevices.map(device => (
                            <option key={device.device_id} value={device.device_id}>{device.device_id}</option>
                          ))}
                        </select>
                        <button
                          className="tm-modal-submit"
                          style={{ marginTop: 16 }}
                          onClick={handleDateConfirm}
                          disabled={!selectedReportDate || !selectedPlayerLabel}
                        >
                          Generate Report
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="tm-footer">
                  {mqttBroker && <div className="tm-broker-info">MQTT Broker: {mqttBroker}</div>}
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </Layout>
  );
};

export default TestMode;