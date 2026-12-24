"use client";

import type * as Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

export type Place = { lat: number; lng: number; title: string; detail?: string; href?: string };

const SRI_LANKA: Leaflet.LatLngBoundsLiteral = [[5.9, 79.5], [9.85, 81.95]];

async function open(node: HTMLElement) {
  const L = await import("leaflet");
  const map = L.map(node, { scrollWheelZoom: false, attributionControl: true });
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  map.fitBounds(SRI_LANKA);
  return { L, map };
}

const pin = (L: typeof Leaflet) => L.divIcon({ className: "map-target", html: '<span class="map-pin"></span>', iconSize: [26, 26], iconAnchor: [13, 13] });

export function TreeMap({ places, short }: { places: Place[]; short?: boolean }) {
  const node = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let gone = false;
    let close = () => {};
    void open(node.current!).then(({ L, map }) => {
      close = () => map.remove();
      if (gone) return close();
      for (const p of places) {
        const popup = document.createElement("div");
        const title = document.createElement(p.href ? "a" : "b");
        title.textContent = p.title;
        if (p.href) title.setAttribute("href", p.href);
        popup.append(title);
        if (p.detail) popup.append(document.createElement("br"), p.detail);
        L.marker([p.lat, p.lng], { icon: pin(L), title: p.title, alt: p.title }).bindPopup(popup).addTo(map);
      }
      if (places.length === 1) map.setView([places[0].lat, places[0].lng], 13);
    });
    return () => {
      gone = true;
      close();
    };
  }, [places]);
  return <div ref={node} className={short ? "map short" : "map"} role="region" aria-label="Map of plantings" />;
}

export function PickMap({ value, onPick }: { value: { lat: number; lng: number } | null; onPick: (p: { lat: number; lng: number }) => void }) {
  const node = useRef<HTMLDivElement>(null);
  const opened = useRef<{ L: typeof Leaflet; map: Leaflet.Map; marker?: Leaflet.Marker } | null>(null);
  const pick = useRef(onPick);
  const latest = useRef(value);

  function show(p: { lat: number; lng: number } | null) {
    const o = opened.current;
    if (!o || !p) return;
    if (o.marker) o.marker.setLatLng(p);
    else {
      o.marker = o.L.marker(p, { icon: pin(o.L), alt: "Chosen place" }).addTo(o.map);
      o.map.setView(p, Math.max(o.map.getZoom(), 13));
    }
    if (!o.map.getBounds().contains(p)) o.map.panTo(p);
  }

  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);

  useEffect(() => {
    latest.current = value;
    show(value);
  }, [value]);

  useEffect(() => {
    let gone = false;
    void open(node.current!).then(({ L, map }) => {
      if (gone) return map.remove();
      opened.current = { L, map };
      map.on("click", (e) => pick.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
      show(latest.current);
    });
    return () => {
      gone = true;
      opened.current?.map.remove();
      opened.current = null;
    };
  }, []);

  return <div ref={node} className="map" role="application" aria-label="Map. Click to set the place, or type the coordinates below." />;
}
