// frontend/src/components/MapView.jsx
//
// Displays pickup/destination markers and the real route line (from
// OSRM via backend Step 7) on a MapTiler vector-tile basemap, rendered
// with MapLibre GL JS (the open-source, license-free fork of Mapbox
// GL JS - no usage restrictions, works with any tile provider).
//
// Requires a free MapTiler key in frontend/.env as VITE_MAPTILER_KEY
// (separate from the backend's MAPTILER_API_KEY - MapTiler keys are
// designed to be used client-side; restrict it to your domain in the
// MapTiler dashboard for production use).

import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const DEFAULT_CENTER = [77.5946, 12.9716]; // Bengaluru [lng, lat] - used only before any location is picked
const MAPTILER_KEY = import.meta.env.VITE_MAPTILER_KEY;

function buildStyleUrl() {
  if (!MAPTILER_KEY) return null;
  // Dark map style, matching the app's navy theme everywhere else -
  // the default light "streets-v2" style looked visually mismatched
  // sitting inside an otherwise all-dark UI. If your MapTiler account
  // doesn't have this style enabled, swap "streets-v2-dark" for
  // "basic-v2-dark" (both are on MapTiler's free tier).
  return `https://api.maptiler.com/maps/streets-v2-dark/style.json?key=${MAPTILER_KEY}`;
}

function makeMarkerEl(color) {
  const el = document.createElement('div');
  el.style.width = '18px';
  el.style.height = '18px';
  el.style.borderRadius = '50% 50% 50% 0';
  el.style.transform = 'rotate(-45deg)';
  el.style.background = color;
  el.style.border = '2px solid #0B0F1A';
  el.style.boxShadow = '0 2px 6px rgba(0,0,0,0.4)';
  return el;
}

// A distinct "this is moving, live" marker for the driver's own GPS
// position - a pulsing ring around a solid dot, the same visual
// language ride-hailing apps use (Uber/Ola) to signal a live-tracked
// point, as opposed to a fixed pickup/destination pin.
function makeLiveLocationEl() {
  const wrapper = document.createElement('div');
  wrapper.style.position = 'relative';
  wrapper.style.width = '20px';
  wrapper.style.height = '20px';

  const ring = document.createElement('div');
  ring.style.position = 'absolute';
  ring.style.inset = '0';
  ring.style.borderRadius = '50%';
  ring.style.background = '#2DD9B5';
  ring.style.opacity = '0.35';
  ring.style.animation = 'live-location-pulse 2s ease-out infinite';

  const dot = document.createElement('div');
  dot.style.position = 'absolute';
  dot.style.top = '5px';
  dot.style.left = '5px';
  dot.style.width = '10px';
  dot.style.height = '10px';
  dot.style.borderRadius = '50%';
  dot.style.background = '#2DD9B5';
  dot.style.border = '2px solid #0B0F1A';
  dot.style.boxShadow = '0 2px 6px rgba(0,0,0,0.5)';

  wrapper.appendChild(ring);
  wrapper.appendChild(dot);
  return wrapper;
}

function makeZoneMarkerEl(demandLevel) {
  const color = demandLevel === 'HIGH' ? '#2DD9B5' : demandLevel === 'MEDIUM' ? '#FFC93C' : '#64748B';
  const el = document.createElement('div');
  el.style.width = '22px';
  el.style.height = '22px';
  el.style.borderRadius = '50%';
  el.style.background = color;
  el.style.opacity = '0.85';
  el.style.border = '2px solid #0B0F1A';
  el.style.boxShadow = '0 0 0 4px ' + color + '33'; // soft glow ring, ~20% opacity
  return el;
}

