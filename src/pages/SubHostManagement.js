// import React, { useEffect, useMemo, useState } from 'react';
// import { useParams, useNavigate } from 'react-router-dom';
// import Layout from '../components/Layout';
// import '../styles/DeviceManagement.css';
// import { getPlayers } from '../services/api';
// import { getHosts, getHostUsedPlayers, assignHostSlot, unassignHostSlot } from '../services/api';

// const slotKeys = Array.from({ length: 11 }, (_, i) => `slot${i + 1}_player_id`);

// const SubHostManagement = () => {
//     const { id } = useParams();
//     const navigate = useNavigate();
//     const hostId = Number(id);

//     const [players, setPlayers] = useState([]);
//     const [hosts, setHosts] = useState({});
//     const [usedPlayers, setUsedPlayers] = useState([]);
//     const [error, setError] = useState('');
//     const [loading, setLoading] = useState(true);
//     const [showAssignModal, setShowAssignModal] = useState(false);
//     const [slotToAssign, setSlotToAssign] = useState(null);
//     const [successMessage, setSuccessMessage] = useState('');

//     useEffect(() => {
//         if (![1, 2, 3, 4].includes(hostId)) {
//             navigate('/host-management');
//         }
//     }, [hostId, navigate]);

//     const fetchWithRetry = async (fn, args = [], retries = 1, delayMs = 300) => {
//         try {
//             return await fn(...args);
//         } catch (e) {
//             if (retries > 0) {
//                 await new Promise(r => setTimeout(r, delayMs));
//                 return fetchWithRetry(fn, args, retries - 1, delayMs);
//             }
//             throw e;
//         }
//     };

//     const loadAll = async () => {
//         setLoading(true);
//         try {
//             const [playersData, hostsData, used] = await Promise.all([
//                 fetchWithRetry(getPlayers, [], 1),
//                 fetchWithRetry(getHosts, [], 1),
//                 fetchWithRetry(getHostUsedPlayers, [], 1),
//             ]);
//             setPlayers(playersData || []);
//             setHosts(hostsData?.hosts || {});
//             setUsedPlayers(used || []);
//             setError('');
//         } catch (e) {
//             console.error(e);
//             setError('Failed to load host data');
//         } finally {
//             setLoading(false);
//         }
//     };

//     useEffect(() => {
//         loadAll();
//     }, []);

//     // Clear success message after 3 seconds
//     useEffect(() => {
//         if (successMessage) {
//             const timer = setTimeout(() => {
//                 setSuccessMessage('');
//             }, 3000);
//             return () => clearTimeout(timer);
//         }
//     }, [successMessage]);

//     const assignedPlayersInThisHost = useMemo(() => {
//         const host = hosts[hostId] || {};
//         return slotKeys.map(k => host[k]).filter(Boolean);
//     }, [hosts, hostId]);

//     const availablePlayers = useMemo(() => {
//         const usedSet = new Set(usedPlayers);
//         return players.filter(p => !usedSet.has(p.id));
//     }, [players, usedPlayers]);

//     const handleAssign = async (slotIndex, playerId) => {
//         try {
//             const res = await assignHostSlot(hostId, slotIndex, playerId);
//             if (res?.hosts) {
//                 setHosts(res.hosts);
//             }
//             if (Array.isArray(res?.used_player_ids)) {
//                 setUsedPlayers(res.used_player_ids);
//             } else {
//                 await loadAll();
//             }
//             window.notifyPlayerAssignment && window.notifyPlayerAssignment();
//             setShowAssignModal(false);
//             setSlotToAssign(null);
//             setSuccessMessage(`Player assigned to slot ${slotIndex} successfully!`);
//         } catch (e) {
//             console.error(e);
//             setError(e?.response?.data?.error || 'Failed to assign player');
//         }
//     };

//     const handleUnassign = async (slotIndex) => {
//         try {
//             const res = await unassignHostSlot(hostId, slotIndex);
//             if (res?.hosts) {
//                 setHosts(res.hosts);
//             }
//             if (Array.isArray(res?.used_player_ids)) {
//                 setUsedPlayers(res.used_player_ids);
//             } else {
//                 await loadAll();
//             }
//             window.notifyPlayerUnassignment && window.notifyPlayerUnassignment();
//             setSuccessMessage(`Slot ${slotIndex} unassigned successfully!`);
//         } catch (e) {
//             console.error(e);
//             setError('Failed to unassign slot');
//         }
//     };

