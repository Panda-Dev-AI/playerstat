import axios from 'axios';

// Function to discover available API endpoints
const discoverApiEndpoints = async () => {
  const endpoints = [];

  // 1. Try localhost first (for local development)
  endpoints.push('http://192.168.5.50:5000/api');
  endpoints.push('http://127.0.0.1:5000/api');

  // 2. Try getting the IP from the current hostname
  const currentHost = window.location.hostname;
  if (currentHost !== 'localhost' && currentHost !== '127.0.0.1') {
    endpoints.push(`http://${currentHost}:5000/api`);
  }

  // 3. Try the last known working URL
  const knownApiUrl = localStorage.getItem('apiUrl');
  if (knownApiUrl && !endpoints.includes(knownApiUrl)) {
    endpoints.push(knownApiUrl);
  }

  // 4. Try to get the server's IP from the MQTT connection
  const mqttHost = localStorage.getItem('mqttHost');
  if (mqttHost && !endpoints.includes(`http://${mqttHost}:5000/api`)) {
    endpoints.push(`http://${mqttHost}:5000/api`);
  }

  // 5. Add any hardcoded fallback IPs (including your IP 192.168.5.50)
  const fallbackIps = ['192.168.5.130', '192.168.5.50'];
  fallbackIps.forEach(ip => {
    const url = `http://${ip}:5000/api`;
    if (!endpoints.includes(url)) {
      endpoints.push(url);
    }
  });

  return endpoints;
};

// Function to test an endpoint
const testEndpoint = async (url) => {
  try {
    const testApi = axios.create({ baseURL: url });
    await testApi.get('/players');
    return true;
  } catch (error) {
    // If we get a 404, the server is there but endpoint is wrong
    if (error.response?.status === 404) {
      return true;
    }
    return false;
  }
};

// Get working API URL
const getWorkingApiUrl = async () => {
  const endpoints = await discoverApiEndpoints();

  for (const endpoint of endpoints) {
    console.log('Trying endpoint:', endpoint);
    if (await testEndpoint(endpoint)) {
      console.log('Found working endpoint:', endpoint);
      return endpoint;
    }
  }

  throw new Error('No working API endpoint found');
};

// Initial API instance
let api = axios.create({
  baseURL: localStorage.getItem('apiUrl') || 'http://localhost:5000/api'
});

// Function to initialize API
export const initializeApi = async () => {
  try {
    const workingUrl = await getWorkingApiUrl();

    // Update API instance with working URL
    api = axios.create({ baseURL: workingUrl });
    localStorage.setItem('apiUrl', workingUrl);

    // Add response interceptor for error handling
    api.interceptors.response.use(
      (response) => response,
      async (error) => {
        // If we get a connection error, try to rediscover the endpoint
        if (error.code === 'ERR_NETWORK' || error.code === 'ECONNABORTED') {
          try {
            const newUrl = await getWorkingApiUrl();
            if (newUrl !== api.defaults.baseURL) {
              // Update API instance with new URL
              api = axios.create({ baseURL: newUrl });
              localStorage.setItem('apiUrl', newUrl);

              // Retry the failed request with new URL
              const newConfig = {
                ...error.config,
                baseURL: newUrl
              };
              return axios(newConfig);
            }
          } catch (discoveryError) {
            console.error('Failed to discover new API endpoint:', discoveryError);
          }
        }

        console.error('API Error:', {
          endpoint: error.config?.url,
          method: error.config?.method,
          status: error.response?.status,
          message: error.message
        });
        throw error;
      }
    );

    return workingUrl;
  } catch (error) {
    console.error('API initialization failed:', error);
    throw error;
  }
};

// API methods using the configured instance
export const login = async (username, password) => {
  try {
    const response = await api.post('/auth/login', { username, password });
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : error;
  }
};

export const getDashboardData = async () => {
  try {
    const response = await api.get('/dashboard/');
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : error;
  }
};

// Players API methods
export const getPlayers = async () => {
  try {
    const response = await api.get('/players');
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const addPlayer = async (playerData) => {
  try {
    const formData = new FormData();

    // Add all player data to formData
    Object.keys(playerData).forEach(key => {
      if (key === 'image' && playerData[key]) {
        formData.append('image', playerData[key]);
      } else {
        formData.append(key, playerData[key]);
      }
    });

    const response = await api.post('/players', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  } catch (error) {
    throw error;
  }
};

export async function deletePlayer(playerId) {
  const response = await fetch(`${process.env.REACT_APP_API_URL}/api/players/${playerId}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error('Failed to delete player');
  }
  return true;
}

export const updatePlayer = async (id, playerData) => {
  const formData = new FormData();
  Object.keys(playerData).forEach(key => {
    if (key === 'image' && playerData[key]) {
      formData.append('image', playerData[key]);
    } else {
      formData.append(key, playerData[key]);
    }
  });
  const response = await api.put(`/players/${id}`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    withCredentials: true,
  });
  return response.data;
};

// Devices API methods
export const getDevices = async (retryCount = 3) => {
  for (let attempt = 0; attempt < retryCount; attempt++) {
    try {
      const response = await api.get('/devices/list');
      // Handle both array and object responses
      const data = response.data;
      return Array.isArray(data) ? data : (data?.devices || []);
    } catch (error) {
      if (error.code === 'ERR_NETWORK' || error.code === 'ECONNABORTED') {
        // If it's a network error and we have more attempts, try to rediscover endpoint
        if (attempt < retryCount - 1) {
          try {
            const newUrl = await getWorkingApiUrl();
            if (newUrl !== api.defaults.baseURL) {
              api = axios.create({ baseURL: newUrl });
              localStorage.setItem('apiUrl', newUrl);
              continue; // Try again with new URL
            }
          } catch (discoveryError) {
            console.error('Failed to discover new API endpoint:', discoveryError);
          }
        }
      }

      // If it's the last attempt or not a network error, throw
      if (attempt === retryCount - 1) {
        throw error;
      }

      // Wait a bit before retrying
      await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
};

// Get only PM type devices
export const getPMDevices = async (retryCount = 3) => {
  for (let attempt = 0; attempt < retryCount; attempt++) {
    try {
      const response = await api.get('/devices/list?type=PM');
      const data = response.data;
      return Array.isArray(data) ? data : (data?.devices || []);
    } catch (error) {
      if (error.code === 'ERR_NETWORK' || error.code === 'ECONNABORTED') {
        if (attempt < retryCount - 1) {
          try {
            const newUrl = await getWorkingApiUrl();
            if (newUrl !== api.defaults.baseURL) {
              api = axios.create({ baseURL: newUrl });
              localStorage.setItem('apiUrl', newUrl);
              continue;
            }
          } catch (discoveryError) {
            console.error('Failed to discover new API endpoint:', discoveryError);
          }
        }
      }
      if (attempt === retryCount - 1) throw error;
      await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
};

// Export API instance and methods
export default api;