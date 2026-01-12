import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { useNavigate } from 'react-router-dom';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import mqtt from 'mqtt';
import { FaCog } from 'react-icons/fa';
import { FaRegSquare, FaColumns, FaThLarge } from 'react-icons/fa';
import api, { getDevices } from '../services/api';

// Register ChartJS components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

// Helper function to get data from localStorage
const getStoredData = (deviceId) => {
  try {
    const storedData = localStorage.getItem(`accelerometerData_${deviceId}`);
    const storedTimestamps = localStorage.getItem(`timestamps_${deviceId}`);
    return {
      data: storedData ? JSON.parse(storedData) : { X: [], Y: [], Z: [] },
      timestamps: storedTimestamps ? JSON.parse(storedTimestamps) : []
    };
  } catch (error) {
    console.error('Error reading from localStorage:', error);
    return { data: { X: [], Y: [], Z: [] }, timestamps: [] };
  }
};

// Helper function to save data to localStorage
const saveData = (deviceId, data, timestamps) => {
  try {
    localStorage.setItem(`accelerometerData_${deviceId}`, JSON.stringify(data));
    localStorage.setItem(`timestamps_${deviceId}`, JSON.stringify(timestamps));
  } catch (error) {
    console.error('Error saving to localStorage:', error);
  }
};

// Helper function to get data from localStorage (all topics)
const getStoredSensorHistory = (deviceId) => {
  try {
    const stored = localStorage.getItem(`sensorHistory_${deviceId}`);
    return stored ? JSON.parse(stored) : null;
  } catch (error) {
    console.error('Error reading sensor history from localStorage:', error);
    return null;
  }
};

// Helper function to save all sensor data to localStorage
const saveSensorHistory = (deviceId, history) => {
  try {
    localStorage.setItem(`sensorHistory_${deviceId}`, JSON.stringify(history));
  } catch (error) {
    console.error('Error saving sensor history to localStorage:', error);
  }
};

// --- Health metric options for single selection ---
const HEALTH_METRICS = [
  { key: 'none', label: 'None', axisLabel: '', color: '' },
  { key: 'bpm', label: 'Heart Rate (BPM)', axisLabel: 'Heart Rate (BPM)', color: 'rgb(255, 0, 255)' }, // Pink
  { key: 'spo2', label: 'SpO2 (%)', axisLabel: 'SpO2 (%)', color: 'rgb(0, 200, 83)' } // Green
];

// --- Environmental metric options for single selection ---
const ENV_METRICS = [
  { key: 'none', label: 'None', axisLabel: '', color: '' },
  { key: 'envTemp', label: 'Temp (°C)', axisLabel: 'Env Temp (°C)', color: 'rgb(255, 215, 0)' }, // Gold
  { key: 'pressure', label: 'Pressure (hPa)', axisLabel: 'Pressure (hPa)', color: 'rgb(0, 188, 212)' } // Cyan
];

// --- Sensor topic definitions ---
const SENSOR_GROUPS = [
  {
    label: 'Accelerometer',
    axisId: 'y-acc',
    axisLabel: 'Acceleration (g)',
    position: 'left',
    color: 'rgb(255, 99, 132)',
    topics: [
      { key: 'accX', label: 'Accelerometer X' },
      { key: 'accY', label: 'Accelerometer Y' },
      { key: 'accZ', label: 'Accelerometer Z' },
    ]
  },
  {
    label: 'Gyroscope',
    axisId: 'y-gyro',
    axisLabel: 'Gyroscope (°/s)',
    position: 'left',
    color: 'rgb(54, 162, 235)',
    topics: [
      { key: 'gyroX', label: 'Gyroscope X' },
      { key: 'gyroY', label: 'Gyroscope Y' },
      { key: 'gyroZ', label: 'Gyroscope Z' },
    ]
  },
  {
    label: 'Magnetometer',
    axisId: 'y-mag',
    axisLabel: 'Magnetometer (µT)',
    position: 'left',
    color: 'rgb(75, 192, 192)',
    topics: [
      { key: 'magX', label: 'Magnetometer X' },
      { key: 'magY', label: 'Magnetometer Y' },
      { key: 'magZ', label: 'Magnetometer Z' },
    ]
  },
  {
    label: 'Health',
    axisId: 'y-health',
    axisLabel: '', // Will be set dynamically
    position: 'right',
    color: '', // Will be set dynamically
    topics: [] // No topics here, handled separately
  },
  {
    label: 'Environmental',
    axisId: 'y-env',
    axisLabel: '', // Will be set dynamically
    position: 'right',
    color: '', // Will be set dynamically
    topics: [] // No topics here, handled separately
  },
  {
    label: 'LPS Anchors',
    axisId: 'y-lps',
    axisLabel: 'LPS Anchor Distance (m)',
    position: 'left',
    color: 'rgb(255, 159, 64)',
    topics: [
      { key: 'lps1', label: 'LPS Anchor 1 (m)' },
      { key: 'lps2', label: 'LPS Anchor 2 (m)' },
      { key: 'lps3', label: 'LPS Anchor 3 (m)' },
      { key: 'lps4', label: 'LPS Anchor 4 (m)' },
    ]
  }
];
const ALL_TOPIC_KEYS = SENSOR_GROUPS.flatMap(g => g.topics.map(t => t.key));

