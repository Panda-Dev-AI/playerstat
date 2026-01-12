import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import '../styles/Subhost.css';
import api from '../services/api';
import mqtt from 'mqtt';

const Subhosts = () => {
  const navigate = useNavigate();
  const [subhosts, setSubhosts] = useState([]);
  const [tags, setTags] = useState([]); // PM devices
  const [trainingModules, setTrainingModules] = useState([]); // TM devices
  const [newNumber, setNewNumber] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
  const [deviceToDelete, setDeviceToDelete] = useState(null);
  const [recordingMode, setRecordingMode] = useState('playing'); // 'playing' or 'training'

  // NEW: PM modal state
  const [showPMModal, setShowPMModal] = useState(false);
  const [selectedSubhost, setSelectedSubhost] = useState(null);

  // Add MQTT state
  const [mqttClient, setMqttClient] = useState(null);
  const [mqttConnected, setMqttConnected] = useState(false);

  // Initialize MQTT connection
  useEffect(() => {
    const client = mqtt.connect('wss://test.mosquitto.org:8081', {
      clientId: 'subhost-management-' + Math.random().toString(16).substring(2, 8),
      clean: true,
      connectTimeout: 4000,
      reconnectPeriod: 1000,
    });

    client.on('connect', () => {
      console.log('✅ MQTT Connected for Subhost Management');
      setMqttConnected(true);
    });

    client.on('error', (err) => {
      console.error('❌ MQTT Error:', err);
      setMqttConnected(false);
    });

    client.on('close', () => {
      console.log('⚠️ MQTT Connection closed');
      setMqttConnected(false);
    });

    setMqttClient(client);

    // Cleanup on unmount
    return () => {
      if (client) {
        client.end();
      }
    };
  }, []);

  // Clear success message after 5 seconds
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => {
        setSuccessMessage('');
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  const fetchSubhosts = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/devices');
      const data = Array.isArray(res.data) ? res.data : (res.data?.devices || []);
      const sh = data.filter(d => d.device_type === 'SH');
      setSubhosts(sh);
      setError('');
    } catch (err) {
      console.error('Failed to fetch subhosts', err);
      setError('Failed to fetch subhosts');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTags = async () => {
    try {
      const res = await api.get('/devices');
      const data = Array.isArray(res.data) ? res.data : (res.data?.devices || []);
      const pmDevices = data.filter(d => d.device_type === 'PM');
      setTags(pmDevices);
    } catch (err) {
      console.error('Failed to fetch PM tags', err);
    }
  };

  const fetchTrainingModules = async () => {
    try {
      const res = await api.get('/devices');
      const data = Array.isArray(res.data) ? res.data : (res.data?.devices || []);
      const tmDevices = data.filter(d => d.device_type === 'TM');
      setTrainingModules(tmDevices);
    } catch (err) {
      console.error('Failed to fetch TM modules', err);
    }
  };

  useEffect(() => {
    fetchSubhosts();
    fetchTags();
    fetchTrainingModules();
  }, []);

  // Get PM devices that have TM paired with them
  const getPairedPMDevices = () => {
    return tags.filter(pm => {
      // Check if PM has a paired TM (either in paired_with field or find matching TM)
      if (pm.paired_with) {
        // Check if the paired TM exists in trainingModules
        return trainingModules.some(tm =>
          tm.device_id === pm.paired_with || tm.id.toString() === pm.paired_with.toString()
        );
      }
      return false;
    });
  };

  const addSubhost = async () => {
    if (!newNumber.match(/^[a-zA-Z0-9]{1,3}$/)) {
      setError('Enter 1-3 alphanumeric characters (e.g., 1, 01A, A12)');
      return;
    }
    const padded = newNumber.padStart(3, '0');
    const deviceId = `SH${padded}`;
    try {
      await api.post('/devices/add', { device_id: deviceId, device_type: 'SH' });
      setNewNumber('');
      setShowAddModal(false);
      setError('');
      setSuccessMessage(`Subhost ${deviceId} added successfully!`);
      fetchSubhosts();
    } catch (err) {
      console.error('Add subhost failed', err);
      setError(err.response?.data?.error || 'Failed to add subhost');
    }
  };

  const deleteSubhost = async (deviceId) => {
    try {
      await api.delete(`/devices/${deviceId}`);
      setSubhosts(prev => prev.filter(d => d.id !== deviceId));
      setSuccessMessage(`Subhost ${deviceToDelete?.device_id} deleted successfully!`);
    } catch (err) {
      console.error('Delete failed', err);
      setError('Failed to delete subhost');
    } finally {
      setShowDeleteConfirmModal(false);
      setDeviceToDelete(null);
    }
  };

  const toggleEnabled = async (device) => {
    try {
      const newVal = device.enabled ? 0 : 1;
      await api.put('/devices/enable', {
        device_id: device.device_id,
        device_type: device.device_type,
        enabled: newVal
      });
      setSubhosts(prev => prev.map(d => d.id === device.id ? { ...d, enabled: newVal } : d));
      setSuccessMessage(`Subhost ${device.device_id} ${newVal ? 'enabled' : 'disabled'} successfully!`);
    } catch (err) {
      console.error('Toggle enabled failed', err);
      setError('Failed to update subhost');
    }
  };

  // Generate MQTT message based on recording mode
  const generateMQTTMessage = () => {
    // Get all enabled subhosts
    const enabledSubhosts = subhosts.filter(subhost => subhost.enabled);

    if (enabledSubhosts.length === 0) {
      return '';
    }

    // Extract subhost IDs (remove 'SH' prefix)
    const subhostIds = enabledSubhosts.map(sh =>
      sh.device_id.replace('SH', '')
    ).join(', ');

    if (recordingMode === 'playing') {
      // Playing Time format: {SH04, SH7C}|{PM001, PM012, PM7CA}
      const pmIds = tags.map(pm => pm.device_id).join(', ');
      return `{${subhostIds}}|{${pmIds}}`;
    } else {
      // Training Time format: {SH04, SH7C}|{PM001: TM001, PM012: TM011, PM7CA: TM1CA}
      // Only include PM devices that have TM paired with them
      const pairedPMDevices = getPairedPMDevices();

      if (pairedPMDevices.length === 0) {
        return `{${subhostIds}}|{}`; // Empty PM list if no paired devices
      }

      const pmTmPairs = pairedPMDevices.map(pm => {
        // Find the paired TM for this PM
        const pairedTM = trainingModules.find(tm =>
          tm.device_id === pm.paired_with || tm.id.toString() === pm.paired_with.toString()
        );

        if (pairedTM) {
          return `${pm.device_id}: ${pairedTM.device_id}`;
        }
        return `${pm.device_id}: NOT_FOUND`;
      }).join(', ');

      return `{${subhostIds}}|{${pmTmPairs}}`;
    }
  };

  // UPDATED: MQTT toggleRecording function with dynamic message format
  const toggleRecording = () => {
    if (!mqttClient || !mqttConnected) {
      setError('MQTT not connected. Please check connection.');
      return;
    }

    // Get all enabled subhosts
    const enabledSubhosts = subhosts.filter(subhost => subhost.enabled);

    if (enabledSubhosts.length === 0) {
      setError('No enabled subhosts found. Enable at least one subhost to start recording.');
      return;
    }

    // For training mode, check if there are paired PM devices
    if (recordingMode === 'training') {
      const pairedPMDevices = getPairedPMDevices();
      if (pairedPMDevices.length === 0) {
        setError('No PM devices paired with TM modules found. Please pair PM with TM first.');
        return;
      }
    }

    // Generate the MQTT message
    const mqttMessage = generateMQTTMessage();

    if (mqttMessage === '') {
      setError('Failed to generate MQTT message');
      return;
    }

    if (!isRecording) {
      // Start recording - publish to mqtt_topic
      const topic = 'mqtt_topic';

      mqttClient.publish(topic, mqttMessage, { qos: 1 }, (err) => {
        if (err) {
          console.error('Failed to publish recording start:', err);
          setError('Failed to start recording');
        } else {
          console.log(`✅ Recording started: ${mqttMessage}`);
          setIsRecording(true);
          setSuccessMessage(`Recording started for ${enabledSubhosts.length} subhost(s) in ${recordingMode} mode!`);

          // Also subscribe to rawdata topics for each subhost
          enabledSubhosts.forEach(subhost => {
            const subTopic = `rawdata/${subhost.device_id}`;
            mqttClient.subscribe(subTopic, { qos: 1 }, (err) => {
              if (err) {
                console.error(`Failed to subscribe to ${subTopic}:`, err);
              } else {
                console.log(`✅ Subscribed to ${subTopic}`);
              }
            });
          });
        }
      });
    } else {
      // Stop recording - publish empty message or specific stop command
      const topic = 'mqtt_topic';
      const stopMessage = 'STOP';

      mqttClient.publish(topic, stopMessage, { qos: 1 }, (err) => {
        if (err) {
          console.error('Failed to publish recording stop:', err);
          setError('Failed to stop recording');
        } else {
          console.log('✅ Recording stopped');
          setIsRecording(false);
          setSuccessMessage(`Recording stopped for ${enabledSubhosts.length} subhost(s)!`);

          // Unsubscribe from rawdata topics
          enabledSubhosts.forEach(subhost => {
            const subTopic = `rawdata/${subhost.device_id}`;
            mqttClient.unsubscribe(subTopic, (err) => {
              if (err) {
                console.error(`Failed to unsubscribe from ${subTopic}:`, err);
              }
            });
          });
        }
      });
    }
  };

  // Function to open delete confirmation modal
  const openDeleteConfirmation = (device) => {
    setDeviceToDelete(device);
    setShowDeleteConfirmModal(true);
  };

  // Function to open modal and reset state
  const openAddModal = () => {
    setNewNumber('');
    setError('');
    setShowAddModal(true);
  };

  // Function to close modal
  const closeAddModal = () => {
    setShowAddModal(false);
    setNewNumber('');
    setError('');
  };

  // Listen for MQTT messages (for rawdata)
  useEffect(() => {
    if (mqttClient && mqttConnected) {
      const handleMessage = (topic, message) => {
        console.log(`📥 MQTT Message received on ${topic}:`, message.toString());
        // Handle incoming rawdata here if needed
      };

      mqttClient.on('message', handleMessage);

      return () => {
        mqttClient.removeListener('message', handleMessage);
      };
    }
  }, [mqttClient, mqttConnected]);

  // Get counts for display
  const pairedPMCount = getPairedPMDevices().length;
  const totalPMCount = tags.length;
  const totalTMCount = trainingModules.length;

  return (
    <Layout pageTitle="SUBHOST MANAGEMENT" pageSubtitle="Add / remove and enable/disable Subhosts">
      <div className="subhost-page" style={{ padding: 16 }}>
        {/* Show success message */}
        {successMessage && <div className="success-message">{successMessage}</div>}

        {/* MQTT Connection Status */}
        {/* <div style={{
          marginBottom: 12,
          padding: '8px 12px',
          backgroundColor: mqttConnected ? '#28a74520' : '#dc354520',
          border: `1px solid ${mqttConnected ? '#28a745' : '#dc3545'}`,
          borderRadius: '6px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <div style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            backgroundColor: mqttConnected ? '#28a745' : '#dc3545',
            animation: mqttConnected ? 'pulse 2s infinite' : 'none'
          }}></div>
          <span style={{
            fontSize: '14px',
            color: mqttConnected ? '#28a745' : '#dc3545',
            fontWeight: '500'
          }}>
            MQTT: {mqttConnected ? 'Connected' : 'Disconnected'}
          </span>
          {!mqttConnected && (
            <span style={{ fontSize: '12px', color: '#666', marginLeft: 'auto' }}>
              Recording controls disabled
            </span>
          )}
        </div> */}

        {/* Mode Selection and Controls */}
        <div className="mode-controls" style={{
          marginBottom: 12,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          {/* Left: Recording Mode Selection */}
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            {/* <div style={{ display: 'flex', gap: 8 }}>
              <button
                className={`mode-button ${recordingMode === 'playing' ? 'active' : ''}`}
                onClick={() => setRecordingMode('playing')}
                style={{
                  padding: '8px 16px',
                  backgroundColor: recordingMode === 'playing' ? '#007bff' : '#f8f9fa',
                  color: recordingMode === 'playing' ? 'white' : '#495057',
                  border: '1px solid #ced4da',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontWeight: recordingMode === 'playing' ? 'bold' : 'normal'
                }}
              >
                Playing Mode
              </button>
              <button
                className={`mode-button ${recordingMode === 'training' ? 'active' : ''}`}
                onClick={() => setRecordingMode('training')}
                style={{
                  padding: '8px 16px',
                  backgroundColor: recordingMode === 'training' ? '#007bff' : '#f8f9fa',
                  color: recordingMode === 'training' ? 'white' : '#495057',
                  border: '1px solid #ced4da',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontWeight: recordingMode === 'training' ? 'bold' : 'normal'
                }}
              >
                Training Mode
              </button>
            </div> */}

            {/* Recording Status Display */}
            {/* {isRecording && (
              <div style={{
                padding: '6px 12px',
                backgroundColor: '#ffeb3b20',
                border: '1px solid #ffc107',
                borderRadius: '4px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}>
                <div style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: '#ff9800',
                  animation: 'blink 1s infinite'
                }}></div>
                <span style={{ color: '#ff9800', fontWeight: '500' }}>
                  Recording in {recordingMode} mode
                </span>
              </div>
            )} */}
          </div>

          {/* Right: Recording Button and Device Management */}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {/* <button
              className="assign-button"
              onClick={toggleRecording}
              disabled={!mqttConnected || (recordingMode === 'training' && pairedPMCount === 0)}
              style={{
                backgroundColor: isRecording ? '#dc3545' : '#28a745',
                color: 'white',
                opacity: (!mqttConnected || (recordingMode === 'training' && pairedPMCount === 0)) ? 0.6 : 1,
                cursor: (!mqttConnected || (recordingMode === 'training' && pairedPMCount === 0)) ? 'not-allowed' : 'pointer',
                padding: '8px 16px',
                border: 'none',
                borderRadius: '4px',
                fontWeight: 'bold'
              }}
            >
              {isRecording ? 'Stop Recording' : 'Start Recording'}
              {!mqttConnected && ' (MQTT Offline)'}
              {recordingMode === 'training' && pairedPMCount === 0 && ' (No Paired PM)'}
            </button> */}

            <button className="back-button" onClick={() => navigate('/test-mode')}>
              Back
            </button>
            <button className="add-device-button" onClick={openAddModal}>
              Add Subhost
            </button>
          </div>
        </div>

        {/* Current MQTT Message Preview */}
        {/* <div style={{
          marginBottom: 12,
          padding: '12px',
          backgroundColor: '#f8f9fa',
          border: '1px solid #e9ecef',
          borderRadius: '6px',
          fontSize: '14px'
        }}>
          <div style={{ fontWeight: '500', marginBottom: '4px' }}>Current MQTT Message Format:</div>
          <div style={{
            fontFamily: 'monospace',
            backgroundColor: '#e9ecef',
            padding: '8px',
            borderRadius: '4px',
            wordBreak: 'break-all'
          }}>
            {generateMQTTMessage() || 'No enabled subhosts'}
          </div>
          <div style={{ fontSize: '12px', color: '#6c757d', marginTop: '4px' }}>
            Publishing to: <strong>mqtt_topic</strong> | Subscribing to: <strong>rawdata/+</strong>
            {recordingMode === 'training' && (
              <span style={{ marginLeft: '12px', color: pairedPMCount === 0 ? '#dc3545' : '#28a745' }}>
                <strong>Paired PM Devices: {pairedPMCount}</strong>
              </span>
            )}
          </div>
        </div> */}

        {error && <div className="dm-error" style={{ marginBottom: 12 }}>{error}</div>}

        {/* Subhosts Grid */}
        {isLoading ? (
          <div>Loading subhosts...</div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
            {subhosts.length === 0 && <div style={{ color: '#ccc' }}>No subhosts found</div>}
            {subhosts.map(device => (
              // UPDATED: make card show hand cursor and be keyboard-accessible
              <div
                key={device.id}
                className="device-card"
                role="button"
                tabIndex={0}
                aria-label={`Open PM list for ${device.device_id}`}
                onClick={() => { setSelectedSubhost(device); setShowPMModal(true); }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedSubhost(device);
                    setShowPMModal(true);
                  }
                }}
              >
                <div className="device-card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h3 style={{ margin: 0 }}>{device.device_id}</h3>
                    <span
                      style={{
                        fontSize: '12px',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        backgroundColor: device.enabled
                          ? 'rgba(255, 192, 0, 0.9)'
                          : '#dc3545',
                        color: 'rgb(47, 53, 118)',
                        fontWeight: 'bold'
                      }}
                    >
                      {device.enabled ? 'ENABLED' : 'DISABLED'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {/* Toggle Switch - stop propagation so card click doesn't fire */}
                    <div
                     className="toggle-switch"
                      onClick={(e) => { e.stopPropagation(); toggleEnabled(device); }}
                      style={{
                        cursor: 'pointer',
                        width: '32px',
                        height: '16px',
                        backgroundColor: device.enabled ? '#28a745' : '#ccc',
                        borderRadius: '10px',
                        position: 'relative',
                        transition: 'background-color 0.3s'
                      }}
                    >
                      <div
                        style={{
                          position: 'absolute',
                          top: '1px',
                          left: device.enabled ? '18px' : '1px',
                          width: '14px',
                          height: '14px',
                          backgroundColor: 'white',
                          borderRadius: '50%',
                          transition: 'left 0.3s',
                          boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                        }}
                      />
                    </div>

                    {/* Delete Button - stop propagation */}
                    <button
                      className="delete-button"
                      onClick={(e) => { e.stopPropagation(); openDeleteConfirmation(device); }}
                      title="Delete"
                      style={{ marginLeft: '4px', cursor: 'pointer' }}
                    >
                      <i className="fas fa-trash-alt"></i>
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: '14px', color: '#666', marginTop: '8px' }}>
                  <div>Status: <strong>{device.enabled ? 'Active' : 'Inactive'}</strong></div>
                  {device.paired_with && (
                    <div>Paired with: <strong>{device.paired_with}</strong></div>
                  )}
                </div>
                {isRecording && device.enabled && (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    marginTop: '12px',
                    padding: '6px 10px',
                    backgroundColor: '#ffeb3b20',
                    border: '1px solid #ffc107',
                    borderRadius: '4px',
                    fontSize: '13px'
                  }}>
                    <div style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      backgroundColor: '#ff9800',
                      animation: 'blink 1s infinite'
                    }}></div>
                    <span style={{ color: '#ff9800', fontWeight: '500' }}>Recording Active</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Device Count Summary */}
        {/* <div style={{
          marginTop: '20px',
          padding: '12px',
          backgroundColor: '#f8f9fa',
          border: '1px solid #e9ecef',
          borderRadius: '6px',
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '14px'
        }}>
          <div>
            <strong>Total Subhosts:</strong> {subhosts.length}
          </div>
          <div>
            <strong>Enabled Subhosts:</strong> {subhosts.filter(s => s.enabled).length}
          </div>
          <div>
            <strong>PM Tags:</strong> {totalPMCount}
            {recordingMode === 'training' && (
              <span style={{ marginLeft: '4px', color: '#28a745' }}>
                ({pairedPMCount} paired with TM)
              </span>
            )}
          </div>
          <div>
            <strong>TM Modules:</strong> {totalTMCount}
          </div>
        </div> */}

        {/* Add Device Modal */}
        {showAddModal && (
          <div className="modal-overlay">
            <div className="modal">
              <div className="modal-header">
                <h2>Add New Subhost</h2>
                <button
                  className="modal-close-button"
                  onClick={closeAddModal}
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
              {error && <div className="modal-error-message">{error}</div>}
              <label>Subhost ID</label>
              <div className="add-device-input-group">
                <div className="input-prefix">SH</div>
                <input
                  type="text"
                  placeholder="Enter number (e.g., 001)"
                  value={newNumber}
                  onChange={(e) => setNewNumber(e.target.value.replace(/[^a-zA-Z0-9]/g, ''))}
                  maxLength={3}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSubhost(); } }}
                />
              </div>
              <div className="modal-buttons">
                <button onClick={addSubhost}>Add Subhost</button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {showDeleteConfirmModal && deviceToDelete && (
          <div className="modal-overlay">
            <div className="delete-confirm-modal">
              <div className="modal-header">
                <h2>Confirm Deletion</h2>
                <button
                  className="modal-close-button"
                  onClick={() => {
                    setShowDeleteConfirmModal(false);
                    setDeviceToDelete(null);
                  }}
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
              <div className="delete-confirm-content">
                <div className="delete-warning-icon">
                  <i className="fas fa-exclamation-triangle"></i>
                </div>
                <p>Confirm deletion of device <span className="highlight">{deviceToDelete.device_id}</span>?</p>
                <p className="delete-warning"><strong>This action cannot be undone.</strong></p>
              </div>
              <div className="delete-confirm-buttons">
                <button
                  className="delete-confirm-button"
                  onClick={() => deleteSubhost(deviceToDelete.id)}
                >
                  Delete
                </button>
                <button
                  className="delete-cancel-button"
                  onClick={() => {
                    setShowDeleteConfirmModal(false);
                    setDeviceToDelete(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* NEW: PM List Modal (opens when clicking a subhost card) */}
        {showPMModal && selectedSubhost && (
          <div className="modal-overlay" onClick={() => { setShowPMModal(false); setSelectedSubhost(null); }}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>Player Modules (PM) — {selectedSubhost.device_id}</h2>
                <button className="modal-close-button" onClick={() => { setShowPMModal(false); setSelectedSubhost(null); }}>
                  <i className="fas fa-times"></i>
                </button>
              </div>

              <div style={{ padding: 8, maxHeight: '45vh', overflowY: 'auto' }}>
                {tags.length === 0 ? (
                  <div style={{ color: '#999', padding: 12 }}>No Player Modules available</div>
                ) : (
                  tags.map(pm => (
                    <div key={pm.id} style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                      <div style={{ fontWeight: 700, color: '#fff' }}>{pm.device_id}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default Subhosts;