//     return (
//         <Layout pageTitle={`HOST MANAGEMENT - SUB HOST ${hostId}`}>
//             <div className="device-management-content">
//                 <div className="device-management-header">
//                     <div className="device-management-buttons">
//                         <button className="assign-button" onClick={() => navigate('/device-management')} style={{ marginRight: 8 }}>Back</button>
//                         {[1, 2, 3, 4].map(tabId => {
//                             const isActive = hostId === tabId;
//                             const btnClass = isActive ? 'add-device-button yellow' : 'assign-button';
//                             return (
//                                 <button
//                                     key={tabId}
//                                     className={btnClass}
//                                     onClick={() => navigate(`/host-management/subhost/${tabId}`)}
//                                     style={{ marginRight: 8, whiteSpace: 'nowrap' }}
//                                 >
//                                     Sub Host {tabId}
//                                 </button>
//                             );
//                         })}
//                     </div>
//                 </div>

//                 {error && (
//                     <div className="dm-error">
//                         <p>{error}</p>
//                     </div>
//                 )}

//                 {successMessage && (
//                     <div className="success-message" style={{ marginBottom: '20px' }}>
//                         {successMessage}
//                     </div>
//                 )}

//                 {loading ? (
//                     <div style={{ color: '#fff', padding: 20 }}>Loading...</div>
//                 ) : (
//                     <div
//                         className="devices-grid"
//                         style={{
//                             display: 'grid',
//                             gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
//                             gap: 20,
//                             alignItems: 'stretch'
//                         }}
//                     >
//                         {Array.from({ length: 11 }, (_, idx) => {
//                             const slotIndex = idx + 1;
//                             const playerId = (hosts[hostId] || {})[`slot${slotIndex}_player_id`];
//                             const player = players.find(p => p.id === playerId);
//                             return (
//                                 <div key={slotIndex} className="device-card" style={{ minHeight: 160, width: '100%' }}>
//                                     <div className="device-card-header">
//                                         <h3>Slot {slotIndex}</h3>
//                                         <div className="slot-status" style={{
//                                             backgroundColor: player ? '#4CAF50' : '#666',
//                                             color: 'white',
//                                             padding: '2px 8px',
//                                             borderRadius: '12px',
//                                             fontSize: '12px'
//                                         }}>
//                                             {player ? 'Occupied' : 'Empty'}
//                                         </div>
//                                     </div>
//                                     {player ? (
//                                         <>
//                                             <p><strong>Player:</strong> {player.name}</p>
//                                             <p><strong>Position:</strong> {player.position}</p>
//                                             <p><strong>Jersey:</strong> #{player.jersey_number}</p>
//                                             <button className="unassign-button" onClick={() => handleUnassign(slotIndex)}>Unassign</button>
//                                         </>
//                                     ) : (
//                                         <>
//                                             <p style={{ color: '#aaa' }}>No player assigned</p>
//                                             <button className="assign-button" onClick={() => { setSlotToAssign(slotIndex); setShowAssignModal(true); }}>Assign a Player</button>
//                                         </>
//                                     )}
//                                 </div>
//                             );
//                         })}
//                     </div>
//                 )}
//             </div>

//             {showAssignModal && (
//                 <div className="modal-overlay">
//                     <div className="modal">
//                         <div className="modal-header">
//                             <h2>Assign Player</h2>
//                             <button className="modal-close-button" onClick={() => { setShowAssignModal(false); setSlotToAssign(null); }}>
//                                 <i className="fas fa-times"></i>
//                             </button>
//                         </div>
//                         <p className="modal-subtitle">Sub Host {hostId} - Slot {slotToAssign}</p>
//                         <div className="player-selection-list" style={{ maxHeight: 320, overflowY: 'auto', overflowX: 'hidden' }}>
//                             {players.length === 0 ? (
//                                 <div style={{ color: '#ccc' }}>No players available</div>
//                             ) : (
//                                 players.map(p => {
//                                     const isUsed = usedPlayers.includes(p.id);
//                                     return (
//                                         <div key={p.id} className={`player-list-item ${isUsed ? 'player-assigned' : 'player-unassigned'}`} style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
//                                             <span className="player-name" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
//                                             {isUsed ? (
//                                                 <span className="assigned-badge">Already Assigned</span>
//                                             ) : (
//                                                 <button className="assign-player-button" onClick={() => handleAssign(slotToAssign, p.id)}>Assign</button>
//                                             )}
//                                         </div>
//                                     );
//                                 })
//                             )}
//                         </div>
//                         <div className="modal-buttons">
//                             <button onClick={() => { setShowAssignModal(false); setSlotToAssign(null); }}>Cancel</button>
//                         </div>
//                     </div>
//                 </div>
//             )}
//         </Layout>
//     );
// };

// export default SubHostManagement;