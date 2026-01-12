import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Layout from '../components/Layout';
import api, { getPlayers, updatePlayer } from '../services/api';
import '../styles/AddPlayer.css';

const countryOptions = [
  "Afghanistan", "Albania", "Algeria", "Andorra", "Angola", "Antigua and Barbuda", "Argentina", "Armenia", "Australia", "Austria", "Azerbaijan",
  "Bahamas", "Bahrain", "Bangladesh", "Barbados", "Belarus", "Belgium", "Belize", "Benin", "Bhutan", "Bolivia", "Bosnia and Herzegovina", "Botswana", "Brazil", "Brunei", "Bulgaria", "Burkina Faso", "Burundi",
  "Cabo Verde", "Cambodia", "Cameroon", "Canada", "Central African Republic", "Chad", "Chile", "China", "Colombia", "Comoros", "Congo, Democratic Republic of the", "Congo, Republic of the", "Costa Rica", "Cote d'Ivoire", "Croatia", "Cuba", "Cyprus", "Czech Republic",
  "Denmark", "Djibouti", "Dominica", "Dominican Republic",
  "Ecuador", "Egypt", "El Salvador", "Equatorial Guinea", "Eritrea", "Estonia", "Eswatini", "Ethiopia",
  "Fiji", "Finland", "France",
  "Gabon", "Gambia", "Georgia", "Germany", "Ghana", "Greece", "Grenada", "Guatemala", "Guinea", "Guinea-Bissau", "Guyana",
  "Haiti", "Honduras", "Hungary",
  "Iceland", "India", "Indonesia", "Iran", "Iraq", "Ireland", "Israel", "Italy",
  "Jamaica", "Japan", "Jordan",
  "Kazakhstan", "Kenya", "Kiribati", "Korea, North", "Korea, South", "Kosovo", "Kuwait", "Kyrgyzstan",
  "Laos", "Latvia", "Lebanon", "Lesotho", "Liberia", "Libya", "Liechtenstein", "Lithuania", "Luxembourg",
  "Madagascar", "Malawi", "Malaysia", "Maldives", "Mali", "Malta", "Marshall Islands", "Mauritania", "Mauritius", "Mexico", "Micronesia", "Moldova", "Monaco", "Mongolia", "Montenegro", "Morocco", "Mozambique", "Myanmar (Burma)",
  "Namibia", "Nauru", "Nepal", "Netherlands", "New Zealand", "Nicaragua", "Niger", "Nigeria", "North Macedonia", "Norway",
  "Oman",
  "Pakistan", "Palau", "Palestine", "Panama", "Papua New Guinea", "Paraguay", "Peru", "Philippines", "Poland", "Portugal",
  "Qatar",
  "Romania", "Russia", "Rwanda",
  "Saint Kitts and Nevis", "Saint Lucia", "Saint Vincent and the Grenadines", "Samoa", "San Marino", "Sao Tome and Principe", "Saudi Arabia", "Senegal", "Serbia", "Seychelles", "Sierra Leone", "Singapore", "Slovakia", "Slovenia", "Solomon Islands", "Somalia", "South Africa", "South Sudan", "Spain", "Sri Lanka", "Sudan", "Suriname", "Sweden", "Switzerland", "Syria",
  "Taiwan", "Tajikistan", "Tanzania", "Thailand", "Timor-Leste", "Togo", "Tonga", "Trinidad and Tobago", "Tunisia", "Turkey", "Turkmenistan", "Tuvalu",
  "Uganda", "Ukraine", "United Arab Emirates", "United Kingdom", "United States", "Uruguay", "Uzbekistan",
  "Vanuatu", "Vatican City", "Venezuela", "Vietnam",
  "Yemen",
  "Zambia", "Zimbabwe"
];

