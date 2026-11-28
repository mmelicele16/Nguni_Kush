"use client";

import { developmentFetch } from "@/lib/development-fetch";

import { useState, type FormEvent } from "react";
import type { OrganizationProfile, OrganizationUpdate } from "@/features/management/domain/models";

export function OrganizationForm({ initialValue }: { initialValue: OrganizationProfile }) {
  const [value, setValue] = useState<OrganizationUpdate>(toUpdate(initialValue));
  const [savedValue, setSavedValue] = useState<OrganizationUpdate>(toUpdate(initialValue));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [issues, setIssues] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(value) !== JSON.stringify(savedValue);

  function update(field: keyof OrganizationUpdate, nextValue: string) {
    setValue((current) => ({ ...current, [field]: nextValue }));
    setMessage("");
    setError("");
    setIssues([]);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    setIssues([]);
    try {
      const response = await developmentFetch("/api/dev/management/organization", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });
      const result = await response.json() as { organization?: OrganizationProfile; message?: string; issues?: Array<{ field: string; message: string }> };
      if (!response.ok || !result.organization) {
        setError(result.message ?? "The organisation could not be saved.");
        setIssues(result.issues?.map((issue) => issue.message) ?? []);
        return;
      }
      const updated = toUpdate(result.organization);
      setValue(updated);
      setSavedValue(updated);
      setMessage("Organisation details saved to this local development database.");
    } catch {
      setError("Could not reach the local development server. Your changes are still unsaved.");
    } finally {
      setSaving(false);
    }
  }

  function cancel() {
    setValue(savedValue);
    setMessage("Unsaved changes discarded.");
    setError("");
    setIssues([]);
  }

  return (
    <form className="management-form" onSubmit={submit}>
      <p className="form-context">Local development record · no public details are exposed from this form.</p>
      <div className="form-grid">
        <label className="form-field form-field--wide">Organisation display name<input name="displayName" value={value.displayName} onChange={(event) => update("displayName", event.target.value)} required minLength={2} maxLength={100} autoComplete="organization" /></label>
        <label className="form-field form-field--wide">Address<textarea name="address" value={value.address} onChange={(event) => update("address", event.target.value)} maxLength={240} rows={3} autoComplete="street-address" /></label>
        <label className="form-field">Contact email<input name="contactEmail" value={value.contactEmail} onChange={(event) => update("contactEmail", event.target.value)} type="email" maxLength={254} autoComplete="email" /></label>
        <label className="form-field">Contact phone<input name="contactPhone" value={value.contactPhone} onChange={(event) => update("contactPhone", event.target.value)} type="tel" maxLength={40} autoComplete="tel" /></label>
      </div>
      <div className="management-form__footer">
        <span className="form-dirty-state">{dirty ? "Unsaved changes" : "Saved local record"}</span>
        <div className="form-actions"><button type="button" className="button-secondary" onClick={cancel} disabled={!dirty || saving}>Cancel</button><button type="submit" className="button-primary" disabled={!dirty || saving}>{saving ? "Saving…" : "Save organisation"}</button></div>
      </div>
      {message ? <p className="form-feedback form-feedback--success" role="status">{message}</p> : null}
      {error ? <div className="form-feedback form-feedback--error" role="alert"><p>{error}</p>{issues.length ? <ul>{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul> : null}</div> : null}
    </form>
  );
}

function toUpdate(profile: OrganizationProfile): OrganizationUpdate {
  return { displayName: profile.displayName, address: profile.address, contactEmail: profile.contactEmail, contactPhone: profile.contactPhone };
}
