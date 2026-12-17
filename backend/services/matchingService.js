// backend/services/matchingService.js
// Thin bridge between Node.js and the Python ML matching service.
// Node never re-implements the matching math - it always delegates
// the actual computation to the Python microservice, per the
// project's separation-of-concerns architecture (Node = orchestration,
// Python = ML).

const axios = require('axios');
require('dotenv').config();

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

const mlClient = axios.create({
  baseURL: ML_SERVICE_URL,
  timeout: 10000,
});

// ------------------------------------------------------------------
// Calls the Python /predict/match endpoint for two ride requests.
// rideA / rideB shape:
// { pickupLat, pickupLng, destLat, destLng, requestedTimeMinutes }
// ------------------------------------------------------------------
async function calculateMatchScore(rideA, rideB) {
  try {
    const { data } = await mlClient.post('/predict/match', { rideA, rideB });
    return data;
  } catch (err) {
    if (err.response) {
      // Python service responded with an error (e.g. bad input)
      const mlErr = new Error(err.response.data.error || 'ML service returned an error');
      mlErr.status = err.response.status;
      throw mlErr;
    }
    // Python service unreachable entirely
    const connErr = new Error('ML matching service is unavailable. Is it running on ML_SERVICE_URL?');
    connErr.status = 503;
    throw connErr;
  }
}

module.exports = { calculateMatchScore };