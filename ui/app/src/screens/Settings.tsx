import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Badge, Card, Notice, SegmentedControl, Select, Tabs } from "@netpulse/components";
import type { HealthStatus, ProjectionDepth } from "@netpulse/contract";
import { changeLanguage, SUPPORTED_LANGUAGES, type Language } from "../i18n";
import { useDisclosure, DEPTHS } from "../modes/DisclosureContext";
import { useThemeContext, type ThemePreference } from "../modes/useTheme";
import { query } from "../ipc";
import { ZeroEgressBadge } from "../components/ZeroEgressBadge";

type SettingsTab = "appearance" | "privacy" | "system";

export function Settings() {
  const { t, i18n } = useTranslation(["settings", "common"]);
  const { preference, setPreference } = useThemeContext();
  const { depth, setDepth } = useDisclosure();
  const [tab, setTab] = useState<SettingsTab>("appearance");
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState(false);

  const rawLang = (i18n.language || "en").split("-")[0] || "en";
  const currentLang: Language = SUPPORTED_LANGUAGES.includes(rawLang as Language)
    ? (rawLang as Language)
    : "en";

  useEffect(() => {
    let cancelled = false;
    query({ kind: "healthCheck" })
      .then((res) => {
        if (!cancelled && res.kind === "health") {
          setHealth(res.status);
          setHealthError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setHealthError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const appearancePanel = (
    <div className="np-settings__stack">
      <Card>
        <h2 className="np-settings__section-title">{t("theme_section")}</h2>
        <p className="np-settings__section-desc">{t("theme_desc")}</p>
        <SegmentedControl<ThemePreference>
          ariaLabel={t("theme_section")}
          value={preference}
          onChange={setPreference}
          options={[
            { value: "light", label: t("themes.light") },
            { value: "dark", label: t("themes.dark") },
            { value: "system", label: t("themes.system") },
          ]}
        />
      </Card>

      <Card>
        <h2 className="np-settings__section-title">{t("language_section")}</h2>
        <p className="np-settings__section-desc">{t("language_desc")}</p>
        <div className="np-settings__control-narrow">
          <Select
            aria-label={t("language_section")}
            value={currentLang}
            onChange={(e) => void changeLanguage(i18n, e.target.value as Language)}
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang === "es" ? t("common:language.spanish") : t("common:language.english")}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      <Card>
        <h2 className="np-settings__section-title">{t("disclosure_section")}</h2>
        <p className="np-settings__section-desc">{t("disclosure_desc")}</p>
        <SegmentedControl<ProjectionDepth>
          ariaLabel={t("disclosure_section")}
          value={depth}
          onChange={setDepth}
          options={DEPTHS.map((d) => ({
            value: d,
            label: t(`common:depth.${d}`),
          }))}
        />
      </Card>
    </div>
  );

  const privacyPanel = (
    <div className="np-settings__stack">
      <ZeroEgressBadge
        title={t("privacy.title")}
        description={t("privacy.desc")}
        variant="detailed"
      />
      <Card>
        <div className="np-settings__row">
          <span className="np-settings__label">{t("privacy.ai_label")}</span>
          <Badge tone="good">{t("privacy.ai_local")}</Badge>
        </div>
      </Card>
    </div>
  );

  const systemPanel = (
    <div className="np-settings__stack">
      {healthError && <Notice level="info" message={t("system.unavailable")} />}
      <Card>
        <h2 className="np-settings__section-title">{t("system.title")}</h2>
        <dl className="np-settings__dl">
          <div className="np-settings__row">
            <dt className="np-settings__label">{t("system.status")}</dt>
            <dd>
              <Badge tone={health?.status === "healthy" ? "good" : healthError ? "neutral" : "notable"}>
                {health?.status ?? "—"}
              </Badge>
            </dd>
          </div>
          <div className="np-settings__row">
            <dt className="np-settings__label">{t("system.api_version")}</dt>
            <dd className="np-mono">{health ? `v${health.api_version}` : "—"}</dd>
          </div>
          <div className="np-settings__row">
            <dt className="np-settings__label">{t("system.engine_version")}</dt>
            <dd className="np-mono">{health?.version ?? "—"}</dd>
          </div>
          <div className="np-settings__row">
            <dt className="np-settings__label">{t("system.capture_state")}</dt>
            <dd>
              <Badge tone={health?.capture_running ? "good" : "neutral"}>
                {health?.capture_running ? t("system.capturing") : t("system.standby")}
              </Badge>
            </dd>
          </div>
          <div className="np-settings__row">
            <dt className="np-settings__label">{t("system.recording_state")}</dt>
            <dd>
              <Badge tone={health?.recording_active ? "good" : "neutral"}>
                {health?.recording_active ? t("system.recording_active") : t("system.recording_idle")}
              </Badge>
            </dd>
          </div>
          <div className="np-settings__row">
            <dt className="np-settings__label">{t("system.active_flows")}</dt>
            <dd className="np-tabular">{health ? health.active_flows : "—"}</dd>
          </div>
          <div className="np-settings__row">
            <dt className="np-settings__label">{t("system.active_sessions")}</dt>
            <dd className="np-tabular">{health ? health.active_sessions : "—"}</dd>
          </div>
        </dl>
      </Card>
    </div>
  );

  return (
    <section className="np-settings" aria-labelledby="settings-heading">
      <header className="np-settings__header">
        <h1 id="settings-heading" className="np-settings__title">
          {t("title")}
        </h1>
        <p className="np-settings__subtitle">{t("subtitle")}</p>
      </header>

      <Tabs<SettingsTab>
        ariaLabel={t("title")}
        variant="pill"
        orientation="vertical"
        value={tab}
        onChange={setTab}
        items={[
          { id: "appearance", label: t("tabs.appearance"), panel: appearancePanel },
          { id: "privacy", label: t("tabs.privacy"), panel: privacyPanel },
          { id: "system", label: t("tabs.system"), panel: systemPanel },
        ]}
      />
    </section>
  );
}
