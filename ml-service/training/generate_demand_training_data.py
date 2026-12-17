# ml-service/training/generate_demand_training_data.py
#
# ============================================================
# IMPORTANT - READ BEFORE USING IN A REPORT/VIVA:
# This generates SYNTHETIC bootstrap training data. The app has zero
# real ride history on day one (cold-start problem), so there is no
# real historical dataset to train on yet.
#
# This script encodes REALISTIC domain knowledge (rush-hour peaks,
# weekday vs weekend patterns, zone-specific baseline demand) rather
# than random noise - it's a legitimate ML bootstrapping technique,
# not fabricated "fake AI".
#
# ROADMAP: once the app has real usage, replace the data source below
# with a SQL query grouping the `rides` table by zone/hour/day_of_week
# (see the commented query at the bottom of this file) and retrain
# using the same train_demand_model.py script unchanged.
# ============================================================

import csv
import random
import os

random.seed(42)  # reproducible dataset - important for a report/demo

# Demo zones - replace/expand with your city's real high-traffic areas.
# lat/lng here are illustrative Bengaluru-area coordinates.
ZONES = [
    {"name": "Bus Stand", "lat": 12.9767, "lng": 77.5713, "weight": 1.3},
    {"name": "Railway Station", "lat": 12.9784, "lng": 77.5657, "weight": 1.2},
    {"name": "Tech Park", "lat": 12.9345, "lng": 77.6910, "weight": 1.5},
    {"name": "City Mall", "lat": 12.9698, "lng": 77.7500, "weight": 1.0},
    {"name": "College Area", "lat": 13.0206, "lng": 77.5710, "weight": 0.9},
    {"name": "Airport Road", "lat": 13.1986, "lng": 77.7066, "weight": 1.4},
]


def peak_multiplier(hour):
    """Morning (8-9) and evening (18-19) rush hour = highest demand."""
    if hour in (8, 9, 18, 19):
        return 2.2
    if hour in (7, 10, 17, 20):
        return 1.5
    if 0 <= hour <= 5:
        return 0.25
    return 1.0


def weekend_multiplier(day_of_week, hour):
    """day_of_week: 0=Monday ... 6=Sunday.
    Weekends have flatter demand overall but a small midday bump
    (leisure travel) instead of the weekday commute spike."""
    is_weekend = day_of_week >= 5
    if is_weekend:
        if 11 <= hour <= 16:
            return 1.3
        return 0.7
    return 1.0


def generate():
    rows = []
    for zone in ZONES:
        for day_of_week in range(7):
            for hour in range(24):
                is_weekend = 1 if day_of_week >= 5 else 0
                base = 6 * zone['weight']
                expected_demand = base * peak_multiplier(hour) * weekend_multiplier(day_of_week, hour)

                # Simulate 20 "historical days" of noisy observations per
                # (zone, hour, day_of_week) combination, so the model sees
                # natural variance instead of one perfect number per slot.
                for _ in range(20):
                    noisy_count = max(0, round(random.gauss(expected_demand, expected_demand * 0.2)))
                    rows.append([
                        zone['name'], zone['lat'], zone['lng'],
                        hour, day_of_week, is_weekend, noisy_count,
                    ])
    return rows


if __name__ == '__main__':
    rows = generate()
    output_dir = os.path.join(os.path.dirname(__file__), '..', 'datasets')
    os.makedirs(output_dir, exist_ok=True)
    output_path = os.path.join(output_dir, 'demand_training_data.csv')

    with open(output_path, 'w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['zone_name', 'latitude', 'longitude', 'hour', 'day_of_week', 'is_weekend', 'request_count'])
        writer.writerows(rows)

    print(f"Generated {len(rows)} synthetic training rows -> {output_path}")

# ------------------------------------------------------------------
# FUTURE: real-data query to replace the synthetic generator above,
# once actual rides exist in the database:
#
# SELECT
#   l.formatted_address AS zone_name,
#   l.latitude, l.longitude,
#   HOUR(r.requested_at) AS hour,
#   WEEKDAY(r.requested_at) AS day_of_week,
#   COUNT(*) AS request_count
# FROM rides r
# JOIN locations l ON r.pickup_location_id = l.location_id
# GROUP BY zone_name, l.latitude, l.longitude, hour, day_of_week;
# ------------------------------------------------------------------