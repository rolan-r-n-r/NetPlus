import React, { useState, useEffect } from "react";
import type { PluginDescriptor } from "@netpulse/contract";
import { Badge, Button, Modal } from "@netpulse/components";
import { Icon } from "../../icons";

export interface PluginConfigFormProps {
  plugin: PluginDescriptor;
  onSave: (config: any) => Promise<void>;
  onReset: () => Promise<void>;
  busy: boolean;
}

const MAX_IMPORT_BYTES = 256 * 1024;
const SECRET_KEY_PATTERN = /secret|key|token|password/i;
const REDACTED_PLACEHOLDER = "••••••••";

function isPlainObject(value: unknown): value is Record<string, any> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function collectSecretKeys(
  schemaProperties: Record<string, any>,
  configObj: Record<string, any>
): Set<string> {
  const keys = new Set<string>();
  for (const prop of Object.keys(schemaProperties)) {
    const meta = schemaProperties[prop];
    if (
      meta?.storage_class === "secret" ||
      meta?.storage_class === "credential" ||
      meta?.storage_class === "token" ||
      SECRET_KEY_PATTERN.test(prop)
    ) {
      keys.add(prop);
    }
  }
  for (const prop of Object.keys(configObj)) {
    if (SECRET_KEY_PATTERN.test(prop)) {
      keys.add(prop);
    }
  }
  return keys;
}

