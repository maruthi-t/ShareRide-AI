# ml-service/anomaly/anomaly_model.py
#
# Unsupervised fraud/anomaly detection using Isolation Forest.
#
# WHY ISOLATION FOREST (not a trained classifier like matching/demand):
# Fraud detection has no labeled "this user was fraudulent" data on a
# brand-new app - and unlike demand prediction, we can't ethically
# synthesize fake fraud examples (that would bake made-up assumptions
# about what fraud looks like into a "real" detector). Isolation Forest
# is UNSUPERVISED - it just needs a population of REAL user behavior
# vectors and finds statistical outliers within it. No labels needed,
# no synthetic data needed. This is the technically correct tool here.
#
# COLD START HANDLING: with very few users, "statistical outlier" isn't
# meaningful (you can't find outliers in a population of 3). Below
# MIN_SAMPLES_FOR_ML, this falls back to transparent, documented rule
# thresholds instead. The response always tells you which mode ran.

import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

MIN_SAMPLES_FOR_ML = 10

FEATURE_KEYS = ['totalRides', 'cancellationRate', 'ridesLast24h', 'avgFare', 'failedPayments']

# Documented, tunable thresholds for the small-population fallback mode.
RULE_THRESHOLDS = {
    'cancellationRate': 0.5,   # more than 50% of rides cancelled
    'ridesLast24h': 15,        # more than 15 ride requests in 24 hours
    'failedPayments': 3,       # more than 3 failed payment attempts total
}


def _rule_based_flags(user):
    reasons = []
    if user['cancellationRate'] > RULE_THRESHOLDS['cancellationRate']:
        reasons.append('EXCESSIVE_CANCELLATIONS')
    if user['ridesLast24h'] > RULE_THRESHOLDS['ridesLast24h']:
        reasons.append('UNUSUAL_FREQUENCY')
    if user['failedPayments'] > RULE_THRESHOLDS['failedPayments']:
        reasons.append('REPEATED_FAILED_PAYMENT')
    return reasons


def detect_anomalies(users):
    """
    users: list of dicts, each with userId + all FEATURE_KEYS.
    Returns per-user: result (NORMAL/POSSIBLE_ANOMALY), anomalyScore,
    primaryReason (matches the fraud_alerts.alert_type enum), mode.
    """
    n = len(users)
    mode = 'isolation_forest' if n >= MIN_SAMPLES_FOR_ML else 'rule_based'
    results = []

    if mode == 'rule_based':
        for user in users:
            reasons = _rule_based_flags(user)
            results.append({
                'userId': user['userId'],
                'result': 'POSSIBLE_ANOMALY' if reasons else 'NORMAL',
                'anomalyScore': None,
                'primaryReason': reasons[0] if reasons else None,
                'allReasons': reasons,
                'mode': mode,
                'note': f'Only {n} users with ride history - below the {MIN_SAMPLES_FOR_ML} '
                        f'needed for statistical outlier detection. Using rule thresholds instead.',
            })
        return results

    # ---- Isolation Forest mode: real unsupervised outlier detection ----
    X = np.array([[u[k] for k in FEATURE_KEYS] for u in users], dtype=float)
    X_scaled = StandardScaler().fit_transform(X)

    # contamination=0.1 assumes ~10% of users might be flagged - a
    # standard starting default, tunable once you observe real
    # false-positive rates from admin review outcomes.
    model = IsolationForest(contamination=0.1, random_state=42)
    predictions = model.fit_predict(X_scaled)   # -1 = anomaly, 1 = normal
    scores = model.decision_function(X_scaled)  # higher = more "normal"

    for user, pred, score in zip(users, predictions, scores):
        rule_reasons = _rule_based_flags(user)  # kept for explainability even in ML mode
        is_anomaly = bool(pred == -1)
        results.append({
            'userId': user['userId'],
            'result': 'POSSIBLE_ANOMALY' if is_anomaly else 'NORMAL',
            'anomalyScore': round(float(score), 4),
            'primaryReason': rule_reasons[0] if rule_reasons else ('SUSPICIOUS_BEHAVIOR' if is_anomaly else None),
            'allReasons': rule_reasons,
            'mode': mode,
        })

    return results