// --- Motion group options for single selection ---
const MOTION_GROUPS = [
  { key: 'acc', label: 'Accelerometer', axes: ['accX', 'accY', 'accZ'], colors: ['rgb(255, 99, 132)', 'rgb(255, 159, 64)', 'rgb(54, 162, 235)'] }, // Red, Orange, Blue
  { key: 'gyro', label: 'Gyroscope', axes: ['gyroX', 'gyroY', 'gyroZ'], colors: ['rgb(75, 192, 192)', 'rgb(153, 102, 255)', 'rgb(201, 203, 207)'] }, // Teal, Purple, Grey
  { key: 'mag', label: 'Magnetometer', axes: ['magX', 'magY', 'magZ'], colors: ['rgb(255, 205, 86)', 'rgb(255, 99, 255)', 'rgb(99, 255, 132)'] }, // Yellow, Pink, Light Green
  { key: 'lps', label: 'LPS Anchors', axes: ['lps1', 'lps2', 'lps3', 'lps4'], colors: ['rgb(255, 206, 86)', 'rgb(54, 162, 235)', 'rgb(255, 99, 132)', 'rgb(75, 192, 192)'] } // Gold, Blue, Red, Teal
];

// --- In DEFAULT_VISIBLE_TOPICS, add group toggles ---
const DEFAULT_VISIBLE_TOPICS = {
  acc: true, gyro: false, mag: false, lps: false,
  accX: true, accY: true, accZ: true,
  gyroX: false, gyroY: false, gyroZ: false,
  magX: false, magY: false, magZ: false,
  lps1: false, lps2: false, lps3: false, lps4: false,
  bpm: true, spo2: false, // Only one true at a time
  envTemp: true, pressure: false, // Only one true at a time
};

