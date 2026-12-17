# ml-service/training/train_demand_model.py
# Trains a RandomForestRegressor to predict ride request count per
# zone/hour/day, then saves the model for the Flask service to load.
#
# Run this AFTER generate_demand_training_data.py.
# Re-run this any time the training data changes (including once you
# switch to real historical data per the roadmap note in that file).

import os
import json
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error
import joblib

BASE_DIR = os.path.dirname(__file__)
DATA_PATH = os.path.join(BASE_DIR, '..', 'datasets', 'demand_training_data.csv')
MODEL_DIR = os.path.join(BASE_DIR, '..', 'models')
MODEL_PATH = os.path.join(MODEL_DIR, 'demand_model.pkl')
FEATURE_COLUMNS_PATH = os.path.join(MODEL_DIR, 'demand_feature_columns.json')


def train():
    if not os.path.exists(DATA_PATH):
        raise FileNotFoundError(
            f"Training data not found at {DATA_PATH}. "
            "Run generate_demand_training_data.py first."
        )

    df = pd.read_csv(DATA_PATH)

    # One-hot encode zone_name so the model learns a per-zone pattern
    # without us hand-coding zone weights into the features.
    zone_dummies = pd.get_dummies(df['zone_name'], prefix='zone')
    X = pd.concat([df[['hour', 'day_of_week', 'is_weekend']], zone_dummies], axis=1)
    y = df['request_count']

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    model = RandomForestRegressor(n_estimators=150, max_depth=10, random_state=42)
    model.fit(X_train, y_train)

    predictions = model.predict(X_test)
    mae = mean_absolute_error(y_test, predictions)
    print(f"Model trained. Test MAE: {mae:.2f} requests (lower is better)")

    os.makedirs(MODEL_DIR, exist_ok=True)
    joblib.dump(model, MODEL_PATH)

    # Save the exact feature column order - prediction time must build
    # an identical column layout or RandomForest will misread the input.
    with open(FEATURE_COLUMNS_PATH, 'w') as f:
        json.dump(list(X.columns), f)

    print(f"Model saved -> {MODEL_PATH}")
    print(f"Feature columns saved -> {FEATURE_COLUMNS_PATH}")


if __name__ == '__main__':
    train()