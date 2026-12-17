# ml-service/app.py
# Entry point for the ShareRide-AI Python ML microservice.
# Run with: python app.py   (dev)   or   gunicorn app:app  (production-style)

from flask import Flask, request, jsonify
from flask_cors import CORS
from matching.matching_model import compute_match
from demand.demand_model import predict_demand, predict_all_zones
from anomaly.anomaly_model import detect_anomalies

app = Flask(__name__)
CORS(app)  # allows the Node.js backend to call this service


@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'OK',
        'service': 'ShareRide-AI ML Service',
        'models_loaded': ['matching'],
    })


@app.route('/predict/match', methods=['POST'])
def predict_match():
    """
    Body:
    {
      "rideA": { "pickupLat":.., "pickupLng":.., "destLat":.., "destLng":.., "requestedTimeMinutes":.. },
      "rideB": { same shape }
    }
    """
    data = request.get_json(silent=True)
    if not data or 'rideA' not in data or 'rideB' not in data:
        return jsonify({'error': 'Request body must include rideA and rideB'}), 400

    try:
        result = compute_match(data['rideA'], data['rideB'])
        return jsonify(result), 200
    except ValueError as ve:
        return jsonify({'error': str(ve)}), 400
    except Exception as e:
        return jsonify({'error': f'Matching computation failed: {str(e)}'}), 500


@app.route('/predict/demand', methods=['POST'])
def demand_single():
    """
    Body: { "zoneName": "Bus Stand", "hour": 8, "dayOfWeek": 1 }
    dayOfWeek: 0=Monday ... 6=Sunday
    """
    data = request.get_json(silent=True)
    if not data or 'zoneName' not in data or 'hour' not in data or 'dayOfWeek' not in data:
        return jsonify({'error': 'zoneName, hour, and dayOfWeek are required'}), 400

    try:
        result = predict_demand(data['zoneName'], int(data['hour']), int(data['dayOfWeek']))
        return jsonify(result), 200
    except FileNotFoundError as e:
        return jsonify({'error': str(e)}), 503
    except Exception as e:
        return jsonify({'error': f'Demand prediction failed: {str(e)}'}), 500


@app.route('/predict/demand/all', methods=['GET'])
def demand_all_zones():
    """
    Query params: ?hour=8&dayOfWeek=1
    Returns every known zone ranked by predicted demand - this is what
    powers the driver dashboard's "AI Recommended Zone" feature.
    """
    try:
        hour = int(request.args.get('hour'))
        day_of_week = int(request.args.get('dayOfWeek'))
    except (TypeError, ValueError):
        return jsonify({'error': 'hour and dayOfWeek query params are required and must be integers'}), 400

    try:
        results = predict_all_zones(hour, day_of_week)
        return jsonify({'zones': results}), 200
    except FileNotFoundError as e:
        return jsonify({'error': str(e)}), 503
    except Exception as e:
        return jsonify({'error': f'Demand prediction failed: {str(e)}'}), 500


@app.route('/predict/anomaly', methods=['POST'])
def anomaly_scan():
    """
    Body: { "users": [ { "userId":.., "totalRides":.., "cancellationRate":..,
                          "ridesLast24h":.., "avgFare":.., "failedPayments":.. }, ... ] }
    Returns per-user NORMAL / POSSIBLE_ANOMALY classification.
    """
    data = request.get_json(silent=True)
    if not data or 'users' not in data or not isinstance(data['users'], list):
        return jsonify({'error': 'Request body must include a "users" array'}), 400

    if len(data['users']) == 0:
        return jsonify({'results': [], 'message': 'No users to analyze'}), 200

    try:
        results = detect_anomalies(data['users'])
        return jsonify({'results': results}), 200
    except KeyError as ke:
        return jsonify({'error': f'Missing required field in user data: {str(ke)}'}), 400
    except Exception as e:
        return jsonify({'error': f'Anomaly detection failed: {str(e)}'}), 500


if __name__ == '__main__':
    # debug=True is fine for local dev/demo; turn off before any real deployment
    app.run(host='0.0.0.0', port=8000, debug=True)