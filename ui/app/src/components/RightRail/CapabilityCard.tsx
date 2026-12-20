import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { API_VERSION } from "@netpulse/contract";
import { query } from "../../ipc";

interface RegistryNode {
  id: string;
  name: string;
  enabled: boolean;
  failure_reason?: string | null;
}

export function CapabilityCard() {
  const { t } = useTranslation("common");
  const [handshake, setHandshake] = useState<{
    apiVersion: number;
    hostVersion: number;
    compatible: boolean;
  } | null>(null);

  const [nodes, setNodes] = useState<RegistryNode[] | null>(null);

  useEffect(() => {
    let cancelled = false;

    query({ kind: "handshake", client_version: API_VERSION })
      .then((res) => {
        if (!cancelled && res.kind === "handshake") {
          setHandshake({
            apiVersion: API_VERSION,
            hostVersion: res.handshake.host_version,
            compatible: res.handshake.compatible,
          });
        }
      })
      .catch(() => {
        /* Leave handshake null so UI shows honest unavailable state */
      });

    query({ kind: "getCapabilityRegistry" })
      .then((res) => {
        if (!cancelled && res.kind === "capabilityRegistry" && res.registry) {
          if (Array.isArray(res.registry.nodes)) {
            setNodes(res.registry.nodes as RegistryNode[]);
          } else if (Array.isArray(res.registry.capabilities)) {
            setNodes(
              (res.registry.capabilities as string[]).map((name) => ({
                id: name,
                name,
                enabled: true,
              }))
            );
          } else {
            setNodes([]);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setNodes([]);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const enabledCount = nodes ? nodes.filter((n) => n.enabled).length : 0;

  return (
    <section className="np-rail-card np-capability-card">
      <h2 className="np-rail-card__title">{t("rail.capability_registry")}</h2>
      <ul className="np-rail-list" style={{ marginBottom: "0.5rem" }}>
        <li>
          API Version
          <span className="np-rail-list__val">v{handshake?.apiVersion ?? API_VERSION}</span>
        </li>
        <li>
          Engine Version
          <span className="np-rail-list__val">
            {handshake ? `v${handshake.hostVersion}` : "Unavailable"}
          </span>
        </li>
        <li>
          Status
          <span
            className="np-rail-list__val"
            style={{
              color: handshake
                ? handshake.compatible
                  ? "var(--np-good)"
                  : "var(--np-finding)"
                : "var(--np-text-dim)",
              fontWeight: 500,
            }}
          >
            {handshake ? (handshake.compatible ? "Compatible" : "Incompatible") : "Unavailable"}
          </span>
        </li>
      </ul>
      <div
        className="np-rail-card__title"
        style={{ fontSize: "var(--np-fs-xs)", marginBottom: "0.4rem", textTransform: "uppercase" }}
      >
        Capabilities ({nodes ? enabledCount : "—"})
      </div>
      {nodes && nodes.length > 0 ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem" }}>
          {nodes.map((cap) => (
            <span
              key={cap.id}
              className="np-evidence np-evidence--static"
              title={cap.failure_reason ?? (cap.enabled ? "Enabled" : "Unavailable")}
              style={{
                fontSize: "var(--np-fs-2xs)",
                padding: "0.15rem 0.4rem",
                opacity: cap.enabled ? 1 : 0.6,
              }}
            >
              {cap.enabled ? cap.name : `${cap.name} (off)`}
            </span>
          ))}
        </div>
      ) : (
        <p style={{ margin: 0, fontSize: "var(--np-fs-xs)", color: "var(--np-text-mute)" }}>
          {nodes === null ? "Loading capabilities…" : "No capability data reported."}
        </p>
      )}
    </section>
  );
}