function redactSecrets(
  value: Record<string, any>,
  secretKeys: Set<string>
): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(value)) {
    if (secretKeys.has(k) && v !== undefined && v !== null && v !== "") {
      out[k] = REDACTED_PLACEHOLDER;
    } else if (isPlainObject(v)) {
      out[k] = redactSecrets(v, secretKeys);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function PluginConfigForm({ plugin, onSave, onReset, busy }: PluginConfigFormProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [showJsonMode, setShowJsonMode] = useState(false);
  const [rawJsonStr, setRawJsonStr] = useState("");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [showDiff, setShowDiff] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, boolean>>({});

  const baseConfigJson = JSON.stringify(isPlainObject(plugin.config) ? plugin.config : {});
  const isDirty = JSON.stringify(formData) !== baseConfigJson;

  useEffect(() => {
    const initialConfig = isPlainObject(plugin.config) ? plugin.config : {};
    setFormData(initialConfig);
    setRawJsonStr(JSON.stringify(initialConfig, null, 2));
    setRevealedSecrets({});
  }, [plugin.config, plugin.config_schema]);

  const handleChange = (key: string, value: any) => {
    const updated = { ...formData };
    if (value === undefined) {
      delete updated[key];
    } else {
      updated[key] = value;
    }
    setFormData(updated);
    setRawJsonStr(JSON.stringify(updated, null, 2));
    setJsonError(null);
  };

  const handleRawJsonChange = (str: string) => {
    setRawJsonStr(str);
    try {
      const parsed = JSON.parse(str);
      if (!isPlainObject(parsed)) {
        setJsonError("Configuration must be a JSON object.");
        return;
      }
      setFormData(parsed);
      setJsonError(null);
    } catch (e: any) {
      setJsonError(e.message || "Invalid JSON syntax");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (jsonError) return;
    await onSave(formData);
  };

  const schemaProperties = plugin.config_schema?.properties || {};
  const secretKeys = collectSecretKeys(schemaProperties, {
    ...(isPlainObject(plugin.config) ? plugin.config : {}),
    ...formData,
  });

  const handleExport = () => {
    const redacted = redactSecrets(formData, secretKeys);
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(redacted, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `${plugin.name}-config.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setJsonError(`Import failed: File exceeds ${MAX_IMPORT_BYTES / 1024} KB limit.`);
      return;
    }
    const fileReader = new FileReader();
    fileReader.onerror = () => {
      setJsonError("Import failed: Could not read file.");
    };
    fileReader.onload = (event) => {
      try {
        const parsed = JSON.parse(String(event.target?.result ?? ""));
        if (!isPlainObject(parsed)) {
          setJsonError("Import failed: JSON file must contain a top-level object.");
          return;
        }
        setFormData(parsed);
        setRawJsonStr(JSON.stringify(parsed, null, 2));
        setJsonError(null);
      } catch {
        setJsonError("Import failed: Invalid JSON file");
      }
    };
    fileReader.readAsText(file, "UTF-8");
    e.target.value = "";
  };

  const propertyKeys = Array.from(
    new Set([...Object.keys(schemaProperties), ...Object.keys(formData)])
  );

  return (
    <div style={{ marginTop: "1rem", borderTop: "1px solid var(--np-surface-2, rgba(255, 255, 255, 0.08))", paddingTop: "0.75rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
          style={{
            background: "none",
            border: "none",
            color: "var(--np-accent)",
            fontSize: "0.85rem",
            fontWeight: 600,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "0.4rem",
            padding: 0,
          }}
        >
          <Icon name="settings" style={{ width: "14px", height: "14px" }} />
          <span>{isOpen ? "Hide Configuration" : "Configure Plugin"} (v{plugin.config_version})</span>
          {isDirty && (
            <Badge tone="notable">Unsaved changes</Badge>
          )}
        </button>

        {isOpen && (
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              type="button"
              onClick={() => setShowJsonMode(!showJsonMode)}
              style={{
                background: "var(--np-surface-1)",
                border: "1px solid var(--np-border)",
                borderRadius: "4px",
                color: "var(--np-text-dim)",
                fontSize: "0.75rem",
                padding: "0.2rem 0.5rem",
                cursor: "pointer",
              }}
            >
              {showJsonMode ? "Form View" : "Raw JSON"}
            </button>
            <button
              type="button"
              onClick={() => setShowDiff(!showDiff)}
              style={{
                background: "var(--np-surface-1)",
                border: "1px solid var(--np-border)",
                borderRadius: "4px",
                color: "var(--np-text-dim)",
                fontSize: "0.75rem",
                padding: "0.2rem 0.5rem",
                cursor: "pointer",
              }}
            >
              {showDiff ? "Hide Diff" : "Show Diff"}
            </button>
          </div>
        )}
      </div>

      {isOpen && (
        <form onSubmit={handleSubmit} style={{ marginTop: "1rem", background: "var(--np-surface-recessed)", border: "1px solid var(--np-border)", padding: "1rem", borderRadius: "var(--np-radius-sm)" }}>
          {showDiff && (
            <div style={{ marginBottom: "1rem", padding: "0.75rem", background: "var(--np-surface-1)", border: "1px solid var(--np-border)", borderRadius: "var(--np-radius-sm)", fontFamily: "var(--np-font-mono)", fontSize: "var(--np-fs-xs)" }}>
              <div style={{ color: "var(--np-text-dim)", fontWeight: 600, marginBottom: "0.25rem" }}>Live vs Raw Diff (secrets redacted)</div>
              <div style={{ color: "var(--np-good)" }}>Current: {JSON.stringify(redactSecrets(isPlainObject(plugin.config) ? plugin.config : {}, secretKeys))}</div>
              <div style={{ color: "var(--np-accent-strong)" }}>Pending: {JSON.stringify(redactSecrets(formData, secretKeys))}</div>
            </div>
          )}

          {showJsonMode ? (
            <div>
              <textarea
                aria-label={`Raw JSON configuration for ${plugin.name}`}
                value={rawJsonStr}
                onChange={(e) => handleRawJsonChange(e.target.value)}
                rows={8}
                style={{
                  width: "100%",
                  background: "var(--np-surface-1)",
                  color: "var(--np-text)",
                  fontFamily: "var(--np-font-mono)",
                  fontSize: "var(--np-fs-sm)",
                  border: jsonError ? "1px solid var(--np-finding)" : "1px solid var(--np-border-strong)",
                  borderRadius: "var(--np-radius-sm)",
                  padding: "0.75rem",
                  boxSizing: "border-box",
                }}
              />
              {jsonError && (
                <div style={{ color: "var(--np-finding)", fontSize: "0.8rem", marginTop: "0.25rem", display: "flex", alignItems: "center", gap: "0.3rem" }}>
                  <Icon name="alertTriangle" style={{ width: "13px", height: "13px" }} />
                  <span>{jsonError}</span>
                </div>
              )}
            </div>
          ) : propertyKeys.length === 0 ? (
            <div style={{ color: "var(--np-text-dim)", fontSize: "0.85rem", fontStyle: "italic" }}>
              No configuration properties defined for this plugin.
            </div>
          ) : (
            <div style={{ display: "grid", gap: "0.85rem" }}>
              {propertyKeys.map((key) => {
                const schema = schemaProperties[key] || {};
                const value = formData[key] !== undefined ? formData[key] : schema.default ?? "";
                const isSecret = secretKeys.has(key);
                const isRevealed = Boolean(revealedSecrets[key]);
                const fieldId = `plugin-cfg-${plugin.name}-${key}`;

                return (
                  <div key={key} style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label htmlFor={fieldId} style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--np-text)" }}>
                        {key} {schema.type && <span style={{ color: "var(--np-text-mute)", fontWeight: "normal" }}>({schema.type})</span>}
                      </label>
                      {isSecret && (
                        <button
                          type="button"
                          aria-pressed={isRevealed}
                          onClick={() =>
                            setRevealedSecrets((prev) => ({ ...prev, [key]: !prev[key] }))
                          }
                          style={{ background: "none", border: "none", color: "var(--np-accent)", fontSize: "0.75rem", cursor: "pointer" }}
                        >
                          {isRevealed ? "Mask Secret" : "Show Secret"}
                        </button>
                      )}
                    </div>

                    {schema.type === "boolean" ? (
                      <input
                        id={fieldId}
                        type="checkbox"
                        checked={Boolean(value)}
                        onChange={(e) => handleChange(key, e.target.checked)}
                        style={{ alignSelf: "flex-start", cursor: "pointer" }}
                      />
                    ) : schema.type === "integer" || schema.type === "number" ? (
                      <input
                        id={fieldId}
                        type="number"
                        value={value === null || Number.isNaN(value) ? "" : value}
                        min={schema.minimum}
                        max={schema.maximum}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw.trim() === "") {
                            handleChange(key, undefined);
                            return;
                          }
                          const parsed =
                            schema.type === "integer" ? parseInt(raw, 10) : parseFloat(raw);
                          if (!Number.isNaN(parsed)) {
                            handleChange(key, parsed);
                          }
                        }}
                        style={{
                          background: "var(--np-surface-1)",
                          border: "1px solid var(--np-border-strong)",
                          borderRadius: "var(--np-radius-xs)",
                          color: "var(--np-text)",
                          padding: "0.4rem 0.6rem",
                          fontSize: "var(--np-fs-sm)",
                        }}
                      />
                    ) : (
                      <input
                        id={fieldId}
                        type={isSecret && !isRevealed ? "password" : "text"}
                        value={typeof value === "object" ? JSON.stringify(value) : value}
                        onChange={(e) => handleChange(key, e.target.value)}
                        style={{
                          background: "var(--np-surface-1)",
                          border: "1px solid var(--np-border-strong)",
                          borderRadius: "var(--np-radius-xs)",
                          color: "var(--np-text)",
                          padding: "0.4rem 0.6rem",
                          fontSize: "var(--np-fs-sm)",
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1rem", flexWrap: "wrap", gap: "0.5rem" }}>
            <div style={{ display: "flex", gap: "0.4rem" }}>
              <button
                type="button"
                onClick={handleExport}
                style={{
                  background: "var(--np-surface-1)",
                  border: "1px solid var(--np-border)",
                  borderRadius: "4px",
                  color: "var(--np-text-dim)",
                  fontSize: "0.75rem",
                  padding: "0.3rem 0.6rem",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.3rem",
                }}
              >
                <Icon name="download" style={{ width: "12px", height: "12px" }} />
                <span>Export</span>
              </button>
              <label
                style={{
                  background: "var(--np-surface-1)",
                  border: "1px solid var(--np-border)",
                  borderRadius: "4px",
                  color: "var(--np-text-dim)",
                  fontSize: "0.75rem",
                  padding: "0.3rem 0.6rem",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.3rem",
                }}
              >
                <Icon name="upload" style={{ width: "12px", height: "12px" }} />
                <span>Import</span>
                <input type="file" accept=".json" onChange={handleImport} style={{ display: "none" }} />
              </label>
            </div>

            <div style={{ display: "flex", gap: "0.5rem" }}>
              <Button type="button" variant="standard" disabled={busy} onClick={() => setConfirmResetOpen(true)}>
                Restore Defaults
              </Button>
              <Button type="submit" variant="primary" disabled={busy || Boolean(jsonError)} busy={busy}>
                Save Config
              </Button>
            </div>
          </div>
          <Modal
            open={confirmResetOpen}
            onClose={() => setConfirmResetOpen(false)}
            title="Restore default configuration?"
            footer={
              <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
                <Button type="button" variant="standard" onClick={() => setConfirmResetOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => {
                    setConfirmResetOpen(false);
                    void onReset();
                  }}
                >
                  Restore Defaults
                </Button>
              </div>
            }
          >
            <p style={{ margin: 0, color: "var(--np-text-dim)" }}>
              Revert <strong>{plugin.name}</strong> to its default settings? Any unsaved edits will be discarded.
            </p>
          </Modal>
        </form>
      )}
    </div>
  );
}