const Graph = () => {
  const [selectedDevice1, setSelectedDevice1] = useState('PM001');
  const [selectedDevice2, setSelectedDevice2] = useState('PM002');
  const [selectedDevice3, setSelectedDevice3] = useState('PM003');
  const [selectedDevice4, setSelectedDevice4] = useState('PM004');
  const navigate = useNavigate();
  const [mqttClient, setMqttClient] = useState(null);
  const [deviceStatus, setDeviceStatus] = useState(() => {
    const status = {};
    for (let i = 1; i <= 11; i++) {
      status[`TM${i.toString().padStart(3, '0')}`] = false;
      status[`PM${i.toString().padStart(3, '0')}`] = false;
    }
    return status;
  });
  const MAX_DATA_POINTS = 1200; // Maximum number of data points to show
  const [showSettings, setShowSettings] = useState(false);
  const [visibleTopics, setVisibleTopics] = useState(DEFAULT_VISIBLE_TOPICS);
  const [selectedHealth, setSelectedHealth] = useState('bpm');
  const [selectedEnv, setSelectedEnv] = useState('envTemp');
  const [selectedMotion, setSelectedMotion] = useState('acc');
  const [graphCount, setGraphCount] = useState(4); // Number of graphs to display
  const [deviceList, setDeviceList] = useState([]);

  // Initialize state with stored data for all four devices
  const { data: storedData1, timestamps: storedTimestamps1 } = getStoredData(selectedDevice1);
  const { data: storedData2, timestamps: storedTimestamps2 } = getStoredData(selectedDevice2);
  const { data: storedData3, timestamps: storedTimestamps3 } = getStoredData(selectedDevice3);
  const { data: storedData4, timestamps: storedTimestamps4 } = getStoredData(selectedDevice4);

  // State for storing historical data for all four devices
  const [sensorData1, setSensorData1] = useState({ accelerometer: storedData1 });
  const [sensorData2, setSensorData2] = useState({ accelerometer: storedData2 });
  const [sensorData3, setSensorData3] = useState({ accelerometer: storedData3 });
  const [sensorData4, setSensorData4] = useState({ accelerometer: storedData4 });

  // State for timestamps for all four devices
  const [timestamps1, setTimestamps1] = useState(storedTimestamps1);
  const [timestamps2, setTimestamps2] = useState(storedTimestamps2);
  const [timestamps3, setTimestamps3] = useState(storedTimestamps3);
  const [timestamps4, setTimestamps4] = useState(storedTimestamps4);

  // --- Store historical data for all topics for all four devices ---
  const getEmptySensorHistory = () => {
    const arr = [];
    return {
      accX: arr.slice(), accY: arr.slice(), accZ: arr.slice(),
      gyroX: arr.slice(), gyroY: arr.slice(), gyroZ: arr.slice(),
      magX: arr.slice(), magY: arr.slice(), magZ: arr.slice(),
      bpm: arr.slice(), spo2: arr.slice(),
      envTemp: arr.slice(), pressure: arr.slice(),
      lps1: arr.slice(), lps2: arr.slice(), lps3: arr.slice(), lps4: arr.slice(),
      timestamps: arr.slice()
    };
  };
  const [sensorHistory1, setSensorHistory1] = useState(() => getStoredSensorHistory(selectedDevice1) || getEmptySensorHistory());
  const [sensorHistory2, setSensorHistory2] = useState(() => getStoredSensorHistory(selectedDevice2) || getEmptySensorHistory());
  const [sensorHistory3, setSensorHistory3] = useState(() => getStoredSensorHistory(selectedDevice3) || getEmptySensorHistory());
  const [sensorHistory4, setSensorHistory4] = useState(() => getStoredSensorHistory(selectedDevice4) || getEmptySensorHistory());

  // Add useEffect hooks to update sensorHistory when selectedDevice changes
  useEffect(() => {
    setSensorHistory1(getStoredSensorHistory(selectedDevice1) || getEmptySensorHistory());
  }, [selectedDevice1]);
  useEffect(() => {
    setSensorHistory2(getStoredSensorHistory(selectedDevice2) || getEmptySensorHistory());
  }, [selectedDevice2]);
  useEffect(() => {
    setSensorHistory3(getStoredSensorHistory(selectedDevice3) || getEmptySensorHistory());
  }, [selectedDevice3]);
  useEffect(() => {
    setSensorHistory4(getStoredSensorHistory(selectedDevice4) || getEmptySensorHistory());
  }, [selectedDevice4]);

  // Function to trim arrays to max length
  const trimArrays = (arr1, arr2, arr3, timestamps) => {
    if (arr1.length > MAX_DATA_POINTS) {
      return {
        X: arr1.slice(-MAX_DATA_POINTS),
        Y: arr2.slice(-MAX_DATA_POINTS),
        Z: arr3.slice(-MAX_DATA_POINTS),
        timestamps: timestamps.slice(-MAX_DATA_POINTS)
      };
    }
    return { X: arr1, Y: arr2, Z: arr3, timestamps };
  };

  // Function to clear all data for a specific device
  const clearData = (deviceId) => {
    const empty = getEmptySensorHistory();
    if (deviceId === selectedDevice1) {
      setSensorHistory1(empty);
      saveSensorHistory(selectedDevice1, empty);
    } else if (deviceId === selectedDevice2) {
      setSensorHistory2(empty);
      saveSensorHistory(selectedDevice2, empty);
    } else if (deviceId === selectedDevice3) {
      setSensorHistory3(empty);
      saveSensorHistory(selectedDevice3, empty);
    } else if (deviceId === selectedDevice4) {
      setSensorHistory4(empty);
      saveSensorHistory(selectedDevice4, empty);
    }
  };

  // Update stored data when devices change
  useEffect(() => {
    const { data: data1, timestamps: timestamps1 } = getStoredData(selectedDevice1);
    const { data: data2, timestamps: timestamps2 } = getStoredData(selectedDevice2);
    const { data: data3, timestamps: timestamps3 } = getStoredData(selectedDevice3);
    const { data: data4, timestamps: timestamps4 } = getStoredData(selectedDevice4);
    setSensorData1({ accelerometer: data1 });
    setSensorData2({ accelerometer: data2 });
    setSensorData3({ accelerometer: data3 });
    setSensorData4({ accelerometer: data4 });
    setTimestamps1(timestamps1);
    setTimestamps2(timestamps2);
    setTimestamps3(timestamps3);
    setTimestamps4(timestamps4);
  }, [selectedDevice1, selectedDevice2, selectedDevice3, selectedDevice4]);

  // MQTT Configuration
  const MQTT_CLIENT_ID = 'graph-dashboard-' + Math.random().toString(16).substring(2, 8);
  const MQTT_TOPICS = [
    '+/acc',
    '+/gyro',
    '+/magno',
    '+/bpm',
    '+/spo2',
    '+/ambient',
    '+/lps',
    '+/unitStatus'
  ];

  // --- MQTT handler: store all topics ---
  useEffect(() => {
    const currentHost = window.location.hostname;
    const mqttUrl = `mqtt://${currentHost}:8083`;
    const client = mqtt.connect(mqttUrl, {
      clientId: MQTT_CLIENT_ID,
      clean: true,
      connectTimeout: 4000,
      reconnectPeriod: 1000
    });
    client.on('connect', () => {
      MQTT_TOPICS.forEach(topic => {
        client.subscribe(topic.replace('+', selectedDevice1), () => { });
        client.subscribe(topic.replace('+', selectedDevice2), () => { });
        client.subscribe(topic.replace('+', selectedDevice3), () => { });
        client.subscribe(topic.replace('+', selectedDevice4), () => { });
      });
    });
    client.on('message', (topic, message) => {
      const topicParts = topic.split('/');
      const deviceId = topicParts[0];
      const sensorType = topicParts[1];
      if (![selectedDevice1, selectedDevice2, selectedDevice3, selectedDevice4].includes(deviceId)) return;
      const updateHistory = (setHistory, deviceId) => {
        const now = new Date().toLocaleTimeString();
        setHistory(prevHistory => {
          let newHist = { ...prevHistory };
          switch (sensorType) {
            case 'acc': {
              const [x, y, z] = message.toString().split('/').map(Number);
              newHist.accX = [...prevHistory.accX, x].slice(-MAX_DATA_POINTS);
              newHist.accY = [...prevHistory.accY, y].slice(-MAX_DATA_POINTS);
              newHist.accZ = [...prevHistory.accZ, z].slice(-MAX_DATA_POINTS);
              newHist.timestamps = [...prevHistory.timestamps, now].slice(-MAX_DATA_POINTS);
              break;
            }
            case 'gyro': {
              const [x, y, z] = message.toString().split('/').map(Number);
              newHist.gyroX = [...prevHistory.gyroX, x].slice(-MAX_DATA_POINTS);
              newHist.gyroY = [...prevHistory.gyroY, y].slice(-MAX_DATA_POINTS);
              newHist.gyroZ = [...prevHistory.gyroZ, z].slice(-MAX_DATA_POINTS);
              newHist.timestamps = [...prevHistory.timestamps, now].slice(-MAX_DATA_POINTS);
              break;
            }
            case 'magno': {
              const [x, y, z] = message.toString().split('/').map(Number);
              newHist.magX = [...prevHistory.magX, x].slice(-MAX_DATA_POINTS);
              newHist.magY = [...prevHistory.magY, y].slice(-MAX_DATA_POINTS);
              newHist.magZ = [...prevHistory.magZ, z].slice(-MAX_DATA_POINTS);
              newHist.timestamps = [...prevHistory.timestamps, now].slice(-MAX_DATA_POINTS);
              break;
            }
            case 'bpm': {
              const v = Number(message.toString());
              newHist.bpm = [...prevHistory.bpm, v].slice(-MAX_DATA_POINTS);
              newHist.timestamps = [...prevHistory.timestamps, now].slice(-MAX_DATA_POINTS);
              break;
            }
            case 'spo2': {
              const v = Number(message.toString());
              newHist.spo2 = [...prevHistory.spo2, v].slice(-MAX_DATA_POINTS);
              newHist.timestamps = [...prevHistory.timestamps, now].slice(-MAX_DATA_POINTS);
              break;
            }
            case 'ambient': {
              const [temp, pressure, humidity] = message.toString().split('/').map(Number);
              newHist.envTemp = [...prevHistory.envTemp, temp].slice(-MAX_DATA_POINTS);
              newHist.pressure = [...prevHistory.pressure, pressure].slice(-MAX_DATA_POINTS);
              newHist.timestamps = [...prevHistory.timestamps, now].slice(-MAX_DATA_POINTS);
              break;
            }
            case 'lps': {
              const [a1, a2, a3, a4] = message.toString().split('/').map(Number);
              newHist.lps1 = [...prevHistory.lps1, a1].slice(-MAX_DATA_POINTS);
              newHist.lps2 = [...prevHistory.lps2, a2].slice(-MAX_DATA_POINTS);
              newHist.lps3 = [...prevHistory.lps3, a3].slice(-MAX_DATA_POINTS);
              newHist.lps4 = [...prevHistory.lps4, a4].slice(-MAX_DATA_POINTS);
              newHist.timestamps = [...prevHistory.timestamps, now].slice(-MAX_DATA_POINTS);
              break;
            }
            default:
              break;
          }
          saveSensorHistory(deviceId, newHist);
          return newHist;
        });
      };
      if (deviceId === selectedDevice1) { updateHistory(setSensorHistory1, selectedDevice1); }
      if (deviceId === selectedDevice2) { updateHistory(setSensorHistory2, selectedDevice2); }
      if (deviceId === selectedDevice3) { updateHistory(setSensorHistory3, selectedDevice3); }
      if (deviceId === selectedDevice4) { updateHistory(setSensorHistory4, selectedDevice4); }
      if (sensorType === 'unitStatus') {
        const status = message.toString().trim();
        const isOnline = status === '1';
        setDeviceStatus(prev => ({ ...prev, [deviceId]: isOnline }));
      }
    });
    setMqttClient(client);
    return () => {
      if (client) {
        MQTT_TOPICS.forEach(topic => client.unsubscribe(topic.replace('+', selectedDevice1)));
        MQTT_TOPICS.forEach(topic => client.unsubscribe(topic.replace('+', selectedDevice2)));
        MQTT_TOPICS.forEach(topic => client.unsubscribe(topic.replace('+', selectedDevice3)));
        MQTT_TOPICS.forEach(topic => client.unsubscribe(topic.replace('+', selectedDevice4)));
        client.end();
      }
    };
    // eslint-disable-next-line
  }, [selectedDevice1, selectedDevice2, selectedDevice3, selectedDevice4]);

  // Fetch device list on mount
  useEffect(() => {
    getDevices().then(list => {
      setDeviceList(list);
      // Only set initial selection if all selectedDeviceN are still the PM defaults
      if (
        selectedDevice1 === 'PM001' &&
        selectedDevice2 === 'PM002' &&
        selectedDevice3 === 'PM003' &&
        selectedDevice4 === 'PM004'
      ) {
        const pmDevices = list.filter(d => d.device_id.startsWith('PM'));
        if (pmDevices.length > 0) setSelectedDevice1(pmDevices[0].device_id);
        if (pmDevices.length > 1) setSelectedDevice2(pmDevices[1].device_id);
        if (pmDevices.length > 2) setSelectedDevice3(pmDevices[2].device_id);
        if (pmDevices.length > 3) setSelectedDevice4(pmDevices[3].device_id);
      }
    }).catch(() => setDeviceList([]));
  }, []);

  // --- Settings Modal ---
  const handleSelectAll = (checked) => {
    const newTopics = { ...visibleTopics };
    // Set all group toggles and their axes
    ['acc', 'gyro', 'mag', 'lps'].forEach(groupKey => {
      newTopics[groupKey] = checked;
    });
    MOTION_GROUPS.forEach(group => {
      group.axes.forEach(axis => { newTopics[axis] = checked; });
    });
    // Set all other topics (except health/env, which are handled separately)
    Object.keys(newTopics).forEach(k => {
      if (!['acc', 'gyro', 'mag', 'lps', 'bpm', 'spo2', 'envTemp', 'pressure'].includes(k)) {
        newTopics[k] = checked;
      }
    });
    setVisibleTopics(newTopics);
    // For health/env, if selecting all, pick defaults; if unselecting, set to none
    if (checked) {
      setSelectedHealth('bpm');
      setSelectedEnv('envTemp');
    } else {
      setSelectedHealth('none');
      setSelectedEnv('none');
    }
  };
  const allSelected = ALL_TOPIC_KEYS.every(k => visibleTopics[k]);
  const someSelected = ALL_TOPIC_KEYS.some(k => visibleTopics[k]);

  const MAX_VISIBLE_POINTS = 40;
  const getVisibleData = (history) => {
    const visibleTimestamps = history.timestamps.slice(-MAX_VISIBLE_POINTS);
    const getSliced = arr => arr.slice(-MAX_VISIBLE_POINTS);
    return { visibleTimestamps, getSliced };
  };

  // --- Chart Data Construction ---
  const getDatasets = (history, colorOffset = 0) => {
    const { getSliced } = getVisibleData(history);
    let datasets = [];
    SENSOR_GROUPS.forEach((group, gIdx) => {
      if (group.label === 'Health') {
        if (selectedHealth !== 'none') {
          const metric = HEALTH_METRICS.find(m => m.key === selectedHealth);
          if (visibleTopics[metric.key]) {
            datasets.push({
              label: metric.label,
              data: getSliced(history[metric.key]),
              borderColor: metric.color,
              backgroundColor: metric.color.replace('rgb', 'rgba').replace(')', ',0.1)'),
              borderWidth: 2,
              fill: false,
              pointRadius: 0,
              pointHoverRadius: 4,
              yAxisID: group.axisId
            });
          }
        }
      } else if (group.label === 'Environmental') {
        if (selectedEnv !== 'none') {
          const metric = ENV_METRICS.find(m => m.key === selectedEnv);
          if (visibleTopics[metric.key]) {
            datasets.push({
              label: metric.label,
              data: getSliced(history[metric.key]),
              borderColor: metric.color,
              backgroundColor: metric.color.replace('rgb', 'rgba').replace(')', ',0.1)'),
              borderWidth: 2,
              fill: false,
              pointRadius: 0,
              pointHoverRadius: 4,
              yAxisID: group.axisId
            });
          }
        }
      } else {
        group.topics.forEach((topic, tIdx) => {
          if (visibleTopics[topic.key]) {
            // Find the color for this axis from MOTION_GROUPS if available
            let axisColor = group.color;
            const motionGroup = MOTION_GROUPS.find(mg => mg.label === group.label);
            if (motionGroup && motionGroup.colors && motionGroup.axes) {
              const axisIdx = motionGroup.axes.indexOf(topic.key);
              if (axisIdx !== -1) {
                axisColor = motionGroup.colors[axisIdx];
              }
            }
            datasets.push({
              label: topic.label,
              data: getSliced(history[topic.key]),
              borderColor: axisColor,
              backgroundColor: axisColor.replace('rgb', 'rgba').replace(')', ',0.1)'),
              borderWidth: 2,
              fill: false,
              pointRadius: 0,
              pointHoverRadius: 4,
              yAxisID: group.axisId
            });
          }
        });
      }
    });
    return datasets;
  };
  const getYAxes = () => {
    let axes = {};
    SENSOR_GROUPS.forEach(group => {
      if (group.label === 'Health') {
        if (selectedHealth !== 'none') {
          const metric = HEALTH_METRICS.find(m => m.key === selectedHealth);
          if (visibleTopics[metric.key]) {
            axes[group.axisId] = {
              type: 'linear',
              display: true,
              position: group.position,
              title: { display: true, text: metric.axisLabel, color: metric.color, font: { size: 12, weight: 'bold' } },
              grid: { color: 'rgba(255,255,255,0.1)', drawBorder: false },
              ticks: { color: metric.color, font: { size: 11 } },
            };
          }
        }
      } else if (group.label === 'Environmental') {
        if (selectedEnv !== 'none') {
          const metric = ENV_METRICS.find(m => m.key === selectedEnv);
          if (visibleTopics[metric.key]) {
            axes[group.axisId] = {
              type: 'linear',
              display: true,
              position: group.position,
              title: { display: true, text: metric.axisLabel, color: metric.color, font: { size: 12, weight: 'bold' } },
              grid: { color: 'rgba(255,255,255,0.1)', drawBorder: false },
              ticks: { color: metric.color, font: { size: 11 } },
            };
          }
        }
      } else {
        if (group.topics.some(topic => visibleTopics[topic.key])) {
          axes[group.axisId] = {
            type: 'linear',
            display: true,
            position: group.position,
            title: { display: true, text: group.axisLabel, color: group.color, font: { size: 12, weight: 'bold' } },
            grid: { color: 'rgba(255,255,255,0.1)', drawBorder: false },
            ticks: { color: group.color, font: { size: 11 } },
          };
        }
      }
    });
    return axes;
  };
  const chartData1 = (() => {
    const { visibleTimestamps } = getVisibleData(sensorHistory1);
    return {
      labels: visibleTimestamps,
      datasets: getDatasets(sensorHistory1, 0)
    };
  })();
  const chartData2 = (() => {
    const { visibleTimestamps } = getVisibleData(sensorHistory2);
    return {
      labels: visibleTimestamps,
      datasets: getDatasets(sensorHistory2, 1)
    };
  })();
  const chartData3 = (() => {
    const { visibleTimestamps } = getVisibleData(sensorHistory3);
    return {
      labels: visibleTimestamps,
      datasets: getDatasets(sensorHistory3, 2)
    };
  })();
  const chartData4 = (() => {
    const { visibleTimestamps } = getVisibleData(sensorHistory4);
    return {
      labels: visibleTimestamps,
      datasets: getDatasets(sensorHistory4, 3)
    };
  })();
  const chartOptions = {
    responsive: true,
    animation: { duration: 0 },
    scales: {
      ...getYAxes(),
      x: {
        title: { display: true, text: 'Time', color: 'rgba(255,255,255,0.7)', font: { size: 12, weight: '500' } },
        grid: { color: 'rgba(255,255,255,0.1)', drawBorder: false },
        ticks: { color: 'rgba(255,255,255,0.7)', font: { size: 11 }, maxRotation: 45, minRotation: 45 }
      }
    },
    plugins: {
      legend: {
        display: true,
        position: 'top',
        labels: {
          color: 'rgba(255,255,255,0.9)',
          font: { size: 13, weight: 'bold' },
          boxWidth: 18,
          boxHeight: 12,
          padding: 16
        }
      },
      tooltip: {
        backgroundColor: 'rgba(26,33,66,0.9)',
        titleColor: 'rgba(255,255,255,0.9)',
        bodyColor: 'rgba(255,255,255,0.7)',
        borderColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1,
        padding: 12,
        cornerRadius: 8,
        displayColors: true,
        usePointStyle: true,
        callbacks: {
          label: function (context) {
            return `${context.dataset.label}: ${context.parsed.y}`;
          }
        }
      }
    },
    interaction: { intersect: false, mode: 'index' },
    elements: { line: { tension: 0.4, borderWidth: 2 }, point: { radius: 0, hitRadius: 10, hoverRadius: 0, hoverBorderWidth: 0 } }
  };

  // Ensure unique device selection when increasing graphCount
  useEffect(() => {
    // Helper to find the next available device not in the selected list
    const getNextAvailable = (used) => {
      for (let i = 1; i <= 11; i++) {
        const id = `PM${i.toString().padStart(3, '0')}`;
        if (!used.includes(id)) return id;
      }
      return 'PM001';
    };
    // When graphCount increases, ensure all selected devices are unique
    let used = [selectedDevice1];
    let newDevice2 = selectedDevice2;
    let newDevice3 = selectedDevice3;
    let newDevice4 = selectedDevice4;
    if (graphCount >= 2) {
      if (used.includes(selectedDevice2)) {
        newDevice2 = getNextAvailable(used);
      }
      used.push(newDevice2);
    }
    if (graphCount >= 3) {
      if (used.includes(selectedDevice3)) {
        newDevice3 = getNextAvailable(used);
      }
      used.push(newDevice3);
    }
    if (graphCount >= 4) {
      if (used.includes(selectedDevice4)) {
        newDevice4 = getNextAvailable(used);
      }
    }
    // Only update if changed
    if (graphCount >= 2 && newDevice2 !== selectedDevice2) setSelectedDevice2(newDevice2);
    if (graphCount >= 3 && newDevice3 !== selectedDevice3) setSelectedDevice3(newDevice3);
    if (graphCount >= 4 && newDevice4 !== selectedDevice4) setSelectedDevice4(newDevice4);
  }, [graphCount]);

  return (
    <Layout
      pageTitle={
        <div className="tm-heading-container">
          <div className="tm-heading-wrapper">
            <span>Data Visualization</span>
          </div>
          <div className="tm-heading-wrapper" style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="tm-device-selector" style={{ display: 'flex', gap: '10px' }}>
              {graphCount >= 1 && (
                <select
                  value={selectedDevice1}
                  onChange={(e) => setSelectedDevice1(e.target.value)}
                  className="tm-device-select"
                >
                  {deviceList.filter(device => device.device_id.startsWith('PM')).map(device => {
                    let disabled = false;
                    if (graphCount >= 2 && device.device_id === selectedDevice2) disabled = true;
                    return (
                      <option
                        key={device.device_id}
                        value={device.device_id}
                        disabled={disabled}
                      >
                        {device.device_id}
                      </option>
                    );
                  })}
                </select>
              )}
              {graphCount >= 2 && (
                <select
                  value={selectedDevice2}
                  onChange={(e) => setSelectedDevice2(e.target.value)}
                  className="tm-device-select"
                >
                  {deviceList.filter(device => device.device_id.startsWith('PM')).map(device => {
                    let disabled = false;
                    if (device.device_id === selectedDevice1 || device.device_id === selectedDevice3 || device.device_id === selectedDevice4) disabled = true;
                    return (
                      <option
                        key={device.device_id}
                        value={device.device_id}
                        disabled={disabled}
                      >
                        {device.device_id}
                      </option>
                    );
                  })}
                </select>
              )}
              {graphCount >= 3 && (
                <select
                  value={selectedDevice3}
                  onChange={(e) => setSelectedDevice3(e.target.value)}
                  className="tm-device-select"
                >
                  {deviceList.filter(device => device.device_id.startsWith('PM')).map(device => {
                    let disabled = false;
                    if (device.device_id === selectedDevice1 || device.device_id === selectedDevice2 || device.device_id === selectedDevice4) disabled = true;
                    return (
                      <option
                        key={device.device_id}
                        value={device.device_id}
                        disabled={disabled}
                      >
                        {device.device_id}
                      </option>
                    );
                  })}
                </select>
              )}
              {graphCount >= 4 && (
                <select
                  value={selectedDevice4}
                  onChange={(e) => setSelectedDevice4(e.target.value)}
                  className="tm-device-select"
                >
                  {deviceList.filter(device => device.device_id.startsWith('PM')).map(device => {
                    let disabled = false;
                    if (device.device_id === selectedDevice1 || device.device_id === selectedDevice2 || device.device_id === selectedDevice3) disabled = true;
                    return (
                      <option
                        key={device.device_id}
                        value={device.device_id}
                        disabled={disabled}
                      >
                        {device.device_id}
                      </option>
                    );
                  })}
                </select>
              )}
            </div>
            <div className="tm-button-group">
              <button className="tm-track-buttons" onClick={() => setShowSettings(true)} title="Graph Settings" style={{ marginLeft: 0 }}>
                <FaCog size={18} />
              </button>
              <button
                className="tm-track-buttons"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: 0 }}
                onClick={() => {
                  setGraphCount(prev => prev === 1 ? 2 : prev === 2 ? 4 : 1);
                }}
                title="Toggle graph layout"
              >
                {graphCount === 1 && <FaRegSquare size={18} />}
                {graphCount === 2 && <FaColumns size={18} />}
                {graphCount === 4 && <FaThLarge size={18} />}
              </button>
              <button
                className="tm-track-buttons"
                onClick={() => {
                  if (graphCount >= 1) clearData(selectedDevice1);
                  if (graphCount >= 2) clearData(selectedDevice2);
                  if (graphCount >= 3) clearData(selectedDevice3);
                  if (graphCount >= 4) clearData(selectedDevice4);
                }}
                style={{ backgroundColor: '#dc2626' }}
              >
                Clear All Devices
              </button>
            </div>
          </div>
        </div>
      }
      pageSubtitle=""
    >
      {showSettings && (
        <div className="tm-modal-overlay">
          <div className="tm-modal" style={{ minWidth: 340, maxWidth: 420 }}>
            <div className="tm-modal-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ fontSize: 20, margin: 0, color: '#fff' }}>Graph Settings</h2>
              <button className="tm-modal-close" onClick={() => setShowSettings(false)}>
                ×
              </button>
            </div>
            <div style={{ margin: '16px 0', maxHeight: 350, overflowY: 'auto' }}>
              <div style={{ marginBottom: 10 }}>
                <div style={{ fontWeight: 600, marginBottom: 4, color: '#fff' }}>Motion Group</div>
                {MOTION_GROUPS.map(group => (
                  <label key={group.key} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2, fontWeight: 500, color: '#fff' }}>
                    <input
                      type="radio"
                      name="motion-group"
                      checked={selectedMotion === group.key}
                      onChange={() => {
                        setSelectedMotion(group.key);
                        setVisibleTopics(v => {
                          const update = { ...v };
                          MOTION_GROUPS.forEach(g => {
                            update[g.key] = false;
                            g.axes.forEach(axis => { update[axis] = false; });
                          });
                          update[group.key] = true;
                          group.axes.forEach(axis => { update[axis] = true; });
                          return update;
                        });
                      }}
                    />
                    {group.label}
                  </label>
                ))}
              </div>
              <div style={{ marginBottom: 10 }}>
                <div style={{ fontWeight: 600, marginBottom: 4, color: '#fff' }}>Health</div>
                <div style={{ display: 'flex', flexDirection: 'row', gap: 16 }}>
                  {HEALTH_METRICS.map(metric => (
                    <label key={metric.key} style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 400, color: '#fff' }}>
                      <input
                        type="radio"
                        name="health-metric"
                        checked={selectedHealth === metric.key}
                        onChange={() => {
                          setSelectedHealth(metric.key);
                          setVisibleTopics(v => ({ ...v, bpm: false, spo2: false, ...(metric.key !== 'none' ? { [metric.key]: true } : {}) }));
                        }}
                      />
                      {metric.label}
                    </label>
                  ))}
                </div>
              </div>
              <div style={{ marginBottom: 10 }}>
                <div style={{ fontWeight: 600, marginBottom: 4, color: '#fff' }}>Environmental</div>
                <div style={{ display: 'flex', flexDirection: 'row', gap: 16 }}>
                  {ENV_METRICS.map(metric => (
                    <label key={metric.key} style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 400, color: '#fff' }}>
                      <input
                        type="radio"
                        name="env-metric"
                        checked={selectedEnv === metric.key}
                        onChange={() => {
                          setSelectedEnv(metric.key);
                          setVisibleTopics(v => ({ ...v, envTemp: false, pressure: false, ...(metric.key !== 'none' ? { [metric.key]: true } : {}) }));
                        }}
                      />
                      {metric.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <div className="tm-modal-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="tm-modal-cancel" onClick={() => setShowSettings(false)}>
                Cancel
              </button>
              <button className="tm-modal-submit" onClick={() => setShowSettings(false)}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}
      <style>{`
        @media (max-width: 1800px) {
          .tm-graph-container {
            flex: 1 1 100% !important;
            max-width: 100% !important;
          }
        }
      `}</style>
      <div style={{
        padding: '20px 0px 20px 0px',
        width: '100%',
        maxWidth: '100%',
        overflow: 'hidden',
        display: 'flex',
        flexWrap: 'wrap',
        gap: '20px',
        justifyContent: 'space-between',
      }}>
        {/* Pair each sensor history with its selected device for correct mapping */}
        {[
          { history: sensorHistory1, deviceId: selectedDevice1, type: 'PM' },
          { history: sensorHistory2, deviceId: selectedDevice2, type: 'PM' },
          { history: sensorHistory3, deviceId: selectedDevice3, type: 'PM' },
          { history: sensorHistory4, deviceId: selectedDevice4, type: 'PM' },
        ].slice(0, graphCount).map(({ history, deviceId, type }, idx) => {
          // Determine if there are any devices for this dropdown
          const availableDevices = deviceList.filter(d => d.device_id.startsWith(type));
          const noDevice = !deviceId || availableDevices.length === 0;
          return (
            <div key={idx}
              className="tm-graph-container"
              style={{
                flex: graphCount === 1 ? '1 1 100%' : '1 1 48%',
                maxWidth: graphCount === 1 ? '100%' : '48%',
                minWidth: '300px',
                backgroundColor: 'rgba(26, 33, 66, 0.8)',
                backdropFilter: 'blur(30px)',
                filter: 'brightness(1.15)',
                borderRadius: '12px',
                padding: '20px',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
                height: '50vh',
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              {/* Device header */}
              <div style={{ fontWeight: 600, fontSize: 18, color: '#fff', marginBottom: 10, letterSpacing: 1 }}>
                Device: {availableDevices.some(d => d.device_id === deviceId) ? deviceId : 'No device'}
              </div>
              <div style={{
                flex: 1,
                width: '100%',
                height: '100%',
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                {noDevice ? (
                  <div style={{ color: '#fff', fontSize: 20, opacity: 0.7 }}>No data</div>
                ) : (
                  <Line
                    options={{
                      ...chartOptions,
                      maintainAspectRatio: false,
                      responsive: true
                    }}
                    data={(() => {
                      const { visibleTimestamps } = getVisibleData(history);
                      return {
                        labels: visibleTimestamps,
                        datasets: getDatasets(history, idx)
                      };
                    })()}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Layout>
  );
};

export default Graph; 