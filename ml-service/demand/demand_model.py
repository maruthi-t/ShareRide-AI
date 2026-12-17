# ml-service/demand/demand_model.py
# Loads the trained model (from training/train_demand_model.py) and
# exposes prediction functions used by app.py's Flask endpoints.

import os
import json
import joblib
import pandas as pd

MODEL_DIR = os.path.join(os.path.dirname(__file__), '..', 'models')
MODEL_PATH = os.path.join(MODEL_DIR, 'demand_model.pkl')
FEATURE_COLUMNS_PATH = os.path.join(MODEL_DIR, 'demand_feature_columns.json')

# Must match the zones used in training/generate_demand_training_data.py
ZONES = [
    {"name": "Bus Stand", "lat": 12.9767, "lng": 77.5713},
    {"name": "Railway Station", "lat": 12.9784, "lng": 77.5657},
    {"name": "Tech Park", "lat": 12.9345, "lng": 77.6910},
    {"name": "City Mall", "lat": 12.9698, "lng": 77.7500},
    {"name": "College Area", "lat": 13.0206, "lng": 77.5710},
    {"name": "Airport Road", "lat": 13.1986, "lng": 77.7066},
]

_model = None
_feature_columns = None


def _load_model():
    global _model, _feature_columns
    if _model is None:
        if not os.path.exists(MODEL_PATH):
            raise FileNotFoundError(
                "Demand model not found. Run training/generate_demand_training_data.py "
                "then training/train_demand_model.py before starting the ML service."
            )
        _model = joblib.load(MODEL_PATH)
        with open(FEATURE_COLUMNS_PATH) as f:
            _feature_columns = json.load(f)
    return _model, _feature_columns


def _build_feature_vector(zone_name, hour, day_of_week):
    _, feature_columns = _load_model()
    is_weekend = 1 if day_of_week >= 5 else 0

    row = {col: 0 for col in feature_columns}
    row['hour'] = hour
    row['day_of_week'] = day_of_week
    row['is_weekend'] = is_weekend

    zone_col = f'zone_{zone_name}'
    if zone_col in row:
        row[zone_col] = 1
    # If zone_name wasn't in training data, all zone columns stay 0 -
    # the model falls back to general hour/day patterns only.

    return pd.DataFrame([row])[feature_columns]


def _level_from_count(count):
    if count < 5:
        return 'LOW'
    elif count < 15:
        return 'MEDIUM'
    return 'HIGH'


def _recommended_window(hour):
    start = hour
    end = (hour + 2) % 24
    return f"{start:02d}:00 - {end:02d}:00"


def predict_demand(zone_name, hour, day_of_week):
    model, _ = _load_model()
    X = _build_feature_vector(zone_name, hour, day_of_week)
    predicted_count = max(0, round(model.predict(X)[0]))

    return {
        'zoneName': zone_name,
        'hour': hour,
        'dayOfWeek': day_of_week,
        'demandLevel': _level_from_count(predicted_count),
        'predictedRequestCount': int(predicted_count),
        'recommendedTimeWindow': _recommended_window(hour),
    }


def predict_all_zones(hour, day_of_week):
    """Used by the driver dashboard's 'AI Recommended Zone' feature -
    ranks every known zone by predicted demand right now."""
    results = []
    for zone in ZONES:
        prediction = predict_demand(zone['name'], hour, day_of_week)
        prediction['latitude'] = zone['lat']
        prediction['longitude'] = zone['lng']
        results.append(prediction)

    results.sort(key=lambda r: r['predictedRequestCount'], reverse=True)
    return results