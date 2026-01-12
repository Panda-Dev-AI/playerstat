import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import api from '../services/api';
import '../styles/MatchLineup.css';

const makeStarting = () => Array.from({ length: 11 }, (_, i) => ({ id: i + 1, player_id: null, name: null, device_id: null, assigned: false, position: null }));
const makeSubs = () => Array.from({ length: 5 }, (_, i) => ({ id: i + 1, player_id: null, name: null, assigned: false, position: null }));

const MatchLineup = () => {
    const navigate = useNavigate();
    const [lineup, setLineup] = useState({ starting: makeStarting(), substitutes: makeSubs() });
    const [allPlayers, setAllPlayers] = useState([]);
    const [availablePlayers, setAvailablePlayers] = useState([]);
    const [selectedPosition, setSelectedPosition] = useState(null);
    const [selectedType, setSelectedType] = useState('starting');
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [activeView, setActiveView] = useState('starting');

    useEffect(() => {
        fetchLineupData();
        fetchAllPlayers();
    }, []);

    // keep availablePlayers derived from allPlayers and current lineup to avoid stale state
    useEffect(() => {
        const assignedIds = new Set();
        lineup.starting.forEach(p => { if (p.player_id) assignedIds.add(p.player_id); });
        lineup.substitutes.forEach(p => { if (p.player_id) assignedIds.add(p.player_id); });
        setAvailablePlayers(allPlayers.filter(p => !assignedIds.has(p.id)));
    }, [allPlayers, lineup]);

    const fetchLineupData = async () => {
        try {
            setIsLoading(true);
            const response = await api.get('/match-lineup');

            if (response.data.error) {
                setError(response.data.error);
                return;
            }

            const startingLineup = (response.data.starting || []).map((player, index) => ({
                id: index + 1,
                player_id: player ? player.player_id : null,
                name: player ? player.name : null,
                device_id: player ? player.device_id : null,
                assigned: !!player,
                position: player ? player.position : null
            }));
            const substitutesLineup = (response.data.substitutes || []).map((player, index) => ({
                id: index + 1,
                player_id: player ? player.player_id : null,
                name: player ? player.name : null,
                device_id: player ? player.device_id : null,
                assigned: !!player,
                position: player ? player.position : null
            }));

            setLineup({
                starting: startingLineup.length ? startingLineup : makeStarting(),
                substitutes: substitutesLineup.length ? substitutesLineup : makeSubs()
            });
        } catch (err) {
            console.error('Error fetching lineup:', err);
            setError('Failed to load lineup data');
        } finally {
            setIsLoading(false);
        }
    };

    const fetchAllPlayers = async () => {
        try {
            const response = await api.get('/players');
            setAllPlayers(response.data || []);
        } catch (err) {
            console.error('Error fetching players:', err);
            try {
                const resp = await api.get('/match-lineup/available-players');
                setAllPlayers(resp.data.available_players || []);
            } catch (fallbackErr) {
                console.error('Fallback players fetch failed:', fallbackErr);
            }
        }
    };

    const isPlayerAssigned = (playerId) => {
        return lineup.starting.some(p => p.player_id === playerId) || lineup.substitutes.some(p => p.player_id === playerId);
    };

    const handleAssignPlayer = async (player, positionIndex, type) => {
        if (!player || isPlayerAssigned(player.id)) return; // guard
        try {
            const position = type === 'starting' ? `starting${positionIndex + 1}` : `sub${positionIndex + 1}`;

            const response = await api.post('/match-lineup/assign', {
                position,
                player_id: player.id
            });

            if (response.data && response.data.error) {
                setError(response.data.error);
                return;
            }

            const assignedPosition = response.data && response.data.player_position ? response.data.player_position : player.position || null;

            setLineup(prev => ({
                ...prev,
                [type]: prev[type].map((lineupPlayer, idx) =>
                    idx === positionIndex
                        ? { ...lineupPlayer, player_id: player.id, name: player.name, device_id: player.device_id || null, assigned: true, position: assignedPosition }
                        : lineupPlayer
                )
            }));

            setSuccessMessage(`Player ${player.name} assigned to position ${positionIndex + 1}`);
            setSelectedPosition(null);
            setSelectedType('starting');
        } catch (err) {
            console.error('Error assigning player:', err);
            setError('Failed to assign player');
        }
    };

    const handleUnassign = async (positionIndex, type) => {
        const player = lineup[type][positionIndex];
        if (!player || !player.player_id) return;
        try {
            const position = type === 'starting' ? `starting${positionIndex + 1}` : `sub${positionIndex + 1}`;
            const response = await api.post('/match-lineup/unassign', { position });

            if (response.data && response.data.error) {
                setError(response.data.error);
                return;
            }

            setLineup(prev => ({
                ...prev,
                [type]: prev[type].map((lineupPlayer, idx) =>
                    idx === positionIndex ? { ...lineupPlayer, player_id: null, name: null, device_id: null, assigned: false, position: null } : lineupPlayer
                )
            }));

            setSuccessMessage(`Player unassigned from position ${positionIndex + 1}`);
        } catch (err) {
            console.error('Error unassigning player:', err);
            setError('Failed to unassign player');
        }
    };

    const handleClearAll = async () => {
        if (!window.confirm('Are you sure you want to clear all lineup positions?')) return;
        try {
            const response = await api.post('/match-lineup/clear-all');
            if (response.data && response.data.error) {
                setError(response.data.error);
                return;
            }
            setLineup({ starting: makeStarting(), substitutes: makeSubs() });
            setSuccessMessage('All lineup positions cleared successfully');
        } catch (err) {
            console.error('Error clearing lineup:', err);
            setError('Failed to clear lineup');
        }
    };

    const openPlayerSelection = (positionIndex, type) => {
        setSelectedPosition(positionIndex);
        setSelectedType(type);
    };

    const assignedStarting = lineup.starting.filter(p => p.assigned).length;
    const assignedSubstitutes = lineup.substitutes.filter(p => p.assigned).length;

    useEffect(() => {
        if (successMessage || error) {
            const timer = setTimeout(() => { setSuccessMessage(''); setError(''); }, 5000);
            return () => clearTimeout(timer);
        }
    }, [successMessage, error]);

    return (
        <Layout pageTitle="MATCH LINEUP" pageSubtitle="Manage your team lineup and substitutes">
            <div className="match-lineup-simple">
                <div className="header-flex-container">
                    <button className="back-button" onClick={() => navigate('/test-mode')}>Back</button>
                    <div className="view-toggle-container">
                        <button className={`view-button ${activeView === 'starting' ? 'active' : ''}`} onClick={() => setActiveView('starting')}>
                            Starting (11)
                        </button>
                        <button className={`view-button ${activeView === 'substitutes' ? 'active' : ''}`} onClick={() => setActiveView('substitutes')}>
                            Substitutes (5)
                        </button>
                    </div>
                    {/* Clear All button removed as requested */}
                </div>

                {error && <div className="error-message">{error}</div>}
                {successMessage && <div className="success-message">{successMessage}</div>}

                {selectedPosition !== null && (
                    <div className="modal-overlay">
                        <div className="modal">
                            <div className="modal-header">
                                <h3>Assign to Position {selectedPosition + 1}</h3>
                                <button className="modal-close" onClick={() => { setSelectedPosition(null); setSelectedType('starting'); }}>×</button>
                            </div>

                            <div className="available-players-container">
                                <h4 className="available-players-title">Players</h4>
                                <div className="player-list-modal">
                                    {allPlayers.length > 0 ? (
                                        allPlayers.map(player => (
                                            <div key={player.id} className="player-item">
                                                <div className="player-info">
                                                    <span className="player-name">{player.name}</span>
                                                    {player.device_id && <span className="player-device">Device: {player.device_id}</span>}
                                                </div>

                                                {isPlayerAssigned(player.id) ? (
                                                    <span className="assigned-badge">Already Assigned</span>
                                                ) : (
                                                    <button className="assign-player-button" onClick={() => handleAssignPlayer(player, selectedPosition, selectedType)}>Assign</button>
                                                )}
                                            </div>
                                        ))
                                    ) : (
                                        <div className="no-players-message">No players available for assignment</div>
                                    )}
                                </div>
                            </div>

                            <div className="modal-actions">
                                <button className="cancel-button" onClick={() => { setSelectedPosition(null); setSelectedType('starting'); }}>Cancel</button>
                            </div>
                        </div>
                    </div>
                )}

                <div className="lineup-content">
                    {activeView === 'starting' && (
                        <div className="section starting-section">
                            <div className="players-grid">
                                {lineup.starting.map((player, index) => (
                                    <div key={index} className="player-card">
                                        <h3 className="player-number">Player {index + 1}</h3>

                                        {player.assigned ? (
                                            <>
                                                <div className="assigned-info">
                                                    <span className="assigned-label">Assigned:</span>
                                                    <span className="assigned-name">{player.name}</span>
                                                    {player.device_id && <span className="device-info">Device: {player.device_id}</span>}
                                                </div>
                                                {player.position && <div className="player-position">Position: {player.position}</div>}
                                                <button className="unassign-button" onClick={() => handleUnassign(index, activeView === 'starting' ? 'starting' : 'substitutes')}>Unassign</button>
                                            </>
                                        ) : (
                                            <>
                                                <div className="empty-slot">Empty slot</div>
                                                <button className="assign-button" onClick={() => openPlayerSelection(index, 'starting')}>Assign a Player</button>
                                            </>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {activeView === 'substitutes' && (
                        <div className="section substitutes-section">
                            <div className="players-grid">
                                {lineup.substitutes.map((player, index) => (
                                    <div key={index} className="player-card">
                                        <h3 className="player-number">Sub {index + 1}</h3>

                                        {player.assigned ? (
                                            <>
                                                <div className="assigned-info">
                                                    <span className="assigned-label">Assigned:</span>
                                                    <span className="assigned-name">{player.name}</span>
                                                    {player.device_id && <span className="device-info">Device: {player.device_id}</span>}
                                                </div>
                                                {player.position && <div className="player-position">Position: {player.position}</div>}
                                                <button className="unassign-button" onClick={() => handleUnassign(index, 'substitutes')}>Unassign</button>
                                            </>
                                        ) : (
                                            <>
                                                <div className="empty-slot">Empty slot</div>
                                                <button className="assign-button" onClick={() => openPlayerSelection(index, 'substitutes')}>Assign a Player</button>
                                            </>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </Layout>
    );
};

export default MatchLineup;
