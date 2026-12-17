// backend/services/demandService.js
// Bridges to the Python ML service's demand prediction endpoints.

const axios = require('axios');
require('dotenv').config();

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';
const mlClient = axios.create({ baseURL: ML_SERVICE_URL, timeout: 10000 });

function handleMlError(err) {
  if (err.response) {
    const mlErr = new Error(err.response.data.error || 'ML service returned an error');
    mlErr.status = err.response.status;
    throw mlErr;
  }
  const connErr = new Error('ML demand service is unavailable. Is the Python service running?');
  connErr.status = 503;
  throw connErr;
}

async function predictDemand(zoneName, hour, dayOfWeek) {
  try {
    const { data } = await mlClient.post('/predict/demand', { zoneName, hour, dayOfWeek });
    return data;
  } catch (err) {
    handleMlError(err);
  }
}

async function predictAllZones(hour, dayOfWeek) {
  try {
    const { data } = await mlClient.get('/predict/demand/all', { params: { hour, dayOfWeek } });
    return data.zones;
  } catch (err) {
    handleMlError(err);
  }
}

module.exports = { predictDemand, predictAllZones };