export default function MapView({ pickup, destination, routeGeometry, zoneMarkers, pulseOwnLocation, height = 220 }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const pickupMarkerRef = useRef(null);
  const destMarkerRef = useRef(null);
  const zoneMarkerRefs = useRef([]);

  // Initialize the map once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const styleUrl = buildStyleUrl();
    if (!styleUrl) return; // no key configured - render() shows a fallback below

    mapRef.current = new maplibregl.Map({
      container: containerRef.current,
      style: styleUrl,
      center: DEFAULT_CENTER,
      zoom: 11,
      attributionControl: true,
    });
    mapRef.current.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  // Keep markers in sync with pickup/destination.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (pickup) {
      if (!pickupMarkerRef.current) {
        pickupMarkerRef.current = new maplibregl.Marker({
          element: pulseOwnLocation ? makeLiveLocationEl() : makeMarkerEl('#FFC93C'),
        });
      }
      pickupMarkerRef.current.setLngLat([pickup.longitude, pickup.latitude]).addTo(map);
    } else {
      pickupMarkerRef.current?.remove();
      pickupMarkerRef.current = null;
    }

    if (destination) {
      if (!destMarkerRef.current) {
        destMarkerRef.current = new maplibregl.Marker({ element: makeMarkerEl('#2DD9B5') });
      }
      destMarkerRef.current.setLngLat([destination.longitude, destination.latitude]).addTo(map);
    } else {
      destMarkerRef.current?.remove();
      destMarkerRef.current = null;
    }

    if (pickup && destination) {
      const bounds = new maplibregl.LngLatBounds(
        [pickup.longitude, pickup.latitude],
        [pickup.longitude, pickup.latitude]
      );
      bounds.extend([destination.longitude, destination.latitude]);
      map.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 500 });
    } else if (pickup && zoneMarkers && zoneMarkers.length > 0) {
      // Driver dashboard's demand-zone map: fit the view around the
      // driver's own position AND every recommended zone, so "where
      // are more rides available" is actually visible at a glance
      // instead of requiring the driver to pan/zoom around manually.
      const bounds = new maplibregl.LngLatBounds(
        [pickup.longitude, pickup.latitude],
        [pickup.longitude, pickup.latitude]
      );
      zoneMarkers.forEach((z) => bounds.extend([z.longitude, z.latitude]));
      map.fitBounds(bounds, { padding: 56, maxZoom: 13, duration: 500 });
    } else if (pickup) {
      map.flyTo({ center: [pickup.longitude, pickup.latitude], zoom: 14, duration: 500 });
    }
  }, [pickup, destination, zoneMarkers]);

  // Zone demand markers (driver dashboard "where are more rides
  // available" view) - color-coded by demandLevel, with a popup on
  // click showing the zone name, level, and predicted request count.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    zoneMarkerRefs.current.forEach((m) => m.remove());
    zoneMarkerRefs.current = [];

    if (!zoneMarkers || zoneMarkers.length === 0) return;

    zoneMarkers.forEach((z) => {
      const popupHtml = `
        <div style="font-family:'Inter',sans-serif;font-size:12px;color:#0B0F1A;min-width:150px;">
          <div style="font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:13px;margin-bottom:3px;">${z.zoneName}</div>
          <div>Demand: <strong>${z.demandLevel}</strong></div>
          <div>~${z.predictedRequestCount} requests expected</div>
          ${z.recommendedTimeWindow ? `<div style="color:#64748B;margin-top:3px;">${z.recommendedTimeWindow}</div>` : ''}
        </div>
      `;
      const marker = new maplibregl.Marker({ element: makeZoneMarkerEl(z.demandLevel) })
        .setLngLat([z.longitude, z.latitude])
        .setPopup(new maplibregl.Popup({ offset: 16 }).setHTML(popupHtml))
        .addTo(map);
      zoneMarkerRefs.current.push(marker);
    });
  }, [zoneMarkers]);

  // Keep the route line in sync. routeGeometry is GeoJSON from OSRM:
  // { type: 'LineString', coordinates: [[lng,lat], ...] } - already in
  // the [lng, lat] order MapLibre/GeoJSON expects, no flipping needed.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    function applyRoute() {
      const existingSource = map.getSource('route');
      if (!routeGeometry) {
        if (existingSource) {
          if (map.getLayer('route-line')) map.removeLayer('route-line');
          map.removeSource('route');
        }
        return;
      }

      const geojson = { type: 'Feature', geometry: routeGeometry, properties: {} };
      if (existingSource) {
        existingSource.setData(geojson);
      } else {
        map.addSource('route', { type: 'geojson', data: geojson });
        map.addLayer({
          id: 'route-line',
          type: 'line',
          source: 'route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '#2DD9B5', 'line-width': 4, 'line-opacity': 0.9 },
        });
      }
    }

    if (map.isStyleLoaded()) applyRoute();
    else map.once('load', applyRoute);
  }, [routeGeometry]);

  if (!MAPTILER_KEY) {
    return (
      <div style={{
        height, borderRadius: 14, border: '1px solid var(--line)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16, textAlign: 'center', fontSize: 12, color: 'var(--paper-dim)',
      }}>
        Map preview needs a free MapTiler key. Add VITE_MAPTILER_KEY to frontend/.env
        (get one at maptiler.com) to show the live map here.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{ height, borderRadius: 14, overflow: 'hidden', border: '1px solid var(--line)' }}
    />
  );
}