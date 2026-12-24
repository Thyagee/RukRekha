"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DISTRICTS } from "@/lib/districts";
import { SPECIES, SPECIES_IDS } from "@/lib/species";
import { Form, NoteField, numberOf, SelectField, send, SendButton, SendError, TextField, textOf } from "./form";
import { PickMap } from "./map";
import { PhotoField, uploadPhoto } from "./photo-field";

export function PlantingForm({ today, purposes }: { today: string; purposes: { value: string; label: string }[] }) {
  const router = useRouter();
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [locating, setLocating] = useState<string | null>(null);
  const place = lat && lng && Number.isFinite(+lat) && Number.isFinite(+lng) && Math.abs(+lat) <= 85 ? { lat: +lat, lng: +lng } : null;
  const choose = (p: { lat: number; lng: number }) => {
    setLat(p.lat.toFixed(4));
    setLng(p.lng.toFixed(4));
  };

  return (
    <Form
      onSend={async (data) => {
        const [kind, id] = textOf(data, "purpose").split(":");
        const planting = {
          species: textOf(data, "species") || undefined,
          quantity: numberOf(data, "quantity"),
          district: textOf(data, "district") || undefined,
          lat: numberOf(data, "lat"),
          lng: numberOf(data, "lng"),
          plantedOn: textOf(data, "plantedOn"),
          note: textOf(data, "note"),
          promise: data.get("promise") === "on",
          pledgeId: kind === "pledge" ? id : undefined,
          programId: kind === "program" ? id : undefined,
        };
        // Quick checks first, so a slow upload is not wasted.
        if (!planting.species) throw new SendError("Choose a species.", "species");
        if (!planting.quantity) throw new SendError("Enter how many trees.", "quantity");
        if (!planting.district) throw new SendError("Choose a district.", "district");
        if (planting.lat === undefined || planting.lng === undefined) throw new SendError("Set the place on the map.", "lat");
        if (!planting.promise) throw new SendError("Confirm that the details are true and that you will look after the trees.", "promise");
        const photoId = await uploadPhoto(data, true);
        const { code } = await send<{ code: string }>("/api/plantings", { ...planting, photoId });
        router.push(`/dashboard/plantings/${code}?logged=1`);
      }}
    >
      <div className="form-pair">
        <SelectField name="species" label="Species" placeholder="Choose a species" options={SPECIES_IDS.map((s) => ({ value: s, label: SPECIES[s].name }))} />
        <TextField name="quantity" label="Number of trees" type="number" inputMode="numeric" min={1} max={1000} />
        <TextField name="plantedOn" label="Date planted" type="date" max={today} defaultValue={today} />
        <SelectField name="district" label="District" placeholder="Choose a district" options={DISTRICTS.map((d) => ({ value: d, label: d }))} />
      </div>

      <fieldset className="stack">
        <legend className="legend">Place</legend>
        <p className="small soft">The place is public and is certified to about 11 metres. If the trees are at your home, choose a point nearby.</p>
        <PickMap value={place} onPick={choose} />
        <div className="row">
          <button
            type="button"
            className="button quiet"
            onClick={() => {
              if (!navigator.geolocation) return setLocating("This browser cannot share your location. Click the map instead.");
              setLocating("Finding you…");
              navigator.geolocation.getCurrentPosition(
                (p) => { choose({ lat: p.coords.latitude, lng: p.coords.longitude }); setLocating(null); },
                () => setLocating("Your location was not shared. Click the map instead."),
                { enableHighAccuracy: true, timeout: 15_000 },
              );
            }}
          >
            Use my location
          </button>
          <span role="status">{locating}</span>
        </div>
        <div className="form-pair">
          <TextField name="lat" label="Latitude" inputMode="decimal" placeholder="7.2701" value={lat} onChange={(e) => setLat(e.target.value)} />
          <TextField name="lng" label="Longitude" inputMode="decimal" placeholder="80.6012" value={lng} onChange={(e) => setLng(e.target.value)} />
        </div>
      </fieldset>

      <PhotoField label="Photo of the planted trees" hint="JPEG, PNG or WebP. Hidden data such as GPS is removed." />
      {purposes.length > 0 && <SelectField name="purpose" label="Is this for a pledge or programme?" placeholder="No, it is my own planting" options={purposes} hint="For a pledge, the certificate goes to the donor." />}
      <NoteField hint="For example, who helped or how the ground was prepared. It becomes public." />
      <label className="choice"><input type="checkbox" name="promise" /> These details are true, and I will look after the trees and check in on them.</label>
      <div><SendButton>Send for review</SendButton></div>
    </Form>
  );
}
