// Layout.js
import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../styles/Layout.css';
import searchIcon from '../images/searchicon.png';
import liveBroadcastIcon from '../images/live-broadcast.png';
import messageIcon from '../images/message-icon.png';
import notificationIcon from '../images/notification-icon.png';
import coachImage from '../images/coach.png';
import devicesImg from '../images/devices_img.png';
import arrowDownIcon from '../images/arrow-down.png';
import api from '../services/api'; // Import API service
import mqtt from 'mqtt';
// import TMDeviceImg from '../images/TM_Device.png';
// import PMDeviceImg from '../images/PM_Device.png';

// Import navbar icons
import collapseIcon from '../images/collapse-icon.png';
import expandIcon from '../images/collapse-icon.png';
import gridIcon from '../images/grid-icon.png';
import plusLiveIcon from '../images/plus-live-icon.png';
import waterBottleIcon from '../images/water-bottle-icon.png';
import runnerIcon from '../images/runner-icon.png';
import teamIcon from '../images/team-icon.png';
import logoutIcon from '../images/logout-icon.png';

// MQTT Configuration
const MQTT_CLIENT_ID = 'layout-dashboard-' + Math.random().toString(16).substring(2, 8);
const MQTT_TOPICS = ['+/unitStatus'];

function Layout({ children, pageTitle, pageSubtitle }) {
  // Navigation hooks
  const navigate = useNavigate();
  const location = useLocation();

  // State to track if sidebar is collapsed
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  // State for mobile menu
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  // State to store the current greeting
  const [greeting, setGreeting] = useState('');
  // State for profile dropdown
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  // State for test mode toggle
  const [isTestModeEnabled, setIsTestModeEnabled] = useState(false);
  // State for devices
  const [devices, setDevices] = useState([]);
  // Add new state variables for loading and error
  const [isLoadingDevices, setIsLoadingDevices] = useState(true);
  const [deviceError, setDeviceError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const MAX_RETRIES = 3;
  const POLLING_INTERVAL = 5000; // Changed from 30000 to 5000 ms (5 seconds)
  // State for players
  const [players, setPlayers] = useState([]);
  // State for device status
  const [deviceStatus, setDeviceStatus] = useState(() => {
    const initialStatus = {};
    for (let i = 1; i <= 11; i++) {
      initialStatus[`TM${i.toString().padStart(3, '0')}`] = 'offline';
      initialStatus[`PM${i.toString().padStart(3, '0')}`] = 'offline';
    }
    return initialStatus;
  });
  // State for MQTT
  const [mqttClient, setMqttClient] = useState(null);
  // Add state for notifications
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);

  // Navigation items configuration
  const navItems = [
    { path: '/dashboard', title: 'DASHBOARD', icon: 'dashboard-icon' },
    { path: '/live-tracking', title: 'LIVE PLAYER TRACKING', icon: 'tracking-icon' },
    { path: '/live-insights', title: 'LIVE PLAYER INSIGHTS', icon: 'insights-icon' },
    { path: '/player-directory', title: 'PLAYER DIRECTORY', icon: 'directory-icon' },
    { path: '/player-analysis', title: 'PLAYER ANALYSIS', icon: 'analysis-icon' }
  ];

  // Update greeting based on time of day
  useEffect(() => {
    const updateGreeting = () => {
      const currentHour = new Date().getHours();

      if (currentHour >= 5 && currentHour < 12) {
        setGreeting('GOOD MORNING');
      } else if (currentHour >= 12 && currentHour < 18) {
        setGreeting('GOOD AFTERNOON');
      } else {
        setGreeting('GOOD EVENING');
      }
    };

    // Set initial greeting
    updateGreeting();

    // Optional: Update greeting every minute in case user is active during a time change
    const intervalId = setInterval(updateGreeting, 60000);

    // Clean up interval on component unmount
    return () => clearInterval(intervalId);
  }, []);

  // Handle clicking outside dropdown to close it
  useEffect(() => {
    const handleClickOutside = (event) => {
      const profileContainer = document.querySelector('.profile-container');

      if (isProfileDropdownOpen &&
        profileContainer &&
        !profileContainer.contains(event.target)) {
        setIsProfileDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isProfileDropdownOpen]);

  // Toggle sidebar state
  const toggleSidebar = () => {
    setIsSidebarCollapsed(!isSidebarCollapsed);
  };

  // Toggle profile dropdown
  const toggleProfileDropdown = () => {
    setIsProfileDropdownOpen(!isProfileDropdownOpen);
  };

  // Toggle test mode
  const toggleTestMode = () => {
    // Get the new state (opposite of current)
    const newTestModeState = !isTestModeEnabled;

    // Update the state
    setIsTestModeEnabled(newTestModeState);

    // Navigate based on the new state
    if (newTestModeState) {
      // If enabling test mode, navigate to the test mode page
      navigate('/test-mode');
    } else {
      // If disabling test mode, go back to dashboard
      navigate('/dashboard');
    }

    // Close the dropdown
    setIsProfileDropdownOpen(false);
  };

  // Effect to synchronize test mode state with current route
  useEffect(() => {
    // Check if current path is test mode or track player live
    const isTestModePage = location.pathname === '/test-mode';
    const isTrackPlayerLivePage = location.pathname === '/track-player-live';

    // Update test mode state to match the current route
    if ((isTestModePage || isTrackPlayerLivePage) && !isTestModeEnabled) {
      setIsTestModeEnabled(true);
    } else if (!isTestModePage && !isTrackPlayerLivePage && isTestModeEnabled) {
      setIsTestModeEnabled(false);
    }
  }, [location.pathname, isTestModeEnabled]);

  // Toggle mobile menu
  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  // Close mobile menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isMobileMenuOpen && !event.target.closest('.mobile-menu') && !event.target.closest('.hamburger-menu')) {
        setIsMobileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isMobileMenuOpen]);

  // Define fetchDevices function outside useEffect
  const fetchDevices = async (isRetry = false) => {
    if (!isRetry) {
      setRetryCount(0);
    }
    setIsLoadingDevices(true);
    setDeviceError(null);

    try {
      const response = await api.get('/devices');
      if (response.data) {
        setDevices(response.data);
        setRetryCount(0);
        setIsLoadingDevices(false);
      } else if (retryCount < MAX_RETRIES) {
        setRetryCount(prev => prev + 1);
        setTimeout(() => fetchDevices(true), 2000);
      } else {
        setIsLoadingDevices(false);
      }
    } catch (error) {
      console.error('Error fetching devices:', error);
      if (retryCount < MAX_RETRIES) {
        setRetryCount(prev => prev + 1);
        setTimeout(() => fetchDevices(true), 2000);
      } else {
        setIsLoadingDevices(false);
      }
    }
  };

  // Listen for player assignment events
  useEffect(() => {
    const handleDeviceUpdate = (event) => {
      if (event.detail && (event.detail.type === 'player-assigned' || event.detail.type === 'player-unassigned')) {
        fetchDevices();
      }
    };

    // Listen for both assignment and unassignment events
    window.addEventListener('player-assigned', handleDeviceUpdate);
    window.addEventListener('player-unassigned', handleDeviceUpdate);

    return () => {
      window.removeEventListener('player-assigned', handleDeviceUpdate);
      window.removeEventListener('player-unassigned', handleDeviceUpdate);
    };
  }, []);

  // Initial fetch of devices
  useEffect(() => {
    fetchDevices();
  }, []);

  // Function to dispatch player assignment event (call this when a player is assigned)
  const notifyPlayerAssignment = (type = 'player-assigned') => {
    window.dispatchEvent(new CustomEvent(type, {
      detail: { type: type }
    }));
  };

  // Export the notification functions to be used in other components
  window.notifyPlayerAssignment = notifyPlayerAssignment;
  window.notifyPlayerUnassignment = () => notifyPlayerAssignment('player-unassigned');

  // Fetch players on component mount
  useEffect(() => {
    const fetchPlayers = async () => {
      try {
        const response = await api.get('/players');
        if (response.data) {
          setPlayers(response.data);
        }
      } catch (error) {
        console.error('Error fetching players:', error);
      }
    };

    fetchPlayers();
  }, []);

  // Get the assigned player name for a device
  const getAssignedPlayerName = (device) => {
    if (!device.assigned_to) return 'Not assigned';
    const player = players.find(p => p.id === device.assigned_to);
    return player ? player.name : 'Not assigned';
  };

  // Navigation handler
  const handleNavigation = (path) => {
    navigate(path);
  };

  // Enhanced logout handler function with animation
  const handleLogout = () => {
    // Close dropdown if open
    setIsProfileDropdownOpen(false);

    // Clear local storage/session storage
    localStorage.clear();
    sessionStorage.clear();

    // Redirect to login page
    navigate('/login');
  };

  // Check if a navigation item is active
  const isActiveRoute = (path) => {
    return location.pathname === path;
  };

  // Function to navigate to live insights page
  const navigateToLiveInsights = () => {
    navigate('/live-insights');
  };

  // Initialize MQTT connection
  useEffect(() => {
    const currentHost = window.location.hostname;
    const mqttUrl = `mqtt://${currentHost}:8083`;

    // Create MQTT client
    const client = mqtt.connect(mqttUrl, {
      clientId: MQTT_CLIENT_ID,
      clean: true,
      connectTimeout: 4000,
      reconnectPeriod: 1000
    });

    // MQTT connection handlers
    client.on('connect', () => {
      console.log('Layout: Connected to MQTT broker');

      // Subscribe to unitStatus topics
      MQTT_TOPICS.forEach(topic => {
        client.subscribe(topic, (err) => {
          if (!err) {
            console.log(`Layout: Subscribed to ${topic}`);
          } else {
            console.error(`Layout: Failed to subscribe to ${topic}:`, err);
          }
        });
      });
    });

    // Handle message reception
    client.on('message', (topic, message) => {
      const payload = message.toString().trim();
      const [deviceId, sensorType] = topic.split('/');

      // Only process messages for unitStatus
      if (sensorType === 'unitStatus') {
        // Accept device IDs like TM001, PM001, etc.
        if (/^(TM|PM)\d{3}$/.test(deviceId)) {
          if (payload === "1" || payload === "0") {
            const newStatus = payload === "1" ? 'online' : 'offline';
            console.log(`Layout: Device ${deviceId} status changed to ${newStatus}`);
            setDeviceStatus(prev => ({
              ...prev,
              [deviceId]: newStatus
            }));
          } else {
            console.warn(`Layout: Invalid unitStatus value received for device ${deviceId}: ${payload}`);
          }
        }
      }
    });

    // Save client reference
    setMqttClient(client);

    // Cleanup on component unmount
    return () => {
      console.log('Layout: Cleaning up MQTT connection');
      if (client) {
        MQTT_TOPICS.forEach(topic => client.unsubscribe(topic));
        client.end();
      }
    };
  }, []);

  // Listen for low stat events
  useEffect(() => {
    const handleLowStat = (event) => {
      if (event.detail && event.detail.stats) {
        const player = event.detail.player || 'Unknown Player';
        setNotifications(prev => [
          ...prev,
          `Warning: Low ${event.detail.stats.join(', ')} detected for ${player}!`
        ]);
      }
    };
    window.addEventListener('low-player-stat', handleLowStat);
    return () => window.removeEventListener('low-player-stat', handleLowStat);
  }, []);

  return (
    <div className={`dashboard-container ${isTestModeEnabled ? 'test-mode' : ''}`}>
      <div className="logo-texts" onClick={() => navigate('/dashboard')} style={{ cursor: 'pointer' }}>
        <span className="player-text">PLAYER</span>
        <span className="stat-text">STAT - AI</span>
      </div>

      {/* Hamburger Menu Button - Only visible on mobile */}
      <div className="hamburger-menu" onClick={toggleMobileMenu}>
        <div className={`hamburger-line ${isMobileMenuOpen ? 'open' : ''}`}></div>
        <div className={`hamburger-line ${isMobileMenuOpen ? 'open' : ''}`}></div>
        <div className={`hamburger-line ${isMobileMenuOpen ? 'open' : ''}`}></div>
      </div>

      {/* Mobile Menu - Only visible on mobile */}
      <div className={`mobile-menu ${isMobileMenuOpen ? 'open' : ''}`}>
        <div className="mobile-menu-header">
          <div className="mobile-greeting">
            <div className="greeting-text">{greeting},</div>
            <div className="user-name">JOHN MATHEW</div>
          </div>
        </div>

        <div className="mobile-search">
          <img src={searchIcon} alt="Search" className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search for a player"
          />
        </div>

        <div className="mobile-menu-items">
          {navItems.map((item) => (
            <div
              key={item.path}
              className={`mobile-menu-item ${isActiveRoute(item.path) ? 'active' : ''}`}
              onClick={() => {
                handleNavigation(item.path);
                setIsMobileMenuOpen(false);
              }}
            >
              <div className={`menu-icon ${item.icon}`}></div>
              <span className="menu-text">{item.title}</span>
            </div>
          ))}

          <div className="mobile-menu-divider"></div>

          <div className="mobile-menu-item">
            <div className="menu-icon test-mode-icon"></div>
            <span className="menu-text">Developer Mode</span>
            <label className="toggle-switch">
              <input
                type="checkbox"
                checked={isTestModeEnabled}
                onChange={(e) => {
                  e.stopPropagation();
                  toggleTestMode();
                  setIsMobileMenuOpen(false);
                }}
              />
              <span className="toggle-slider"></span>
            </label>
          </div>

          <div className="mobile-menu-item" onClick={handleLogout}>
            <div className="menu-icon logout-icon"></div>
            <span className="menu-text">LOGOUT</span>
          </div>
        </div>
      </div>

      {/* Left Side Navbar with image icons - Hidden on mobile */}
      {!isSidebarCollapsed ? (
        <div className={`side-navbar`}>
          <div className="nav-item" onClick={toggleSidebar}>
            <div className="nav-icon-wrapper">
              <img src={collapseIcon} alt="Collapse" className="nav-icon" />
            </div>
          </div>
          <div className="nav-item" onClick={() => handleNavigation('/dashboard')}>
            <div className="nav-icon-wrapper">
              <img src={gridIcon} alt="Dashboard" className="nav-icon" />
            </div>
          </div>
          <div className="nav-item" onClick={() => handleNavigation('/live-tracking')}>
            <div className="nav-icon-wrapper live-nav-icon">
              <img src={plusLiveIcon} alt="Live" className="nav-icon" />
              <span className="live-tag">LIVE</span>
            </div>
          </div>
          <div className="nav-item" onClick={() => handleNavigation('/live-insights')}>
            <div className="nav-icon-wrapper">
              <img src={waterBottleIcon} alt="Hydration" className="nav-icon" />
            </div>
          </div>
          <div className="nav-item" onClick={() => handleNavigation('/player-directory')}>
            <div className="nav-icon-wrapper">
              <img src={runnerIcon} alt="Activity" className="nav-icon" />
            </div>
          </div>
          <div className="nav-item" onClick={() => handleNavigation('/player-analysis')}>
            <div className="nav-icon-wrapper">
              <img src={teamIcon} alt="Team" className="nav-icon" />
            </div>
          </div>
          <div className="nav-item bottom-nav-item" onClick={handleLogout}>
            <div className="nav-icon-wrapper">
              <img src={logoutIcon} alt="Logout" className="nav-icon" />
            </div>
          </div>
        </div>
      ) : (
        <div className={`collapsed-sidebar`}>
          <div className="collapsed-item-container">
            <div className="greeting-section">
              <div className="greeting-text">{greeting},</div>
              <div className="user-name">JOHN MATHEW</div>
              <div className="close-icon" onClick={toggleSidebar}>
                <span>✕</span>
              </div>
            </div>

            <div className="menu-divider"></div>

            {/* Dynamically render menu items */}
            {navItems.map((item) => (
              <div
                key={item.path}
                className={`menu-item ${isActiveRoute(item.path) ? 'active' : ''}`}
                onClick={() => handleNavigation(item.path)}
              >
                <div className={`menu-icon ${item.icon}`}></div>
                <span className="menu-text">{item.title}</span>
              </div>
            ))}

            {/* Logout item */}
            <div className="menu-item logout-item" onClick={handleLogout}>
              <div className="menu-icon logout-icon"></div>
              <span className="menu-text">LOGOUT</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area with Blur Effect - Now receives children */}
      <div className={`football-main-content`}>
        <div className="dashboard-heading-container">
          <h1 className="dashboard-heading">{pageTitle || "DASHBOARD"}</h1>
          {/* <p className="dashboard-subheading">{pageSubtitle || "Team Performance Overview"}</p> */}
        </div>

        {/* This is where page-specific content will be inserted */}
        <div className="content-container">
          {children}
        </div>
      </div>

      {/* Right Side Player Sidebar */}
      <div className={`player-sidebar`}>
        <div className="player-sidebar-header">
          <span className="player-roster-text">
            Devices
          </span>
        </div>
        <div className="player-list">
          {devices
            .filter(device => device.device_id && device.device_id.toUpperCase().startsWith('PM'))
            .map(device => {
              const deviceImg = devicesImg;
              return (
                <div
                  className="player-item"
                  key={device.device_id}
                  style={{ marginBottom: '50px' }}
                >
                  <div className="player-avatar-wrapper">
                    <img src={deviceImg} alt={`Device ${device.device_id}`} className="player-avatar" />
                    <div className="device-id">#{device.device_id}</div>
                    <div
                      className="status-dot"
                      style={{
                        position: 'absolute',
                        top: '-3px',
                        right: '-3px',
                        width: '12px',
                        height: '12px',
                        borderRadius: '50%',
                        backgroundColor: deviceStatus[device.device_id] === 'online' ? '#4ade80' : '#f87171',
                        border: '2px solid rgba(47, 53, 118, 0.8)',
                        zIndex: 3,
                        boxShadow: '0 0 5px rgba(0, 0, 0, 0.3)'
                      }}
                    />
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      <div className={`search-container`}>
        <img src={searchIcon} alt="Search" className="search-icon" />
        <input
          type="text"
          className="search-input"
          placeholder="Search for a player"
        />
      </div>

      {/* Added onClick handler to navigate to live-insights page */}
      <div
        className={`live-insights-container`}
        onClick={navigateToLiveInsights}
        style={{ cursor: 'pointer' }}  // Added cursor pointer to indicate it's clickable
      >
        <div className="live-icon-wrapper">
          <div className="red-circle"></div>
          <img src={liveBroadcastIcon} alt="Live" className="live-icon" />
        </div>
        <span className="live-text">Live Player Insights</span>
      </div>

      <div className={`top-right-container`}>
        <div className="action-icons-container">
          <div className="icon-circle">
            <img src={messageIcon} alt="Messages" className="action-icon" />
          </div>
          <div className="icon-circle" style={{ position: 'relative' }} onClick={() => setShowNotifications(v => !v)}>
            <img src={notificationIcon} alt="Notifications" className="action-icon" />
            {notifications.length > 0 && (
              <span style={{
                position: 'absolute',
                top: 2,
                right: 2,
                background: '#E74C3C',
                color: '#fff',
                borderRadius: '50%',
                width: 16,
                height: 16,
                fontSize: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 2
              }}>{notifications.length}</span>
            )}
            {/* Notification dropdown */}
            {showNotifications && (
              <div style={{
                position: 'absolute',
                top: 36,
                right: 0,
                background: '#222a44',
                color: '#fff',
                minWidth: 220,
                borderRadius: 8,
                boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                padding: 12,
                zIndex: 10
              }}>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>Notifications</div>
                {notifications.length === 0 ? (
                  <div style={{ color: '#aaa' }}>No notifications</div>
                ) : (
                  notifications.slice(-5).reverse().map((msg, idx) => (
                    <div key={idx} style={{ marginBottom: 6, fontSize: 13 }}>{msg}</div>
                  ))
                )}
                <button style={{ marginTop: 8, fontSize: 12, background: 'none', color: '#E74C3C', border: 'none', cursor: 'pointer' }} onClick={() => setNotifications([])}>Clear All</button>
              </div>
            )}
          </div>
        </div>

        {/* Added onClick handler to the entire profile container */}
        <div className="profile-container" onClick={toggleProfileDropdown}>
          <div className="profile-image-wrapper">
            <img src={coachImage} alt="John Mathew" className="profile-image" />
          </div>
          <div className="profile-info">
            <h3 className="profile-name">John Mathew</h3>
            <p className="profile-title">Admin</p>
          </div>
          <div className={`dropdown-icon-circle ${isProfileDropdownOpen ? 'active' : ''}`}>
            <img src={arrowDownIcon} alt="Menu" className="dropdown-icon" />
          </div>

          {/* Profile Dropdown Menu */}
          <div className={`profile-dropdown ${isProfileDropdownOpen ? 'active' : ''}`} onClick={(e) => e.stopPropagation()}>
            <div className="dropdown-item">
              <span>Profile Settings</span>
            </div>
            <div className="dropdown-item">
              <span>Account Settings</span>
            </div>
            <div className="dropdown-divider"></div>
            <div className="toggle-container">
              <span>Developer Mode</span>
              <label className="toggle-switch">
                <input
                  type="checkbox"
                  checked={isTestModeEnabled}
                  onChange={toggleTestMode}
                />
                <span className="toggle-slider"></span>
              </label>
            </div>
            <div className="dropdown-divider"></div>
            <div className="dropdown-item" onClick={handleLogout}>
              <span>Logout</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Layout;