import React, { useState, useEffect, useRef } from 'react';
import Layout from './Layout'; // Import the Layout component
import '../styles/LiveInsights.css';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSearch, faFilter, faArrowRight } from '@fortawesome/free-solid-svg-icons';
import { getPlayers } from '../services/api';

function getRandomStat(min = 40, max = 100) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function getBarColor(value) {
  if (value > 60) return '#2CBD65';
  if (value > 30) return '#E7B308';
  return '#E74C3C';
}

function LiveInsights() {
  const [sortBy, setSortBy] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // playersData: fetched player records from API
  const [playersData, setPlayersData] = useState([]);
  // playerStats: map playerId -> stats object
  const [playerStats, setPlayerStats] = useState({});
  // notified refs per player to avoid duplicate notifications
  const notifiedStatsRefs = useRef({});

  // Build players array dynamically from fetched players and stats
  const players = playersData.map((p) => ({
    id: p.id,
    name: p.name,
    role: `${p.position || ''} #${p.jersey_number || ''}`.trim(),
    // image_path from backend -> construct full URL if present
    image: p.image_path
      ? `${process.env.REACT_APP_API_URL || (window.location.protocol + '//' + window.location.hostname + ':5000')}/uploads/player_images/${p.image_path}`
      : null,
    stats: playerStats[p.id] || {
      energy: getRandomStat(),
      trimp: getRandomStat(),
      physicalStress: getRandomStat(),
      heartRate: getRandomStat(),
    },
    playerKey: p.name,
  }));

  // Sort players based on selected criteria
  const sortedPlayers = [...players].sort((a, b) => {
    if (!sortBy) return 0;

    const statKey = sortBy === 'heart_rate' ? 'heartRate' : sortBy;
    const aValue = a.stats[statKey];
    const bValue = b.stats[statKey];

    return bValue - aValue; // Sort in descending order (highest first)
  });

  // Fetch players from backend and initialize stats
  useEffect(() => {
    let mounted = true;
    const fetchPlayers = async () => {
      try {
        const data = await getPlayers();
        if (!mounted) return;
        setPlayersData(Array.isArray(data) ? data : (data?.players || []));

        // initialize stats for each player
        const initialStats = {};
        (Array.isArray(data) ? data : (data?.players || [])).forEach(p => {
          initialStats[p.id] = {
            energy: getRandomStat(),
            trimp: getRandomStat(),
            physicalStress: getRandomStat(),
            heartRate: getRandomStat(),
          };
          notifiedStatsRefs.current[p.id] = {};
        });
        setPlayerStats(initialStats);
      } catch (err) {
        console.error('Failed to fetch players', err);
        setPlayersData([]);
      }
    };
    fetchPlayers();
    return () => { mounted = false; };
  }, []);

  // Update stats for all players every second
  useEffect(() => {
    if (!playersData || playersData.length === 0) return undefined;

    const interval = setInterval(() => {
      setPlayerStats(prev => {
        const next = { ...prev };
        playersData.forEach(p => {
          const id = p.id;
          const prevStats = next[id] || { energy: 100, trimp: 100, physicalStress: 100, heartRate: 100 };

          const allZero = prevStats.energy === 0 && prevStats.trimp === 0 && prevStats.physicalStress === 0 && prevStats.heartRate === 0;
          if (allZero) {
            notifiedStatsRefs.current[id] = {};
            next[id] = { energy: 100, trimp: 100, physicalStress: 100, heartRate: 100 };
            return;
          }

          const lowStats = [];
          if (prevStats.energy < 30 && !notifiedStatsRefs.current[id]?.energy) { lowStats.push('Energy'); notifiedStatsRefs.current[id] = { ...(notifiedStatsRefs.current[id] || {}), energy: true }; }
          if (prevStats.trimp < 30 && !notifiedStatsRefs.current[id]?.trimp) { lowStats.push('TRIMP'); notifiedStatsRefs.current[id] = { ...(notifiedStatsRefs.current[id] || {}), trimp: true }; }
          if (prevStats.physicalStress < 30 && !notifiedStatsRefs.current[id]?.physicalStress) { lowStats.push('Physical Stress'); notifiedStatsRefs.current[id] = { ...(notifiedStatsRefs.current[id] || {}), physicalStress: true }; }
          if (prevStats.heartRate < 30 && !notifiedStatsRefs.current[id]?.heartRate) { lowStats.push('Heart Rate'); notifiedStatsRefs.current[id] = { ...(notifiedStatsRefs.current[id] || {}), heartRate: true }; }
          if (lowStats.length > 0) {
            window.dispatchEvent(new CustomEvent('low-player-stat', {
              detail: { stats: lowStats, player: p.name }
            }));
          }

          next[id] = {
            energy: Math.max(0, prevStats.energy - Math.floor(Math.random() * 3 + 1)),
            trimp: Math.max(0, prevStats.trimp - Math.floor(Math.random() * 3 + 1)),
            physicalStress: Math.max(0, prevStats.physicalStress - Math.floor(Math.random() * 3 + 1)),
            heartRate: Math.max(0, prevStats.heartRate - Math.floor(Math.random() * 3 + 1)),
          };
        });
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [playersData]);

  const handleSortChange = (e) => {
    setSortBy(e.target.value);
  };

  // after sortedPlayers is computed
  const displayedPlayers = sortedPlayers.filter(p =>
    !searchTerm || p.name.toLowerCase().includes(searchTerm.trim().toLowerCase())
  );

  return (
    <Layout
      pageTitle="LIVE PLAYER INSIGHTS"
      pageSubtitle="Real-time performance analytics and statistics"
    >
      <div className="lij-content">
        <div className="lij-searchbar-row">
          <div className="lij-searchbar">
            <FontAwesomeIcon icon={faSearch} style={{ marginRight: '8px' }} />
            <input
              type="text"
              className="lij-searchbar-input"
              placeholder="Search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ background: 'transparent', border: 'none', color: '#fff', outline: 'none', width: '100%' }}
            />
          </div>
          <div className="lij-sortby-wrapper">
            <FontAwesomeIcon icon={faFilter} style={{ marginRight: '8px' }} />
            <select className="lij-sortby" value={sortBy} onChange={handleSortChange}>
              <option value="">Sort by</option>
              <option value="energy">Energy</option>
              <option value="trimp">TRIMP</option> {/* Changed from fitness to trimp */}
              <option value="physicalStress">Physical Stress</option>
              <option value="heart_rate">Heart Rate</option>
            </select>
          </div>
        </div>

        {displayedPlayers.map((player) => (
          <div key={player.id} className="lij-blur-box">
            <div className="lij-player-card">
              <div className="lij-player-img-section">
                <div className="lij-player-img-bg">
                  <img src={player.image} alt="Player" className="lij-player-img" />
                </div>
              </div>
              <div className="lij-player-info-section" style={{ flexDirection: 'row', alignItems: 'center', gap: '32px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 160 }}>
                  <div className="lij-player-name">{player.name}</div>
                  <div className="lij-player-role">{player.role}</div>
                </div>
                <div className="lij-player-stats-row" style={{ display: 'flex', gap: '32px', flex: 1, justifyContent: 'space-between' }}>
                  <div className="lij-stat-block" style={{ flex: 1, margin: '0 8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <span className="lij-stat-bar-value">{player.stats.energy}Kcal</span>
                    </div>
                    <div className="lij-stat-bar-outer">
                      <div className="lij-stat-bar-fill" style={{ width: `${player.stats.energy}%`, background: getBarColor(player.stats.energy) }}></div>
                    </div>
                    <div className="lij-stat-bar-label">Energy</div>
                  </div>
                  <div className="lij-stat-block" style={{ flex: 1, margin: '0 8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <span className="lij-stat-bar-value">{player.stats.trimp}</span> {/* Changed from fitness to trimp */}
                    </div>
                    <div className="lij-stat-bar-outer">
                      <div className="lij-stat-bar-fill" style={{ width: `${player.stats.trimp}%`, background: getBarColor(player.stats.trimp) }}></div> {/* Changed from fitness to trimp */}
                    </div>
                    <div className="lij-stat-bar-label">TRIMP</div> {/* Changed from fitness to TRIMP */}
                  </div>
                  <div className="lij-stat-block" style={{ flex: 1, margin: '0 8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <span className="lij-stat-bar-value">{player.stats.physicalStress}%</span>
                    </div>
                    <div className="lij-stat-bar-outer">
                      <div className="lij-stat-bar-fill" style={{ width: `${player.stats.physicalStress}%`, background: getBarColor(player.stats.physicalStress) }}></div>
                    </div>
                    <div className="lij-stat-bar-label">Physical stress</div>
                  </div>
                  <div className="lij-stat-block" style={{ flex: 1, margin: '0 8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <span className="lij-stat-bar-value">{player.stats.heartRate}Bpm</span>
                    </div>
                    <div className="lij-stat-bar-outer">
                      <div className="lij-stat-bar-fill" style={{ width: `${player.stats.heartRate}%`, background: getBarColor(player.stats.heartRate) }}></div>
                    </div>
                    <div className="lij-stat-bar-label">Heart Rate</div>
                  </div>
                </div>
              </div>
              {/* <div className="lij-player-action-section">
                <button className="lij-view-more-btn">
                  View More <FontAwesomeIcon icon={faArrowRight} style={{ marginLeft: 8 }} />
                </button>
              </div> */}
            </div>
          </div>
        ))}
      </div>
    </Layout>
  );
}

export default LiveInsights;