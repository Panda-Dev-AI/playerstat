import React, { useState, useEffect } from 'react';
import Layout from './Layout'; // Import the Layout component
// import './PlayerAnalysis.css'; // Import the CSS file we'll create
import '../styles/PlayerAnalysis.css';
import defaultPlayerImage from '../images/default_player.png';
import { getPlayers } from '../services/api';
import api from '../services/api';

function PlayerAnalysis() {
  const [selectedPlayer1, setSelectedPlayer1] = useState('');
  const [selectedPlayer2, setSelectedPlayer2] = useState('');
  const [players, setPlayers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchPlayers = async () => {
      try {
        const data = await getPlayers();
        setPlayers(data);
        setIsLoading(false);
      } catch (error) {
        console.error('Error fetching players:', error);
        setIsLoading(false);
      }
    };

    fetchPlayers();
  }, []);

  const handlePlayer1Change = (event) => {
    setSelectedPlayer1(event.target.value);
  };

  const handlePlayer2Change = (event) => {
    setSelectedPlayer2(event.target.value);
  };

  const handleCompare = () => {
    console.log('Comparing players:', selectedPlayer1, selectedPlayer2);
  };

  const handleReset = () => {
    setSelectedPlayer1('');
    setSelectedPlayer2('');
  };

  const getPlayerData = (selectedPlayerId) => {
    if (!selectedPlayerId) {
      return {
        name: "Select a Player",
        age: "-",
        height: "-",
        weight: "-",
        image: defaultPlayerImage,
        stats: {
          performance: "0",
          fitness: "0",
          energy: "0"
        }
      };
    }

    const player = players.find(p => p.id === parseInt(selectedPlayerId));
    if (!player) return null;

    return {
      name: player.name,
      age: player.age,
      height: `${player.height} cm`,
      weight: `${player.weight} kg`,
      image: player.image_path 
        ? `${api.defaults.baseURL.replace('/api', '')}/uploads/player_images/${player.image_path}`
        : defaultPlayerImage,
      stats: {
        performance: "0",
        fitness: "0",
        energy: "0"
      }
    };
  };

  const player1Data = getPlayerData(selectedPlayer1);
  const player2Data = getPlayerData(selectedPlayer2);

  return (
    <Layout 
      pageTitle={
        <div className="pa-header-container">
          <span>PLAYER ANALYSIS</span>
          <button className="pa-reset-button" onClick={handleReset}>
            Reset
          </button>
        </div>
      }
    >
      <div className="pa-content">
        <div className="pa-container">
          <div className="pa-box">
            <h2 className="pa-heading">Player 1</h2>
            <div className="pa-select-wrapper">
              <select 
                className="pa-select"
                value={selectedPlayer1}
                onChange={handlePlayer1Change}
              >
                <option value="">Select a player</option>
                {players.map(player => (
                  <option 
                    key={player.id} 
                    value={player.id}
                    disabled={selectedPlayer2 === player.id.toString()}
                  >
                    {player.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="pa-info-container">
              <div className="pa-circle">
                <img 
                  src={player1Data.image} 
                  alt="Player" 
                  className="pa-image"
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.src = defaultPlayerImage;
                  }}
                />
              </div>
              <div className="pa-details">
                <h3 className="pa-name">{player1Data.name}</h3>
                <div className="pa-detail-item">
                  <span className="pa-label">Age:</span>
                  <span className="pa-value">{player1Data.age}</span>
                </div>
                <div className="pa-stats-row">
                  <div className="pa-stat-item">
                    <span className="pa-label">Height</span>
                    <span className="pa-value">{player1Data.height}</span>
                  </div>
                  <div className="pa-stat-item">
                    <span className="pa-label">Weight</span>
                    <span className="pa-value">{player1Data.weight}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="pa-stats-boxes">
              <div className="pa-stat-box">
                <div className="pa-stat-box-value">{player1Data.stats.performance}%</div>
                <h4 className="pa-stat-box-title">Performance</h4>
              </div>
              <div className="pa-stat-box">
                <div className="pa-stat-box-value">{player1Data.stats.fitness}%</div>
                <h4 className="pa-stat-box-title">TRIMP</h4>
              </div>
              <div className="pa-stat-box">
                <div className="pa-stat-box-value">{player1Data.stats.energy}%</div>
                <h4 className="pa-stat-box-title">Energy</h4>
              </div>
            </div>
          </div>
          <div className="pa-box">
            <h2 className="pa-heading">Player 2</h2>
            <div className="pa-select-wrapper">
              <select 
                className="pa-select"
                value={selectedPlayer2}
                onChange={handlePlayer2Change}
              >
                <option value="">Select a player</option>
                {players.map(player => (
                  <option 
                    key={player.id} 
                    value={player.id}
                    disabled={selectedPlayer1 === player.id.toString()}
                  >
                    {player.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="pa-info-container">
              <div className="pa-circle">
                <img 
                  src={player2Data.image} 
                  alt="Player" 
                  className="pa-image"
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.src = defaultPlayerImage;
                  }}
                />
              </div>
              <div className="pa-details">
                <h3 className="pa-name">{player2Data.name}</h3>
                <div className="pa-detail-item">
                  <span className="pa-label">Age:</span>
                  <span className="pa-value">{player2Data.age}</span>
                </div>
                <div className="pa-stats-row">
                  <div className="pa-stat-item">
                    <span className="pa-label">Height</span>
                    <span className="pa-value">{player2Data.height}</span>
                  </div>
                  <div className="pa-stat-item">
                    <span className="pa-label">Weight</span>
                    <span className="pa-value">{player2Data.weight}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="pa-stats-boxes">
              <div className="pa-stat-box">
                <div className="pa-stat-box-value">{player2Data.stats.performance}%</div>
                <h4 className="pa-stat-box-title">Performance</h4>
              </div>
              <div className="pa-stat-box">
                <div className="pa-stat-box-value">{player2Data.stats.fitness}%</div>
                <h4 className="pa-stat-box-title">TRIMP</h4>
              </div>
              <div className="pa-stat-box">
                <div className="pa-stat-box-value">{player2Data.stats.energy}%</div>
                <h4 className="pa-stat-box-title">Energy</h4>
              </div>
            </div>
          </div>
          <div className="pa-compare-container">
            <button className="pa-compare-button" onClick={handleCompare}>
              Compare player analysis
            </button>
          </div>
        </div>
      </div>
    </Layout>
  );
}

export default PlayerAnalysis;




