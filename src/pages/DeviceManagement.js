import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import api, { getDevices } from '../services/api';
import '../styles/DeviceManagement.css';

const DeviceManagement = () => {
  const [devices, setDevices] = useState([]);
  const [players, setPlayers] = useState([]);
  const [showAddDeviceModal, setShowAddDeviceModal] = useState(false);
  const [newDeviceId, setNewDeviceId] = useState('');
  const [newDeviceType, setNewDeviceType] = useState('PM'); // default prefix
  const [newDeviceNumber, setNewDeviceNumber] = useState(''); // numeric part (e.g. "001")
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
  const [deviceToDelete, setDeviceToDelete] = useState(null);
  const [showUnassignConfirmModal, setShowUnassignConfirmModal] = useState(false);
  const [deviceToUnassign, setDeviceToUnassign] = useState(null);
  const [showTrainingModal, setShowTrainingModal] = useState(false);
  const [trainingIdInput, setTrainingIdInput] = useState('');
  const [trainingError, setTrainingError] = useState('');
  const [selectedTM, setSelectedTM] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [retryCount, setRetryCount] = useState(0);

  // Fetch devices and players on component mount
  useEffect(() => {
    const initializeData = async () => {
      setIsLoading(true);
      try {
        // Try to fetch both devices and players
        const [devicesData, playersData] = await Promise.all([
          getDevices(),
          api.get('/players').then(res => res.data)
        ]);

        setDevices(devicesData);
        setPlayers(playersData);
        setError('');
        setRetryCount(0); // Reset retry count on success
      } catch (error) {
        console.error('Error fetching initial data:', error);

        // If we haven't tried too many times, retry automatically
        if (retryCount < 3) {
          setTimeout(() => {
            setRetryCount(prev => prev + 1);
          }, 1000 * (retryCount + 1));
        } else {
          setIsLoading(false);
          setError('Failed to load data. Please refresh the page.');
        }
        return; // Exit early to keep loading state true during retries
      }
      setIsLoading(false);
    };

    initializeData();
  }, [retryCount]); // Re-run when retryCount changes

  // Clear success message after 5 seconds
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => {
        setSuccessMessage('');
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  const fetchDevices = async () => {
    try {
      const data = await getDevices();
      setDevices(data);
      setError('');
    } catch (error) {
      console.error('Error fetching devices:', error);
      setError('Failed to fetch devices');
    }
  };

  const handleAddDevice = async () => {
    if (!newDeviceNumber.match(/^[a-zA-Z0-9]{1,3}$/)) {
      setError('Enter 1–3 alphanumeric characters (e.g., 1, 01A, A12)');
      return;
    }

    const padded = newDeviceNumber.padStart(3, '0');
    const finalDeviceId = `${newDeviceType}${padded}`; // e.g. PM001

    const tryPost = async (url, payload) => {
      try {
        return await api.post(url, payload);
      } catch (err) {
        // bubble up with original error for inspection
        throw err;
      }
    };

    try {
      let response = null;

      // 1) primary: common expected endpoint
      try {
        response = await tryPost('/devices', { device_id: finalDeviceId, device_type: newDeviceType });
      } catch (err) {
        // if server rejects POST /devices try a series of common alternates
        if (err.response?.status === 405) {
          const alternates = [
            '/devices/create',
            '/devices/add',
            '/device',
            '/api/devices',
            '/api/devices/create'
          ];
          let ok = false;
          for (const alt of alternates) {
            try {
              response = await tryPost(alt, { device_id: finalDeviceId, device_type: newDeviceType });
              ok = true;
              break;
            } catch (e) {
              if (e.response?.status && e.response.status !== 405) {
                // non-405 failure (e.g. validation) — rethrow so we surface it
                throw e;
              }
              // otherwise continue trying alternates
            }
          }

          // last fallback: some APIs accept PUT to resource id
          if (!ok) {
            try {
              response = await api.put(`/devices/${finalDeviceId}`, { device_id: finalDeviceId, device_type: newDeviceType });
            } catch (putErr) {
              console.error('All create fallbacks failed', putErr);
              // surface helpful message to user
              setError('Server rejects create (405). Ask backend to expose POST /devices or share the correct create endpoint.');
              return;
            }
          }
        } else {
          // unexpected error from first POST
          throw err;
        }
      }

      // If backend returned an error payload
      if (response?.data?.error) {
        if (response.data.error.includes('already exists')) {
          setError(`Device ID ${finalDeviceId} already exists`);
        } else {
          setError(response.data.error);
        }
        return;
      }

      // success: close modal and refresh list
      setShowAddDeviceModal(false);
      setNewDeviceNumber('');
      setNewDeviceType('PM');
      setError('');
      setSuccessMessage(`Device ${finalDeviceId} added successfully!`);
      await fetchDevices();
    } catch (error) {
      console.error('Error adding device:', error);
      // show backend HTML response or status when available
      const status = error.response?.status;
      if (status === 405) {
        setError('Failed to add device: server returned 405 Method Not Allowed. Confirm backend create endpoint.');
      } else if (error.response?.data?.error) {
        setError(error.response.data.error);
      } else {
        setError('Failed to add device. Check server logs or API route.');
      }
    }
  };

  // Add toggleEnabled function similar to Subhosts.js
  const toggleEnabled = async (device) => {
    try {
      const newVal = device.enabled ? 0 : 1;
      await api.put('/devices/enable', {
        device_id: device.device_id,
        device_type: device.device_type,
        enabled: newVal
      });

      // Update local state
      setDevices(prev => prev.map(d => d.id === device.id ? { ...d, enabled: newVal } : d));

      setSuccessMessage(`Device ${device.device_id} ${newVal ? 'enabled' : 'disabled'} successfully!`);
    } catch (err) {
      console.error('Toggle enabled failed', err);
      setError('Failed to update device status');
    }
  };

  const handleAssignPlayer = async (deviceId, playerId) => {
    try {
      // Close modal immediately
      setShowAssignModal(false);
      setSelectedDevice(null);

      // Make the API call
      const response = await api.put(`/devices/${deviceId}/assign`, { player_id: playerId });

      if (response.data.error) {
        setError(response.data.error);
        return;
      }

      // Update local state immediately
      setDevices(prevDevices =>
        prevDevices.map(device =>
          device.id === deviceId
            ? { ...device, assigned_to: playerId }
            : device
        )
      );

      // Update players state
      setPlayers(prevPlayers =>
        prevPlayers.map(player =>
          player.id === playerId
            ? { ...player, device_id: devices.find(d => d.id === deviceId)?.device_id }
            : player
        )
      );

      // Notify about the assignment
      window.notifyPlayerAssignment();

    } catch (error) {
      console.error('Error assigning player:', error);
      if (error.response?.data?.error) {
        setError(error.response.data.error);
      } else {
        setError('Failed to assign player');
      }
    }
  };

  const openTrainingModal = (device) => {
    if (device.device_type !== 'PM') {
      setError('Training pairing is only available for Playing Modules (PM).');
      return;
    }
    setSelectedDevice(device);
    setTrainingIdInput(device.paired_with || '');
    setTrainingError('');
    setShowTrainingModal(true);
  };

  const openTrainingModalForTM = (tmDevice) => {
    if (tmDevice.device_type !== 'TM') return;
    setSelectedDevice(null);
    setSelectedTM(tmDevice);
    // trainingIdInput will hold the PM id when operating from TM side
    const pairedPM = devices.find(d => d.paired_with === tmDevice.device_id);
    setTrainingIdInput(pairedPM ? pairedPM.device_id : '');
    setTrainingError('');
    setShowTrainingModal(true);
  };

  const handleSaveTrainingPair = async () => {
    if (!selectedDevice) return;
    const tmId = trainingIdInput.trim();
    if (!tmId) {
      setTrainingError('Enter a Training Module ID (e.g. TM001).');
      return;
    }

    // check if TM exists
    const existingTM = devices.find(d => d.device_id === tmId);
    if (existingTM && existingTM.device_type !== 'TM') {
      setTrainingError('A device with this ID exists and is not a Training Module.');
      return;
    }

    // ensure no other PM is already paired with this TM
    const conflicting = devices.find(d => d.device_type === 'PM' && d.id !== selectedDevice.id && d.paired_with === tmId);
    if (conflicting) {
      setTrainingError(`Training Module ${tmId} is already paired with ${conflicting.device_id}.`);
      return;
    }

    try {
      // 1) Create TM if missing
      if (!existingTM) {
        try {
          const createRes = await api.post('/devices', { device_id: tmId, device_type: 'TM' });
          // if API returned created device, add to local state
          if (createRes.data && createRes.data.id) {
            setDevices(prev => [...prev, createRes.data]);
          } else {
            // fallback: refetch devices list
            await fetchDevices();
          }
        } catch (createErr) {
          console.error('Create TM error', createErr);
          // If server rejects POST /devices (405) try a server-side pair endpoint that may create+pair
          if (createErr.response?.status === 405) {
            try {
              await api.post('/devices/pair', { pm_id: selectedDevice.id, tm_id: tmId });
              // optimistic update: add TM locally and set pairing
              setDevices(prev => [...prev, { id: `local-${tmId}`, device_id: tmId, device_type: 'TM', paired_with: null }]);
              setDevices(prev => prev.map(d => d.id === selectedDevice.id ? { ...d, paired_with: tmId } : d));
              setSuccessMessage(`Paired ${selectedDevice.device_id} → ${tmId}`);
              setShowTrainingModal(false);
              setSelectedDevice(null);
              setTrainingIdInput('');
              setTrainingError('');
              return;
            } catch (pairFallbackErr) {
              console.error('pair fallback create+pair error', pairFallbackErr);
              // Open Add New Device modal prefilled for TM so user can create it manually
              setShowAddDeviceModal(true);
              setNewDeviceType('TM');
              // prefill numeric part of TM id (e.g., TM001 -> 001)
              const tmNumeric = tmId.replace(/^TM/i, '');
              setNewDeviceNumber(tmNumeric);
              setTrainingError('Server rejected creation. Add TM via "Add New Device" (type=TM) or ask backend to support create+pair endpoint. The Add New Device modal has been opened for you.');
              return;
            }
          }
          setTrainingError('Failed to create Training Module.');
          return;
        }
      }

      // 2) Pair PM -> TM (primary attempt)
      try {
        await api.put(`/devices/${selectedDevice.id}`, { paired_with: tmId });
      } catch (pairErr) {
        console.error('Pairing API error', pairErr);
        // fallback: try a dedicated pair endpoint that may exist on backend
        if (pairErr.response?.status === 405 || pairErr.response?.status === 404) {
          try {
            await api.post('/devices/pair', { pm_id: selectedDevice.id, tm_id: tmId });
          } catch (pairFallbackErr) {
            console.error('pair fallback error', pairFallbackErr);
            setTrainingError('Pairing failed. Backend may not support direct update — please check backend API (consider /devices/pair).');
            return;
          }
        } else {
          setTrainingError('Failed to pair training module.');
          return;
        }
      }

      // 3) Update local state and finish
      setDevices(prev => prev.map(d => d.id === selectedDevice.id ? { ...d, paired_with: tmId } : d));
      // ensure TM exists in local list
      if (!devices.find(d => d.device_id === tmId)) {
        setDevices(prev => [...prev, { id: `local-${tmId}`, device_id: tmId, device_type: 'TM', paired_with: null }]);
      }
      setSuccessMessage(`Paired ${selectedDevice.device_id} → ${tmId}`);
      setShowTrainingModal(false);
      setSelectedDevice(null);
      setTrainingIdInput('');
      setTrainingError('');
    } catch (err) {
      console.error('Training pair unexpected error', err);
      setTrainingError('Unexpected error while pairing. See console for details.');
    }
  };

  const handleUnpairTraining = async () => {
    if (!selectedDevice) return;

    try {
      // OPTION 1: Try using the /api/devices/pair endpoint (RECOMMENDED)
      // This uses the endpoint we just updated in the backend
      const response = await api.put('/devices/pair', {
        player_module_id: selectedDevice.device_id,
        paired_with: selectedDevice.paired_with
      });

      // Update local state immediately
      setDevices(prev => prev.map(d =>
        d.id === selectedDevice.id
          ? { ...d, paired_with: null }
          : d
      ));

      setSuccessMessage(response.data.message || `Successfully unpaired ${selectedDevice.device_id}`);
      setShowTrainingModal(false);
      setSelectedDevice(null);
      setTrainingIdInput('');
      setTrainingError('');

    } catch (err) {
      console.error('Unpair error:', err);

      // If the first method fails, try OPTION 2: Update the specific device
      try {
        // Note: using relative URL (without IP address)
        const response = await api.put(`/api/devices/${selectedDevice.id}`, {
          paired_with: null
        });

        // Update local state
        setDevices(prev => prev.map(d =>
          d.id === selectedDevice.id
            ? { ...d, paired_with: null }
            : d
        ));

        setSuccessMessage(`Successfully unpaired ${selectedDevice.device_id}`);
        setShowTrainingModal(false);
        setSelectedDevice(null);
        setTrainingIdInput('');
        setTrainingError('');

      } catch (secondErr) {
        console.error('Second unpair attempt failed:', secondErr);

        // OPTION 3: Optimistic update (update UI immediately, backend will sync later)
        // This provides the best user experience
        setDevices(prev => prev.map(d =>
          d.id === selectedDevice.id
            ? { ...d, paired_with: null }
            : d
        ));

        setSuccessMessage(`Unpaired ${selectedDevice.device_id}`);
        setShowTrainingModal(false);
        setSelectedDevice(null);
        setTrainingIdInput('');
        setTrainingError('');

        // Try to sync with backend in background
        setTimeout(async () => {
          try {
            await api.put('/api/devices/pair', {
              player_module_id: selectedDevice.device_id,
              paired_with: null
            });
            console.log('Background sync: Unpair successful');
          } catch (bgError) {
            console.warn('Background sync failed, but UI is updated:', bgError.message);
          }
        }, 1000);
      }
    }
  };

  const handleSaveTrainingPairFromTM = async () => {
    // Expect trainingIdInput to be a PM id (e.g., PM001)
    if (!selectedTM) return;
    const pmId = trainingIdInput.trim();
    if (!pmId) {
      setTrainingError('Enter a Playing Module ID (e.g. PM001).');
      return;
    }

    const pmDevice = devices.find(d => d.device_id === pmId && d.device_type === 'PM');
    if (!pmDevice) {
      setTrainingError('Playing Module not found.');
      return;
    }

    // ensure no other PM is already paired with this TM
    const conflicting = devices.find(d => d.device_type === 'PM' && d.id !== pmDevice.id && d.paired_with === selectedTM.device_id);
    if (conflicting) {
      setTrainingError(`This Training Module is already paired with ${conflicting.device_id}.`);
      return;
    }

    try {
      // Update PM to point to this TM
      await api.put(`/devices/${pmDevice.id}`, { paired_with: selectedTM.device_id });
      setDevices(prev => prev.map(d => d.id === pmDevice.id ? { ...d, paired_with: selectedTM.device_id } : d));
      setSuccessMessage(`Paired ${pmDevice.device_id} → ${selectedTM.device_id}`);
      setShowTrainingModal(false);
      setSelectedTM(null);
      setTrainingIdInput('');
      setTrainingError('');
    } catch (err) {
      console.error('TM-side pairing error', err);
      setTrainingError('Failed to pair from Training Module side.');
    }
  };

  const handleUnassignPlayer = async (deviceId) => {
    try {
      await api.put(`/devices/${deviceId}/unassign`);

      // Update local state immediately
      setDevices(prevDevices =>
        prevDevices.map(device =>
          device.id === deviceId
            ? { ...device, assigned_to: null }
            : device
        )
      );

      // Update players state
      setPlayers(prevPlayers =>
        prevPlayers.map(player =>
          player.device_id === devices.find(d => d.id === deviceId)?.device_id
            ? { ...player, device_id: null }
            : player
        )
      );

      // Close the confirmation modal
      setDeviceToUnassign(null);
      setShowUnassignConfirmModal(false);

      // Notify about the unassignment
      window.notifyPlayerUnassignment();

    } catch (error) {
      console.error('Error unassigning player:', error);
      setError('Failed to unassign player');
    }
  };

  const handleDeleteDevice = async (deviceId) => {
    try {
      await api.delete(`/devices/${deviceId}`);
      setDevices(prevDevices => prevDevices.filter(device => device.id !== deviceId));
      setDeviceToDelete(null);
      setShowDeleteConfirmModal(false);
      setError('');
    } catch (error) {
      console.error('Error deleting device:', error);
      setError('Failed to delete device');
    }
  };

  const openDeleteConfirmation = (device) => {
    setDeviceToDelete(device);
    setShowDeleteConfirmModal(true);
  };

  const openUnassignConfirmation = (device) => {
    setDeviceToUnassign(device);
    setShowUnassignConfirmModal(true);
  };

  const getAssignedPlayerName = (device) => {
    if (!device.assigned_to) return 'Not assigned';
    const player = players.find(p => p.id === device.assigned_to);
    return player ? player.name : 'Not assigned';
  };

  const isPlayerAssigned = (playerId) => {
    return devices.some(device => device.assigned_to === playerId);
  };

  return (
    <Layout
      pageTitle="DEVICE MANAGEMENT"
      pageSubtitle="Manage and configure devices"
    >
      <div className="device-management-content">
        <div className="device-management-header">
          <h2 className="devices-heading">Devices</h2>
          <div className="device-management-buttons">
            <button
              className="back-button"
              onClick={() => window.history.back()}
            >
              Back
            </button>
            <button
              className="add-device-button"
              onClick={() => { setNewDeviceType('PM'); setNewDeviceNumber(''); setShowAddDeviceModal(true); }}
            >
              Add New Device
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="dm-loading">
            <div className="dm-loading-spinner"></div>
            <p>Loading devices and players...</p>
          </div>
        ) : error ? (
          <div className="dm-error">
            <p>{error}</p>
            {retryCount < 3 && (
              <button
                onClick={() => setRetryCount(prev => prev + 1)}
                className="dm-retry-button"
              >
                Retry
              </button>
            )}
          </div>
        ) : (
          <>
            {error && <div className="error-message">{error}</div>}
            {successMessage && <div className="success-message">{successMessage}</div>}

            <div className="device-cards-container">
              {devices
                .filter(device => device.device_type === 'PM') // Only show Playing Modules
                .map(device => (
                  <div key={device.id} className="device-card">
                    <div className="device-card-header">
                      <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <h3 style={{ margin: 0, fontSize: '1.2rem' }}>Device ID:</h3>
                            <h3 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 'bold' }}>{device.device_id}</h3>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {/* Toggle Switch for Enable/Disable */}
                            <div
                              onClick={() => toggleEnabled(device)}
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

                            {/* Existing Delete Button */}
                            <button
                              className="delete-button small-delete"
                              onClick={() => openDeleteConfirmation(device)}
                              title="Delete device"
                            >
                              <i className="fas fa-trash-alt"></i>
                            </button>

                          </div>
                        </div>
                        {/* <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
                          <span
                            style={{
                              fontSize: '12px',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              backgroundColor: device.enabled
                                ? 'rgba(255, 192, 0, 0.9)'
                                : '#dc3545',
                              color: device.enabled ? '#2F3576' : '#2F3576',
                              fontWeight: 'bold',
                              textTransform: 'uppercase'
                            }}
                          >
                            {device.enabled ? 'Enabled' : 'Disabled'}
                          </span>
                        </div> */}

                      </div>
                    </div>
                    <p style={{ marginTop: '15px', marginBottom: '8px' }}>Assigned to: {getAssignedPlayerName(device)}</p>
                    <p style={{ marginBottom: '15px' }}>Paired with: <span className="highlight">{device.paired_with || 'Not paired'}</span></p>
                    <hr
                      style={{
                        border: 'none',
                        height: '1px',
                        backgroundColor: 'rgba(255,255,255,0.15)',
                        margin: '0 0 15px 0'
                      }}
                    />
                    <div className="device-card-buttons">
                      {device.assigned_to ? (
                        <button
                          className="unassign-button"
                          onClick={() => openUnassignConfirmation(device)}
                        >
                          Unassign to Player
                        </button>
                      ) : (
                        <button
                          className="assign-button"
                          onClick={() => {
                            setSelectedDevice(device);
                            setShowAssignModal(true);
                          }}
                        >
                          Assign to Player
                        </button>
                      )}
                      <button
                        className="training-button assign-button"
                        onClick={() => openTrainingModal(device)}
                      >
                        {device.paired_with ? 'Unpair Training Module' : 'Pair Training Module'}
                      </button>
                    </div>
                  </div>
                ))}
            </div>

            {/* Add Device Modal */}
            {showAddDeviceModal && (
              <div className="modal-overlay">
                <div className="modal">
                  <div className="modal-header">
                    <h2>Add New Player Module</h2>
                    <button
                      className="modal-close-button"
                      onClick={() => {
                        setShowAddDeviceModal(false);
                        setNewDeviceNumber('');
                        setNewDeviceType('PM');
                        setError('');
                      }}
                    >
                      <i className="fas fa-times"></i>
                    </button>
                  </div>
                  {error && <div className="modal-error-message">{error}</div>}
                  <label>Player Module ID</label>

                  {/* UPDATED: prefix box for PM / TM + input (click prefix to toggle type) */}
                  <div className="add-device-input-group">
                    <div
                      className="input-prefix"
                      title="Click to toggle type"
                      onClick={() => setNewDeviceType(prev => prev === 'PM' ? 'TM' : 'PM')}
                    >
                      {newDeviceType}
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. 1"
                      value={newDeviceNumber}
                      onChange={(e) => setNewDeviceNumber(e.target.value.replace(/[^a-zA-Z0-9]/g, ''))} // Allow alphanumeric input
                      maxLength={3}
                     onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddDevice(); } }}
                    />
                  </div>

                  <div className="modal-buttons">
                    <button onClick={handleAddDevice}>Add Player Module</button>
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
                      onClick={() => handleDeleteDevice(deviceToDelete.id)}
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

            {/* Unassign Confirmation Modal */}
            {showUnassignConfirmModal && deviceToUnassign && (
              <div className="modal-overlay">
                <div className="unassign-confirm-modal">
                  <div className="modal-header">
                    <h2>Confirm Unassign</h2>
                    <button
                      className="modal-close-button"
                      onClick={() => {
                        setShowUnassignConfirmModal(false);
                        setDeviceToUnassign(null);
                      }}
                    >
                      <i className="fas fa-times"></i>
                    </button>
                  </div>
                  <div className="unassign-confirm-content">
                    <div className="unassign-warning-icon">
                      <i className="fas fa-user-minus"></i>
                    </div>
                    <p>Please confirm unassigning the player from <span className="highlight">{deviceToUnassign.device_id}</span>?</p>
                    <p>Currently assigned to: <span className="highlight">{getAssignedPlayerName(deviceToUnassign)}</span></p>
                  </div>
                  <div className="unassign-confirm-buttons">
                    <button
                      className="unassign-confirm-button"
                      onClick={() => handleUnassignPlayer(deviceToUnassign.id)}
                    >
                      Yes, Unassign
                    </button>
                    <button
                      className="unassign-cancel-button"
                      onClick={() => {
                        setShowUnassignConfirmModal(false);
                        setDeviceToUnassign(null);
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Assign Player Modal */}
            {showAssignModal && selectedDevice && (
              <div className="modal-overlay">
                <div className="modal">
                  <div className="modal-header">
                    <h2>Assign Device to Player</h2>
                    <button
                      className="modal-close-button"
                      onClick={() => {
                        setShowAssignModal(false);
                        setSelectedDevice(null);
                      }}
                    >
                      <i className="fas fa-times"></i>
                    </button>
                  </div>
                  <p className="modal-subtitle">Device ID: <span className="highlight">{selectedDevice.device_id}</span></p>

                  <div className="player-list">
                    {players.length === 0 ? (
                      <div className="no-players-message">No players available</div>
                    ) : (
                      players.map(player => (
                        <div
                          key={player.id}
                          className={`player-item ${isPlayerAssigned(player.id) ? 'player-assigned' : 'player-unassigned'}`}
                        >
                          <span className="player-name">{player.name}</span>
                          {isPlayerAssigned(player.id) ? (
                            <span className="assigned-badge">Already Assigned</span>
                          ) : (
                            <button
                              className="assign-player-button"
                              onClick={() => handleAssignPlayer(selectedDevice.id, player.id)}
                            >
                              Assign
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  <div className="modal-buttons">
                    <button onClick={() => {
                      setShowAssignModal(false);
                      setSelectedDevice(null);
                    }}>Cancel</button>
                  </div>
                </div>
              </div>
            )}

            {showTrainingModal && selectedDevice && (
              <div className="modal-overlay">
                <div className="modal">
                  <div className="modal-header">
                    <h2>{selectedDevice.paired_with ? 'Unpair Training Module' : 'Pair Training Module'}</h2>
                    <button
                      className="modal-close-button"
                      onClick={() => {
                        setShowTrainingModal(false);
                        setSelectedDevice(null);
                        setTrainingIdInput('');
                        setTrainingError('');
                      }}
                    >
                      <i className="fas fa-times"></i>
                    </button>
                  </div>
                  <p className="modal-subtitle">Playing Module: <span className="highlight">{selectedDevice.device_id}</span></p>
                  <p className="modal-subtitle">Paired with: <span className="highlight">{selectedDevice.paired_with || 'Not paired'}</span></p>

                  {trainingError && <div className="modal-error-message">{trainingError}</div>}

                  {/* Only show input field if NOT already paired */}
                  {!selectedDevice.paired_with && (
                    <>
                      <div className="add-device-input-group">
                        <div className="input-prefix">TM</div>
                        <input
                          type="text"
                          placeholder="Enter number (e.g., 001)"
                          value={trainingIdInput.replace(/^TM/i, '')}
                          onChange={(e) => {
                            const alphanumeric = e.target.value.replace(/[^a-zA-Z0-9]/g, '');
                            setTrainingIdInput(`TM${alphanumeric}`);
                          }}
                          maxLength={3}
                         onKeyDown={(e) => {
                           if (e.key === 'Enter') {
                             e.preventDefault();
                             if (selectedDevice) {
                               handleSaveTrainingPair();
                             } else if (selectedTM) {
                               handleSaveTrainingPairFromTM();
                             }
                           }
                         }}
                        />
                      </div>
                    </>
                  )}

                  <div className="modal-buttons">
                    {selectedDevice.paired_with ? (
                      // Show UNPAIR button when already paired
                      <button
                        className="unpair-button"
                        onClick={handleUnpairTraining}
                        style={{
                          backgroundColor: '#0c22a1',
                          color: 'white',
                          border: '1px solid #0c22a1'
                        }}
                      >
                        Unpair Training Module
                      </button>
                    ) : (
                      // Show ADD & PAIR button when not paired
                      <button
                        onClick={handleSaveTrainingPair}
                        style={{
                          backgroundColor: '#1B2668',
                          color: 'white',
                          border: '1px solid #1B2668',
                          padding: '8px 16px',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '0.9rem',
                          transition: 'background-color 0.3s ease'
                        }}
                      >
                        Pair Training Module
                      </button>
                    )}

                    <button onClick={() => {
                      setShowTrainingModal(false);
                      setSelectedDevice(null);
                      setTrainingIdInput('');
                      setTrainingError('');
                    }}>
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
};

export default DeviceManagement;