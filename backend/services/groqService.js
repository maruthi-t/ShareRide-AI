// backend/services/groqService.js
//
// The generative AI layer. IMPORTANT SEPARATION OF CONCERNS (per spec):
// Groq NEVER computes numbers (match scores, fares, demand levels) -
// those come from the Python ML service (matching_model.py, etc).
// Groq only explains numbers it's GIVEN, in natural conversational
// language. This file passes real computed numbers INTO the prompt and
// instructs the model not to invent any others.
//
// GROQ_API_KEY lives ONLY here on the backend - never sent to frontend.

const axios = require('axios');
require('dotenv').config();

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

const groqClient = axios.create({
  baseURL: 'https://api.groq.com/openai/v1',
  timeout: 15000,
});

const LANGUAGE_NAMES = {
  en: 'English', kn: 'Kannada', hi: 'Hindi',
  te: 'Telugu', ta: 'Tamil', ml: 'Malayalam',
};

// ------------------------------------------------------------------
// Low-level call to Groq's chat completions endpoint (OpenAI-compatible).
// ------------------------------------------------------------------
async function callGroq(messages, options = {}) {
  if (!GROQ_API_KEY) {
    const err = new Error('GROQ_API_KEY is not configured on the server (.env)');
    err.status = 500;
    throw err;
  }

  try {
    const { data } = await groqClient.post(
      '/chat/completions',
      {
        model: GROQ_MODEL,
        messages,
        temperature: options.temperature ?? 0.4,
        max_tokens: options.maxTokens ?? 400,
      },
      { headers: { Authorization: `Bearer ${GROQ_API_KEY}` } }
    );
    return data.choices[0].message.content.trim();
  } catch (err) {
    if (err.response) {
      const groqErr = new Error(err.response.data?.error?.message || 'Groq API error');
      groqErr.status = err.response.status;
      throw groqErr;
    }
    const connErr = new Error('Could not reach Groq API');
    connErr.status = 503;
    throw connErr;
  }
}

// ------------------------------------------------------------------
// Builds the system prompt for general ShareBot conversation.
// accountContext (if present) is REAL data pulled from the database
// by the controller - Groq is told to only use this, never invent ride/
// driver details of its own.
// ------------------------------------------------------------------
function buildSystemPrompt(language, accountContext) {
  const langName = LANGUAGE_NAMES[language] || 'English';
  const contextBlock = accountContext
    ? `Real data for this user's current ride:\n${JSON.stringify(accountContext, null, 2)}`
    : 'No active ride found for this user right now.';

  return `You are ShareBot, the AI assistant inside ShareRide-AI, an AI-powered shared-ride booking platform. Be honest and accurate about how the platform works if asked directly.

Answer concisely and helpfully (max ~80 words unless more detail is truly needed). Respond in ${langName}.

Rules:
- NEVER invent ride details, driver names, fares, or match scores that aren't given to you below.
- If asked about "my ride" / "my driver" and no context is given below, say honestly that no active ride was found - do not make one up.
- For general questions, answer strictly from the DOCUMENTED FEATURES below - this is how THIS specific app actually works, not generic ride-sharing knowledge. Don't describe features this app doesn't have (no live chat with driver, no in-app wallet, no promo codes, no multi-stop rides).
- Be warm and simple, not robotic.

DOCUMENTED FEATURES OF SHARERIDE-AI:
- Booking: passenger enters pickup + destination (searched via OpenStreetMap), picks a vehicle type (Bike/Auto/Car/SUV), and chooses Normal or Shared ride.
- AI matching: for Shared rides, an AI model scores potential co-passengers on route overlap, pickup distance, and pickup timing to produce a match score (0-100%). Passenger reviews the match and confirms before a driver is assigned.
- Fare: calculated from real distance and time (via routing), vehicle type, and current pricing rules. Shared rides cost roughly 35% less per passenger than a Normal ride on the same route, since the fare splits.
- Ride lifecycle: once matched/accepted, a ride moves through Driver Assigned -> Driver Arriving -> Driver Arrived -> Ride Started -> Ride Completed. The driver updates each stage from their dashboard.
- Cancelling a ride: a passenger or driver can cancel an active ride from the "My Rides" page (a Cancel button appears there) any time before the ride reaches Ride Started. A scheduled (future-dated) ride can be cancelled from the Scheduled Rides page the same way.
- Scheduled rides: a passenger can book a ride in advance for a future date/time; the system checks every minute and reminds/converts it into a live ride request as the time approaches.
- Driver verification: a new driver must upload 5 documents (Driving Licence, RC Book, Insurance, ID Proof, Photo). An admin manually reviews and approves each one before the driver's account becomes Verified and they can accept rides.
- Safety/SOS: one tap sends an email with the user's live location to every saved emergency contact. It does NOT contact police or ambulance directly - users are told to call local emergency services themselves for real emergencies.
- Report an Issue: passengers and drivers can file a complaint (Safety, Fare, Driver Behaviour, Passenger Behaviour, App Issue, Other); an AI classifier auto-tags the category if the user doesn't pick one, and an admin resolves it.
- Insurance: this platform does not currently provide its own insurance coverage - the Insurance & Safety page explains this openly.
- Languages: the app supports English, Hindi, Kannada, Tamil, Telugu, and Malayalam.

ACCOUNT CONTEXT:
${contextBlock}`;
}