const EditPlayer = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    age: '',
    weight: '',
    height: '',
    gender: 'M',
    position: '',
    jerseyNumber: '',
    matchRole: '',
    country: '',
    image: null
  });
  const [notification, setNotification] = useState({ show: false, message: '', type: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [playerImage, setPlayerImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  useEffect(() => {
    const fetchPlayer = async () => {
      setLoading(true);
      try {
        const players = await getPlayers();
        const found = players.find(p => String(p.id) === String(id));
        if (found) {
          setForm({
            name: found.name || '',
            age: found.age || '',
            weight: found.weight || '',
            height: found.height || '',
            gender: found.gender || 'M',
            position: found.position || '',
            jerseyNumber: found.jersey_number || found.jerseyNumber || '',
            matchRole: found.match_role || found.matchRole || '',
            country: found.country || '',
            image: null
          });
          setPlayerImage(found.image_path || null);
          // Build preview URL if there is an existing image
          if (found.image_path) {
            const base = api.defaults.baseURL ? api.defaults.baseURL.replace('/api', '') : `${window.location.protocol}//${window.location.hostname}:5000`;
            setPreviewUrl(`${base}/uploads/player_images/${found.image_path}`);
          } else {
            setPreviewUrl(null);
          }
        } else {
          setNotification({ show: true, message: 'Player not found', type: 'error' });
        }
      } catch (e) {
        setNotification({ show: true, message: 'Failed to fetch player', type: 'error' });
      }
      setLoading(false);
    };
    fetchPlayer();
  }, [id]);

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: files ? files[0] : value
    }));
    // If an image file was selected, show preview
    if (e.target.name === 'image' && e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await updatePlayer(id, form);
      setNotification({ show: true, message: 'Player updated successfully!', type: 'success' });
      setTimeout(() => {
        setNotification({ show: false, message: '', type: '' });
        navigate('/manage-players');
      }, 1500);
    } catch (error) {
      setNotification({ show: true, message: 'Failed to update player. Please try again.', type: 'error' });
      setTimeout(() => setNotification({ show: false, message: '', type: '' }), 2500);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) return <Layout pageTitle="EDIT PLAYER"><div className="apc-add-player-outer"><div className="apc-add-player-card">Loading...</div></div></Layout>;

  return (
    <Layout pageTitle="EDIT PLAYER">
      <div className="apc-add-player-outer">
        <div className="apc-add-player-card">
          <h2 className="apc-add-title"></h2>
          <form className="apc-form" onSubmit={handleSubmit}>
            <div className="apc-form-grid">
              <div className="apc-form-group">
                <label>Name</label>
                <input type="text" name="name" value={form.name} onChange={handleChange} placeholder="Enter player name" required />
              </div>
              <div className="apc-form-group">
                <label>Age</label>
                <input type="number" name="age" value={form.age} onChange={handleChange} placeholder="Enter age in years" required />
              </div>
              <div className="apc-form-group">
                <label>Weight (kg)</label>
                <input type="number" step="0.01" name="weight" value={form.weight} onChange={handleChange} placeholder="Enter weight" required />
              </div>
              <div className="apc-form-group">
                <label>Height (cm)</label>
                <input type="number" step="0.01" name="height" value={form.height} onChange={handleChange} placeholder="Enter height" required />
              </div>
              <div className="apc-form-group">
                <label>Gender</label>
                <select name="gender" value={form.gender} onChange={handleChange} required>
                  <option value="M">Male</option>
                  <option value="F">Female</option>
                </select>
              </div>
              <div className="apc-form-group">
                <label>Position</label>
                <select name="position" value={form.position} onChange={handleChange} required>
                  <option value="">Select position</option>
                  <option value="Goalkeeper">Goalkeeper</option>
                  <option value="Defender">Defender</option>
                  <option value="Midfielder">Midfielder</option>
                  <option value="Forward">Forward</option>
                </select>
              </div>
              <div className="apc-form-group">
                <label>Match Role</label>
                <select name="matchRole" value={form.matchRole} onChange={handleChange}>
                  <option value="">Select role</option>
                  <option value="Starter">Starting</option>
                  <option value="Substitute">Substitute</option>
                  <option value="Captain">Not in Squad</option>
                </select>
              </div>
              <div className="apc-form-group">
                <label>Jersey Number</label>
                <input type="number" name="jerseyNumber" value={form.jerseyNumber} onChange={handleChange} placeholder="Enter jersey number" required />
              </div>
              <div className="apc-form-group">
                <label>Country</label>
                <select name="country" value={form.country} onChange={handleChange} required>
                  <option value="">Select country</option>
                  {countryOptions.map((country) => (
                    <option key={country} value={country}>{country}</option>
                  ))}
                </select>
              </div>
              <div className="apc-form-group">
                <label>Player Image</label>
                {previewUrl && (
                  <div style={{ marginBottom: '8px' }}>
                    <img src={previewUrl} alt="player" style={{ maxWidth: '120px', maxHeight: '120px', borderRadius: '8px', objectFit: 'cover' }} />
                  </div>
                )}
                <input type="file" name="image" accept="image/*" onChange={handleChange} className="apc-file-input" />
              </div>
            </div>
            <div className="apc-form-actions">
              <button type="button" className="apc-cancel-btn" onClick={() => navigate('/manage-players')}>Cancel</button>
              <button type="submit" className="apc-submit-btn" disabled={isSubmitting}>{isSubmitting ? 'Updating...' : 'Update Player'}</button>
            </div>
          </form>
        </div>
        {notification.show && (
          <div className={`apc-toast apc-toast-${notification.type}`}>
            <div className="apc-toast-icon">
              {notification.type === 'success' ? (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round"/></svg>
              ) : (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><circle cx="12" cy="16" r="1"/></svg>
              )}
            </div>
            <div className="apc-toast-message">{notification.message}</div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default EditPlayer; 