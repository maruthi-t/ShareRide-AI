# ShareRide-AI

# ShareRide AI

AI-powered ride sharing that matches riders heading the same way, optimizes routes in real time, and splits fares fairly.

![status](https://img.shields.io/badge/status-in%20development-orange)
![license](https://img.shields.io/badge/license-MIT-blue)

## Overview

ShareRide AI helps people share rides to cut cost, traffic, and emissions. It uses machine learning to:

- **Match riders** with overlapping routes and compatible schedules
- **Optimize routes** for multiple pickups and drop-offs
- **Predict demand and ETAs** using historical and live traffic data
- **Split fares** transparently based on distance and detour

## Features

- Real-time rider and driver matching
- Dynamic route optimization with multi-stop support
- Fair, automatic fare splitting
- Live ride tracking and notifications
- Driver and rider ratings and safety checks
- Admin dashboard with analytics

## Architecture

```mermaid
flowchart LR
    R[Rider app] --> API
    D[Driver app] --> API
    A[Admin dashboard] --> API

    subgraph Backend["Backend and AI"]
        API[API server] --> M[Matching model]
        API --> RO[Route optimizer]
        API --> F[Fare splitter]
    end

    API --> DB[(PostgreSQL)]
    API --> C[(Redis cache)]
    RO --> MAPS[Maps API]
```

## Screenshots

| Home / Request a Ride | Rider Matching |
|:---:|:---:|
| ![Home screen](docs/screenshots/home.png) | ![Matching screen](docs/screenshots/matching.png) |

| Live Ride Tracking | Fare Split |
|:---:|:---:|
| ![Live tracking](docs/screenshots/tracking.png) | ![Fare split](docs/screenshots/fare-split.png) |

| Admin Dashboard |
|:---:|
| ![Admin dashboard](docs/screenshots/admin.png) |

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React / React Native |
| Backend | Node.js (Express) or Python (FastAPI) |
| AI / ML | Python, scikit-learn, PyTorch |
| Database | PostgreSQL + Redis |
| Maps | Google Maps / OpenStreetMap |
| Deployment | Docker, GitHub Actions |

> Update this table to match your actual stack.

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Python 3.10+
- PostgreSQL 14+
- A maps API key

### Installation

```bash
# Clone the repository
git clone https://github.com/<your-username>/shareride-ai.git
cd shareride-ai

# Install backend dependencies
cd backend
pip install -r requirements.txt

# Install frontend dependencies
cd ../frontend
npm install
```

### Configuration

Copy the example environment file and fill in your values:

```bash
cp .env.example .env
```

```env
DATABASE_URL=postgresql://user:password@localhost:5432/shareride
REDIS_URL=redis://localhost:6379
MAPS_API_KEY=your_api_key
JWT_SECRET=your_secret
```

### Run Locally

```bash
# Start the backend
cd backend
uvicorn app.main:app --reload

# Start the frontend (new terminal)
cd frontend
npm start
```

The app will be available at `http://localhost:3000`.

## Project Structure

```
shareride-ai/
├── backend/        # API server and business logic
├── ml/             # Matching and routing models
├── frontend/       # Web / mobile client
├── docs/           # Documentation
├── tests/          # Test suites
└── README.md
```

## How the AI Works

```mermaid
flowchart TD
    A[Request a ride] --> B[Match riders]
    B --> C[Optimize the route]
    C --> D[Ride and live tracking]
    D --> E[Split fare and pay]
```

1. **Demand prediction:** forecasts ride requests by area and time.
2. **Matching:** scores rider pairs by route overlap, time window, and detour cost.
3. **Routing:** solves a multi-stop optimization to minimize total travel time.
4. **Pricing:** divides the fare by each rider's share of the distance.

## API Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/rides/request` | Request a shared ride |
| GET | `/api/rides/:id` | Get ride status |
| POST | `/api/rides/:id/cancel` | Cancel a ride |
| GET | `/api/matches` | List available matches |

## Testing

```bash
pytest tests/
npm test
```

## Roadmap

- [ ] Rider/driver matching MVP
- [ ] Payments integration
- [ ] Mobile apps
- [ ] Carpool scheduling for recurring commutes
- [ ] EV and carbon-savings tracking

## Contributing

Contributions are welcome.

1. Fork the repo
2. Create a branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m "Add your feature"`
4. Push and open a Pull Request

## License

Distributed under the MIT License. See `LICENSE` for details.

## Contact

Your Name: your.email@example.com
Project Link: https://github.com/<your-username>/shareride-ai
