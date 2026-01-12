import React, { useState, useEffect } from 'react';
import Layout from './Layout'; // Import the Layout component
// import './PlayerDirectory.css'; // Import the CSS file
import '../styles/PlayerDirectory.css';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { getPlayers } from '../services/api';
import { useNavigate } from 'react-router-dom';

function PlayerDirectory() {
  const [selectedPosition, setSelectedPosition] = useState('ALL');
  const [players, setPlayers] = useState([]);
  const [currentPage, setCurrentPage] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchPlayers = async () => {
      try {
        const data = await getPlayers();
        setPlayers(data);
      } catch (error) {
        // Optionally handle error
        setPlayers([]);
      }
    };
    fetchPlayers();
  }, []);

  // Position mapping for filter and short code
  const positionMap = {
    GOALKEEPER: ['Goalkeeper'],
    DEFENDERS: ['Defender'],
    MIDFIELDERS: ['Midfielder'],
    FORWARDS: ['Forward']
  };
  const getShort = (pos) => {
    if (!pos) return '';
    if (pos === 'Goalkeeper') return 'GK';
    if (pos === 'Defender') return 'DF';
    if (pos === 'Midfielder') return 'MF';
    if (pos === 'Forward') return 'FW';
    return pos.slice(0,2).toUpperCase();
  };

  // Filter players by selected position
  const filteredPlayers = selectedPosition === 'ALL'
    ? players
    : players.filter(p => positionMap[selectedPosition]?.includes(p.position));

  // Pagination logic
  const cardsPerPage = 3;
  const totalPages = Math.ceil(filteredPlayers.length / cardsPerPage);
  const paginatedPlayers = filteredPlayers.slice(currentPage * cardsPerPage, (currentPage + 1) * cardsPerPage);

  const handlePrev = () => {
    setCurrentPage((prev) => (prev > 0 ? prev - 1 : prev));
  };
  const handleNext = () => {
    setCurrentPage((prev) => (prev < totalPages - 1 ? prev + 1 : prev));
  };

  // Reset to first page if filter changes or players change
  useEffect(() => {
    setCurrentPage(0);
  }, [selectedPosition, players]);

  return (
    <Layout 
      pageTitle="PLAYER DIRECTORY" 
      pageSubtitle="Complete player roster and profiles"
    >
      <div className="pd-player-directory-content">
        <div className="pd-position-buttons" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button 
              className={`pd-position-btn ${selectedPosition === 'ALL' ? 'selected' : ''}`}
              onClick={() => setSelectedPosition('ALL')}
            >
              ALL
            </button>
            <button 
              className={`pd-position-btn ${selectedPosition === 'GOALKEEPER' ? 'selected' : ''}`}
              onClick={() => setSelectedPosition('GOALKEEPER')}
            >
              GOALKEEPER
            </button>
            <button 
              className={`pd-position-btn ${selectedPosition === 'DEFENDERS' ? 'selected' : ''}`}
              onClick={() => setSelectedPosition('DEFENDERS')}
            >
              DEFENDERS
            </button>
            <button 
              className={`pd-position-btn ${selectedPosition === 'MIDFIELDERS' ? 'selected' : ''}`}
              onClick={() => setSelectedPosition('MIDFIELDERS')}
            >
              MIDFIELDERS
            </button>
            <button 
              className={`pd-position-btn ${selectedPosition === 'FORWARDS' ? 'selected' : ''}`}
              onClick={() => setSelectedPosition('FORWARDS')}
            >
              FORWARDS
            </button>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              className="pd-position-btn pd-add-player-btn"
              onClick={() => navigate('/add-player')}
            >
              + Add New Player
            </button>
            <button
              className="pd-position-btn pd-manage-players-btn"
              onClick={() => navigate('/manage-players')}
            >
              Manage Players
            </button>
          </div>
        </div>
        
        <div className="pd-cards-container">
          <button className="pd-nav-arrow pd-left-arrow" onClick={handlePrev} disabled={currentPage === 0}>
            <FontAwesomeIcon icon={faChevronLeft} />
          </button>
          <div className="pd-cards-wrapper">
            {paginatedPlayers.length === 0 ? (
              <div style={{ color: '#fff', padding: '2rem' }}>No players found.</div>
            ) : (
              paginatedPlayers.map((player, idx) => (
                <div className={`pd-player-card pd-card-${idx+1}`} key={player.id}>
                  <div className="pd-player-image">
                    {player.image_path ? (
                      <img
                        src={`${process.env.REACT_APP_API_URL || (window.location.protocol + '//' + window.location.hostname + ':5000')}/uploads/player_images/${player.image_path}`}
                        alt={player.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                      />
                    ) : null}
                  </div>
                  <div className="pd-player-name">{player.name}</div>
                  <div className="pd-player-position">{player.position}</div>
                  <div className="pd-player-info-left">
                    <div className="pd-position-short">{getShort(player.position)}</div>
                    <div className="pd-jersey-number">{player.jersey_number}</div>
                  </div>
                  <div className="pd-player-info-right">
                    <div className="pd-player-nationality">{player.country}</div>
                  </div>
                </div>
              ))
            )}
          </div>
          <button className="pd-nav-arrow pd-right-arrow" onClick={handleNext} disabled={currentPage >= totalPages - 1}>
            <FontAwesomeIcon icon={faChevronRight} />
          </button>
        </div>
      </div>
    </Layout>
  );
}

export default PlayerDirectory;