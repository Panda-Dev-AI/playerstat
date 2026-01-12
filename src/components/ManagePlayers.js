import React, { useEffect, useState } from 'react';
import Layout from './Layout';
import { getPlayers, deletePlayer } from '../services/api';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTrash, faEdit } from '@fortawesome/free-solid-svg-icons';
import { useNavigate } from 'react-router-dom';

function ManagePlayers() {
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [playerToDelete, setPlayerToDelete] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchPlayers = async () => {
      setLoading(true);
      try {
        const data = await getPlayers();
        setPlayers(data);
      } catch (error) {
        setPlayers([]);
      }
      setLoading(false);
    };
    fetchPlayers();
  }, []);

  const handleDelete = async () => {
    if (!playerToDelete) return;
    try {
      await deletePlayer(playerToDelete.id);
      setPlayers(players.filter(p => p.id !== playerToDelete.id));
    } catch (error) {
      alert('Failed to delete player.');
    }
    setShowModal(false);
    setPlayerToDelete(null);
  };

  const openDeleteModal = (player) => {
    setPlayerToDelete(player);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setPlayerToDelete(null);
  };

  return (
    <Layout pageTitle="MANAGE PLAYERS">
      <div style={{ width: '100%', padding: '20px 0px' }}>
        {/* Custom Delete Confirmation Modal */}
        {showModal && (
          <div className="tm-confirm-dialog-overlay">
            <div className="tm-confirm-dialog">
              <div className="tm-confirm-dialog-title">Delete Player</div>
              <div className="tm-confirm-dialog-message">
                Are you sure you want to delete <b>{playerToDelete?.name}</b>?
              </div>
              <div className="tm-confirm-dialog-actions">
                <button
                  className="tm-confirm-dialog-button confirm"
                  onClick={handleDelete}
                >
                  Delete
                </button>
                <button
                  className="tm-confirm-dialog-button cancel"
                  onClick={closeModal}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
        {/* End Modal */}
        {loading ? (
          <div style={{ color: '#fff', textAlign: 'center', padding: '2rem' }}>Loading players...</div>
        ) : players.length === 0 ? (
          <div style={{ color: '#fff', textAlign: 'center', padding: '2rem' }}>No players found.</div>
        ) : (
          <div style={{
            background: 'rgba(26, 33, 66, 0.8)',
            backdropFilter: 'blur(10px)',
            borderRadius: '15px',
            overflow: 'hidden',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
            border: '1px solid rgba(255, 255, 255, 0.1)'
          }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                background: 'transparent'
              }}>
                <thead>
                  <tr style={{
                    background: 'rgba(47, 53, 118, 0.6)',
                    backdropFilter: 'blur(10px)'
                  }}>
                    <th style={{
                      padding: '16px 20px',
                      textAlign: 'left',
                      color: '#FFC000',
                      fontWeight: '600',
                      fontSize: '14px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                      borderBottom: '2px solid rgba(255, 192, 0, 0.3)'
                    }}>Image</th>
                    <th style={{
                      padding: '16px 20px',
                      textAlign: 'left',
                      color: '#FFC000',
                      fontWeight: '600',
                      fontSize: '14px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                      borderBottom: '2px solid rgba(255, 192, 0, 0.3)'
                    }}>Name</th>
                    <th style={{
                      padding: '16px 20px',
                      textAlign: 'left',
                      color: '#FFC000',
                      fontWeight: '600',
                      fontSize: '14px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                      borderBottom: '2px solid rgba(255, 192, 0, 0.3)'
                    }}>Position</th>
                    <th style={{
                      padding: '16px 20px',
                      textAlign: 'left',
                      color: '#FFC000',
                      fontWeight: '600',
                      fontSize: '14px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                      borderBottom: '2px solid rgba(255, 192, 0, 0.3)'
                    }}>Jersey #</th>
                    <th style={{
                      padding: '16px 20px',
                      textAlign: 'left',
                      color: '#FFC000',
                      fontWeight: '600',
                      fontSize: '14px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                      borderBottom: '2px solid rgba(255, 192, 0, 0.3)'
                    }}>Country</th>
                    <th style={{
                      padding: '16px 20px',
                      textAlign: 'center',
                      color: '#FFC000',
                      fontWeight: '600',
                      fontSize: '14px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                      borderBottom: '2px solid rgba(255, 192, 0, 0.3)'
                    }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {players.map((player, index) => (
                    <tr key={player.id} style={{
                      background: index % 2 === 0 ? 'rgba(26, 33, 66, 0.4)' : 'rgba(47, 53, 118, 0.2)'
                    }}>
                      <td style={{ padding: '16px 20px' }}>
                        {player.image_path ? (
                          <div style={{
                            width: '48px',
                            height: '48px',
                            borderRadius: '50%',
                            overflow: 'hidden',
                            border: '2px solid rgba(255, 192, 0, 0.3)',
                            background: 'rgba(255, 192, 0, 0.1)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}>
                            <img
                              src={`${process.env.REACT_APP_API_URL || (window.location.protocol + '//' + window.location.hostname + ':5000')}/uploads/player_images/${player.image_path}`}
                              // src={`${process.env.REACT_APP_API_URL}/uploads/player_images/${player.image_path}`}
                              alt={player.name}
                              style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover'
                              }}
                            />
                          </div>
                        ) : (
                          <div style={{
                            width: '48px',
                            height: '48px',
                            borderRadius: '50%',
                            background: 'rgba(255, 192, 0, 0.2)',
                            border: '2px solid rgba(255, 192, 0, 0.3)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#FFC000',
                            fontSize: '18px',
                            fontWeight: '600'
                          }}>
                            {player.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </td>
                      <td style={{
                        padding: '16px 20px',
                        color: '#fff',
                        fontWeight: '500',
                        fontSize: '15px'
                      }}>{player.name}</td>
                      <td style={{
                        padding: '16px 20px',
                        color: 'rgba(255, 255, 255, 0.9)',
                        fontSize: '14px'
                      }}>{player.position}</td>
                      <td style={{
                        padding: '16px 20px',
                        color: '#FFC000',
                        fontWeight: '600',
                        fontSize: '16px'
                      }}>{player.jersey_number}</td>
                      <td style={{
                        padding: '16px 20px',
                        color: 'rgba(255, 255, 255, 0.9)',
                        fontSize: '14px'
                      }}>{player.country}</td>
                      <td style={{
                        padding: '16px 20px',
                        textAlign: 'center'
                      }}>
                        <div style={{
                          display: 'flex',
                          gap: '12px',
                          justifyContent: 'center',
                          alignItems: 'center'
                        }}>
                          <button
                            style={{
                              background: 'rgba(255, 192, 0, 0.1)',
                              border: '1px solid rgba(255, 192, 0, 0.3)',
                              borderRadius: '8px',
                              padding: '8px 12px',
                              color: '#FFC000',
                              cursor: 'pointer',
                              transition: 'all 0.3s ease',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = 'rgba(255, 192, 0, 0.2)';
                              e.currentTarget.style.transform = 'scale(1.05)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'rgba(255, 192, 0, 0.1)';
                              e.currentTarget.style.transform = 'scale(1)';
                            }}
                            title="Edit"
                            onClick={() => navigate(`/edit-player/${player.id}`)}
                          >
                            <FontAwesomeIcon icon={faEdit} size="sm" />
                            <span style={{ fontSize: '12px', fontWeight: '500' }}>Edit</span>
                          </button>
                          <button
                            style={{
                              background: 'rgba(255, 75, 75, 0.1)',
                              border: '1px solid rgba(255, 75, 75, 0.3)',
                              borderRadius: '8px',
                              padding: '8px 12px',
                              color: '#ff4b4b',
                              cursor: 'pointer',
                              transition: 'all 0.3s ease',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = 'rgba(255, 75, 75, 0.2)';
                              e.currentTarget.style.transform = 'scale(1.05)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'rgba(255, 75, 75, 0.1)';
                              e.currentTarget.style.transform = 'scale(1)';
                            }}
                            title="Delete"
                            onClick={() => openDeleteModal(player)}
                          >
                            <FontAwesomeIcon icon={faTrash} size="sm" />
                            <span style={{ fontSize: '12px', fontWeight: '500' }}>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default ManagePlayers; 