// ------------------------------------------------------------------
// Main ShareBot conversational reply.
// ------------------------------------------------------------------
async function generateChatReply({ userMessage, language, accountContext, recentHistory }) {
  const messages = [{ role: 'system', content: buildSystemPrompt(language, accountContext) }];

  if (recentHistory && recentHistory.length > 0) {
    for (const turn of recentHistory) {
      messages.push({
        role: turn.sender === 'USER' ? 'user' : 'assistant',
        content: turn.message_text,
      });
    }
  }

  messages.push({ role: 'user', content: userMessage });

  return callGroq(messages, { temperature: 0.5, maxTokens: 300 });
}

// ------------------------------------------------------------------
// Explains a numeric AI match result (from matchingService/Python) in
// natural language. Never called to CALCULATE a score - only to explain
// one that already exists.
// ------------------------------------------------------------------
async function explainMatchScore(matchResult, language = 'en') {
  const langName = LANGUAGE_NAMES[language] || 'English';
  const prompt = `A ride-matching AI computed these REAL compatibility factors between two passengers:
Pickup compatibility: ${matchResult.factors.pickupCompatibility}%
Route overlap: ${matchResult.factors.routeOverlap}%
Time compatibility: ${matchResult.factors.timeCompatibility}%
Destination similarity: ${matchResult.factors.destinationSimilarity}%
Detour compatibility: ${matchResult.factors.detourCompatibility}%
Overall match score: ${matchResult.matchScore}%

Write ONE short, friendly sentence (max 30 words) explaining WHY these two passengers matched well (or poorly, if the score is low). Use ONLY the numbers above - never invent additional numbers. Respond in ${langName}.`;

  const messages = [
    { role: 'system', content: 'You are ShareBot for ShareRide-AI. You explain AI ride-matching results factually and concisely, using only the numbers you are given.' },
    { role: 'user', content: prompt },
  ];

  return callGroq(messages, { temperature: 0.3, maxTokens: 100 });
}

// ------------------------------------------------------------------
// Explains a numeric fare result (from fareService) in natural language.
// ------------------------------------------------------------------
async function explainFare(fareResult, language = 'en') {
  const langName = LANGUAGE_NAMES[language] || 'English';
  const prompt = `A fare estimation system computed this REAL result for a ${fareResult.vehicleType} ride:
Distance: ${fareResult.distanceKm} km
Duration: ${fareResult.durationMinutes} minutes
Base fare: Rs.${fareResult.breakdown.baseFare}
Distance fare: Rs.${fareResult.breakdown.distanceFare}
Time fare: Rs.${fareResult.breakdown.timeFare}
Normal total: Rs.${fareResult.normalEstimatedFare}
Shared total: Rs.${fareResult.sharedEstimatedFare}
Estimated saving if shared: Rs.${fareResult.estimatedSaving}

Write ONE short, friendly sentence (max 30 words) explaining this fare to the passenger. Use ONLY the numbers above. Respond in ${langName}.`;

  const messages = [
    { role: 'system', content: 'You are ShareBot for ShareRide-AI. You explain fare calculations factually, using only the numbers you are given.' },
    { role: 'user', content: prompt },
  ];

  return callGroq(messages, { temperature: 0.3, maxTokens: 100 });
}

// ------------------------------------------------------------------
// Classifies a free-text complaint into a fixed category. Used when
// the user doesn't pick a category themselves. Deliberately temperature=0
// and constrained to a single-word response for reliable parsing.
// ------------------------------------------------------------------
async function classifyComplaint(description) {
  const validCategories = ['SAFETY', 'FARE', 'DRIVER_BEHAVIOR', 'PASSENGER_BEHAVIOR', 'APP_ISSUE', 'OTHER'];

  const messages = [
    { role: 'system', content: 'You are a classification assistant. Respond with EXACTLY one word from the given list, nothing else - no punctuation, no explanation.' },
    { role: 'user', content: `Classify this ride-sharing app complaint into EXACTLY ONE of: SAFETY, FARE, DRIVER_BEHAVIOR, PASSENGER_BEHAVIOR, APP_ISSUE, OTHER.\n\nComplaint: "${description}"` },
  ];

  const raw = await callGroq(messages, { temperature: 0, maxTokens: 10 });
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z_]/g, '');
  return validCategories.includes(cleaned) ? cleaned : 'OTHER';
}

module.exports = { callGroq, generateChatReply, explainMatchScore, explainFare, classifyComplaint, LANGUAGE_NAMES };