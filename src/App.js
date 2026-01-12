import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import LiveTracking from './components/LiveTracking';
import LiveInsights from './components/LiveInsights';
import PlayerDirectory from './components/PlayerDirectory';
import PlayerAnalysis from './components/PlayerAnalysis';
import SubHostManagement from './pages/SubHostManagement';
import Subhosts from './pages/Subhosts';
import TestMode from './pages/TestMode';
import TrackPlayerLive from './pages/TrackPlayerLive';
import DeviceManagement from './pages/DeviceManagement';
import MLData from './pages/MLData';
import Graph from './pages/Graph';
import AddPlayer from './pages/AddPlayer';
import ManagePlayers from './components/ManagePlayers';
import EditPlayer from './pages/EditPlayer';
import { AuthProvider, useAuth } from './context/AuthContext';
import { initializeApi } from './services/api'; // Import the API initialization function
// Import MatchLineup
import MatchLineup from './pages/MatchLineup';

// Add to your routes
// Protected route component
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" />;
  }

  return children;
};

// Main App wrapper that initializes the API
const AppWithApiInit = () => {
  const [isApiInitialized, setIsApiInitialized] = useState(false);
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    // Initialize the API when the app loads
    initializeApi()
      .then(apiUrl => {
        console.log('API initialized successfully with URL:', apiUrl);
        setIsApiInitialized(true);
      })
      .catch(error => {
        console.error('API initialization failed:', error);
        setApiError(error);
        setIsApiInitialized(true); // Still set to true so we can show error state
      });
  }, []);

  if (!isApiInitialized) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        backgroundColor: '#1a1a1a',
        color: '#ffffff'
      }}>
        <div style={{ textAlign: 'center' }}>
          <h2>Initializing...</h2>
          <p>Please wait while we connect to the server</p>
        </div>
      </div>
    );
  }

  if (apiError) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        backgroundColor: '#1a1a1a',
        color: '#ffffff'
      }}>
        <div style={{ textAlign: 'center' }}>
          <h2>Connection Error</h2>
          <p>Unable to connect to the server. Please try again later.</p>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: '10px 20px',
              backgroundColor: '#E77B00',
              border: 'none',
              borderRadius: '4px',
              color: '#ffffff',
              cursor: 'pointer',
              marginTop: '20px'
            }}
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <div className="App">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          {/* New routes for the additional pages */}
          <Route
            path="/live-tracking"
            element={
              <ProtectedRoute>
                <LiveTracking />
              </ProtectedRoute>
            }
          />
          <Route
            path="/live-insights"
            element={
              <ProtectedRoute>
                <LiveInsights />
              </ProtectedRoute>
            }
          />
          <Route
            path="/player-directory"
            element={
              <ProtectedRoute>
                <PlayerDirectory />
              </ProtectedRoute>
            }
          />
          <Route
            path="/player-analysis"
            element={
              <ProtectedRoute>
                <PlayerAnalysis />
              </ProtectedRoute>
            }
          />

          <Route
            path="/test-mode"
            element={
              <ProtectedRoute>
                <TestMode />
              </ProtectedRoute>
            }
          />
          <Route
            path="/track-player-live"
            element={
              <ProtectedRoute>
                <TrackPlayerLive />
              </ProtectedRoute>
            }
          />
          <Route
            path="/device-management"
            element={
              <ProtectedRoute>
                <DeviceManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/host-management/subhost/:id"
            element={
              <ProtectedRoute>
                <SubHostManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/subhosts"
            element={
              <ProtectedRoute>
                <Subhosts />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ml-data"
            element={
              <ProtectedRoute>
                <MLData />
              </ProtectedRoute>
            }
          />
          <Route
            path="/graph"
            element={
              <ProtectedRoute>
                <Graph />
              </ProtectedRoute>
            }
          />
          <Route path="/add-player" element={<AddPlayer />} />
          <Route
            path="/manage-players"
            element={
              <ProtectedRoute>
                <ManagePlayers />
              </ProtectedRoute>
            }
          />
          <Route
            path="/edit-player/:id"
            element={
              <ProtectedRoute>
                <EditPlayer />
              </ProtectedRoute>
            }
          />

          {/* Add MatchLineup route here */}
          <Route
            path="/match-lineup"
            element={
              <ProtectedRoute>
                <MatchLineup />
              </ProtectedRoute>
            }
          />

          {/* Catch-all route to redirect to login */}
          <Route path="*" element={<Navigate to="/login" />} />
        </Routes>
      </div>
    </Router>
  );
};

function App() {
  return (
    <AuthProvider>
      <AppWithApiInit />
    </AuthProvider>
  );
}

export default App;