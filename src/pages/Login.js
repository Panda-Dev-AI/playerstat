import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { login } from '../services/api';
import { useAuth } from '../context/AuthContext';
import '../styles/Login.css';

function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showLoadingAnimation, setShowLoadingAnimation] = useState(false);
  const [animationError, setAnimationError] = useState('');
  
  const navigate = useNavigate();
  const { login: authLogin } = useAuth();
  
  // Refs for mouse effect
  const backgroundRef = useRef(null);
  const containerRef = useRef(null);
  const loadingOverlayRef = useRef(null);

  // Initialize state from localStorage on component mount
  useEffect(() => {
    const savedUsername = localStorage.getItem('rememberedUsername');
    const savedRememberMe = localStorage.getItem('rememberMe') === 'true';
    
    if (savedUsername && savedRememberMe) {
      setUsername(savedUsername);
      setRememberMe(true);
    }
  }, []);

  // Handle viewport height for mobile browsers
  useEffect(() => {
    const setVH = () => {
      // Set the value of the --vh custom property to the viewport height
      const vh = window.innerHeight * 0.01;
      document.documentElement.style.setProperty('--vh', `${vh}px`);
    };

    // Set the height initially and on resize
    setVH();
    window.addEventListener('resize', setVH);
    window.addEventListener('orientationchange', setVH);

    return () => {
      window.removeEventListener('resize', setVH);
      window.removeEventListener('orientationchange', setVH);
    };
  }, []);

  // Handle mouse movement effect
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!backgroundRef.current) return;
      
      // Calculate movement values - reduced strength for subtlety
      const moveX = (e.clientX - window.innerWidth / 2) / 50;
      const moveY = (e.clientY - window.innerHeight / 2) / 50;
      
      // Apply subtle parallax effect to background
      backgroundRef.current.style.transform = `translate(${moveX}px, ${moveY}px) scale(1.05)`;
      
      // Update CSS variables for the glow effect
      if (containerRef.current) {
        containerRef.current.style.setProperty('--x', `${e.clientX}px`);
        containerRef.current.style.setProperty('--y', `${e.clientY}px`);
      }
    };
    
    const handleMouseLeave = () => {
      if (!backgroundRef.current) return;
      
      // Reset background position when mouse leaves
      backgroundRef.current.style.transform = 'translate(0, 0) scale(1)';
    };

    window.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    console.log("Form submitted - attempting login");
    setError('');
    setAnimationError('');
    setLoading(true);
    
    // Show loading animation
    setShowLoadingAnimation(true);

    try {
      // Simulate longer loading for demo purposes (you can remove this setTimeout in production)
      setTimeout(async () => {
        try {
          const data = await login(username, password);
          console.log("Login successful", data);
          
          // Handle remember me functionality
          if (rememberMe) {
            localStorage.setItem('rememberedUsername', username);
            localStorage.setItem('rememberMe', 'true');
          } else {
            // Clear remembered credentials if "Remember Me" is unchecked
            localStorage.removeItem('rememberedUsername');
            localStorage.removeItem('rememberMe');
          }
          
          authLogin(data.access_token);
          
          // Keep showing animation for a moment before redirecting
          setTimeout(() => {
            navigate('/dashboard');
          }, 800);
        } catch (err) {
          console.error("Login failed", err);
          const errorMessage = err.message || err.error || 'Invalid username or password';
          setAnimationError(errorMessage);
          
          // Keep error visible for 2 seconds then fade out the animation
          setTimeout(() => {
            setShowLoadingAnimation(false);
            setLoading(false);
          }, 2000);
        }
      }, 1500);
    } catch (err) {
      console.error("Login failed", err);
      const errorMessage = err.message || err.error || 'Invalid username or password';
      setAnimationError(errorMessage);
      
      // Keep error visible for 2 seconds then fade out the animation
      setTimeout(() => {
        setShowLoadingAnimation(false);
        setLoading(false);
      }, 2000);
    }
  };

  // Toggle password visibility
  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  // Handle remember me toggle
  const handleRememberMeChange = () => {
    const newValue = !rememberMe;
    setRememberMe(newValue);
    
    // If unchecking, clear stored credentials
    if (!newValue) {
      localStorage.removeItem('rememberedUsername');
      localStorage.removeItem('rememberMe');
    }
  };

  // SVG Eye Icons
  const EyeOpen = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
      <circle cx="12" cy="12" r="3"></circle>
    </svg>
  );
  
  const EyeClosed = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
      <line x1="1" y1="1" x2="23" y2="23"></line>
    </svg>
  );

  return (
    <div className="login-container" ref={containerRef}>
      <div 
        className="background-image" 
        ref={backgroundRef}
      ></div>
      
      {showLoadingAnimation && (
        <div className="loading-overlay" ref={loadingOverlayRef}>
          <div className="loading-content">
            {!animationError ? (
              <>
                <div className="football-loader">
                  <div className="football">
                    <div className="football-pattern"></div>
                  </div>
                  <div className="loading-trail"></div>
                </div>
                <div className="loading-text">
                  <span>L</span>
                  <span>O</span>
                  <span>A</span>
                  <span>D</span>
                  <span>I</span>
                  <span>N</span>
                  <span>G</span>
                  <span>.</span>
                  <span>.</span>
                  <span>.</span>
                </div>
                <div className="loader-progress">
                  <div className="progress-bar"></div>
                </div>
              </>
            ) : (
              <div className="error-animation">
                <div className="error-icon">
                  <div className="error-x"></div>
                </div>
                <div className="error-message-animation">{animationError}</div>
                <div className="retry-button" onClick={() => {
                  setShowLoadingAnimation(false);
                  setLoading(false);
                  setAnimationError('');
                }}>
                  Try Again
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      
      <div className="header">
        <div className="logo">
          <span className="logo-text">PLAYER</span>
          <span className="logo-hyphen"> STAT - </span>
          <span className="logo-ai">AI</span>
        </div>
        <button className="contact-button">CONTACT US</button>
      </div>
      
      <div className="overlay-container">
        <div className="oval-overlay">
          <div className="login-form-container">
            <form onSubmit={handleSubmit}>
              <h2 className="login-heading">Sign in to access</h2>
              
              <div className="form-group">
                <input
                  type="text"
                  id="username"
                  placeholder="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  aria-label="Username"
                />
              </div>
              
              <div className="form-group">
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  aria-label="Password"
                />
                <button 
                  type="button" 
                  className="password-toggle"
                  onClick={togglePasswordVisibility}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOpen /> : <EyeClosed />}
                </button>
              </div>
              
              <div className="form-options">
                <div className="remember-me">
                  <input
                    type="checkbox"
                    id="remember"
                    checked={rememberMe}
                    onChange={handleRememberMeChange}
                  />
                  <label htmlFor="remember">Remember me</label>
                </div>
                <a href="#" className="forgot-password">Forgot Password?</a>
              </div>
              
              <button 
                type="submit" 
                className="sign-in-button" 
                disabled={loading}
              >
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
            </form>
          </div>
        </div>
      </div>
      
      <div className="powered-by">
        POWERED BY <a href="https://www.acufore.com" className="acufore-text" target="_blank" rel="noopener noreferrer">ACUFORE</a>
      </div>
    </div>
  );
}

export default Login;