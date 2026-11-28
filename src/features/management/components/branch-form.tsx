"use client";

import { developmentFetch } from "@/lib/development-fetch";

import { useState, type FormEvent } from "react";
import { operatingDayNames } from "@/features/management/domain/validation";
import type { BranchUpdate, ManagedBranch, OperatingDay } from "@/features/management/domain/models";

export function BranchForm({ initialValue }: { initialValue: ManagedBranch }) {
  const [value, setValue] = useState<BranchUpdate>(toUpdate(initialValue));
  const [savedValue, setSavedValue] = useState<BranchUpdate>(toUpdate(initialValue));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [issues, setIssues] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(value) !== JSON.stringify(savedValue);

  function update<K extends keyof BranchUpdate>(field: K, nextValue: BranchUpdate[K]) {
    setValue((current) => ({ ...current, [field]: nextValue }));
    setMessage("");
    setError("");
    setIssues([]);
  }

  function updateDay(index: number, updates: Partial<OperatingDay>) {
    const operatingHours = value.operatingHours.map((day, dayIndex) => dayIndex === index ? { ...day, ...updates } : day);
    update("operatingHours", operatingHours);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    setIssues([]);
    try {
      const response = await developmentFetch(`/api/dev/management/branches/${encodeURIComponent(initialValue.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });
      const result = await response.json() as { branch?: ManagedBranch; message?: string; issues?: Array<{ field: string; message: string }> };
      if (!response.ok || !result.branch) {
        setError(result.message ?? "The branch could not be saved.");
        setIssues(result.issues?.map((issue) => issue.message) ?? []);
        return;
      }
      const updated = toUpdate(result.branch);
      setValue(updated);
      setSavedValue(updated);
      setMessage("Branch details saved to this local development database. This administrative status does not enable regulated features.");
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
      <p className="form-context">Local development branch record · branch values stay separate from the shared organisation record.</p>
      <div className="form-grid">
        <label className="form-field form-field--wide">Branch name<input name="displayName" value={value.displayName} onChange={(event) => update("displayName", event.target.value)} required minLength={2} maxLength={100} /></label>
        <label className="form-field form-field--wide">Address<textarea name="address" value={value.address} onChange={(event) => update("address", event.target.value)} maxLength={240} rows={3} autoComplete="street-address" /></label>
        <label className="form-field">Contact name<input name="contactName" value={value.contactName} onChange={(event) => update("contactName", event.target.value)} maxLength={120} autoComplete="name" /></label>
        <label className="form-field">Contact email<input name="contactEmail" value={value.contactEmail} onChange={(event) => update("contactEmail", event.target.value)} type="email" maxLength={254} autoComplete="email" /></label>
        <label className="form-field">Contact phone<input name="contactPhone" value={value.contactPhone} onChange={(event) => update("contactPhone", event.target.value)} type="tel" maxLength={40} autoComplete="tel" /></label>
        <label className="form-field">Administrative branch status<select name="administrativeStatus" value={value.administrativeStatus} onChange={(event) => update("administrativeStatus", event.target.value as BranchUpdate["administrativeStatus"])}><option value="active">Active in local workspace</option><option value="inactive">Inactive in local workspace</option></select><span className="form-help">Inactive branches are omitted from customer branch selection. This status does not enable sales, publication or regulated features.</span></label>
      </div>
      <fieldset className="hours-fieldset"><legend>Operating hours</legend><p className="form-help">Times are optional, use 24-hour time, and remain blank until configured. These local values do not establish real business hours.</p><div className="hours-table-wrap"><table className="hours-table"><thead><tr><th>Day</th><th>Opens</th><th>Closes</th><th>Closed</th></tr></thead><tbody>{operatingDayNames.map((day, index) => {
        const hours = value.operatingHours[index] ?? { day, closed: false, opensAt: "", closesAt: "" };
        return <tr key={day}><th scope="row">{day}</th><td><label className="sr-only" htmlFor={`opens-${index}`}>{day} opening time</label><input id={`opens-${index}`} type="time" value={hours.opensAt} disabled={hours.closed} onChange={(event) => updateDay(index, { opensAt: event.target.value })} /></td><td><label className="sr-only" htmlFor={`closes-${index}`}>{day} closing time</label><input id={`closes-${index}`} type="time" value={hours.closesAt} disabled={hours.closed} onChange={(event) => updateDay(index, { closesAt: event.target.value })} /></td><td><label className="closed-check"><input type="checkbox" checked={hours.closed} onChange={(event) => updateDay(index, { closed: event.target.checked, ...(event.target.checked ? { opensAt: "", closesAt: "" } : {}) })} /><span>Closed</span></label></td></tr>;
      })}</tbody></table></div></fieldset>
      <div className="management-form__footer"><span className="form-dirty-state">{dirty ? "Unsaved changes" : "Saved local record"}</span><div className="form-actions"><button type="button" className="button-secondary" onClick={cancel} disabled={!dirty || saving}>Cancel</button><button type="submit" className="button-primary" disabled={!dirty || saving}>{saving ? "Saving…" : "Save branch"}</button></div></div>
      {message ? <p className="form-feedback form-feedback--success" role="status">{message}</p> : null}
      {error ? <div className="form-feedback form-feedback--error" role="alert"><p>{error}</p>{issues.length ? <ul>{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul> : null}</div> : null}
    </form>
  );
}

function toUpdate(branch: ManagedBranch): BranchUpdate {
  return { displayName: branch.displayName, address: branch.address, contactName: branch.contactName, contactEmail: branch.contactEmail, contactPhone: branch.contactPhone, administrativeStatus: branch.administrativeStatus, operatingHours: branch.operatingHours.map((day) => ({ ...day })) };
}
