import { useTranslation } from "react-i18next";
import { Button, EmptyState, Notice, Skeleton } from "@netpulse/components";
import { Icon } from "../icons";
import { IncidentTimelineViz } from "@netpulse/viz";
import { useSecurityController, getFindingKey } from "../hooks/useSecurityController";
import { SecuritySummaryKpis } from "./Security/SecuritySummaryKpis";
import { SecurityFilters } from "./Security/SecurityFilters";
import { FindingCard } from "./Security/FindingCard";
import { useEvidenceNavigation } from "../context/EvidenceNavigationContext";

export function Security() {
  const { t } = useTranslation(["security", "common"]);
  const { navigateToEvidence } = useEvidenceNavigation();
  const {
    findings,
    filteredFindings,
    loaded,
    notice,
    setNotice,
    category,
    setCategory,
    showExpected,
    toggleShowExpected,
    expectedSet,
    markExpected,
    unmarkExpected,
    summary,
    refresh,
    announcement,
  } = useSecurityController();

  if (!loaded) {
    return (
      <section className="np-security" aria-label="Security findings loading" aria-busy="true">
        <div className="np-kpis" style={{ marginBottom: "1.5rem" }}>
          <Skeleton height={70} width="100%" />
          <Skeleton height={70} width="100%" />
          <Skeleton height={70} width="100%" />
          <Skeleton height={70} width="100%" />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <Skeleton height={150} width="100%" />
          <Skeleton height={150} width="100%" />
        </div>
      </section>
    );
  }

  return (
    <section className="np-security" aria-label={t("common:navigation.security") || t("title")}>
      {/* Screen Reader Live Region */}
      <div className="np-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <header style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "var(--np-3)", marginBottom: "var(--np-4)", flexWrap: "wrap" }}>
        <div>
          <h1 style={{ fontSize: "var(--np-fs-xl)", fontWeight: 650, margin: "0 0 0.25rem 0", color: "var(--np-text)" }}>
            {t("title")}
          </h1>
          <p style={{ fontSize: "var(--np-fs-sm)", color: "var(--np-text-dim)", margin: 0 }}>
            {t("desc")}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void refresh()}>
          {t("common:actions.refresh")}
        </Button>
      </header>

      {notice && (
        <Notice
          message={notice}
          level="error"
          onDismiss={() => setNotice(null)}
          action={
            <Button variant="secondary" size="sm" onClick={() => void refresh()}>
              {t("common:actions.refresh")}
            </Button>
          }
        />
      )}

      {findings.length === 0 ? (
        notice ? null : (
          <EmptyState
            icon={<Icon name="security" />}
            title="Zero Anomalies Detected"
            description={t("empty")}
          />
        )
      ) : (
        <>
          {/* Summary KPI Cards */}
          <SecuritySummaryKpis
            total={summary.total}
            anomaly={summary.anomaly}
            suspicious={summary.suspicious}
            informational={summary.informational}
          />

          {/* Category & Expected Filters */}
          <SecurityFilters
            category={category}
            onCategoryChange={setCategory}
            showExpected={showExpected}
            onToggleShowExpected={toggleShowExpected}
            expectedCount={summary.expectedCount}
          />

          {/* Incident Timeline Visualizer */}
          {filteredFindings.length > 0 && (
            <div className="np-security__timeline-container">
              <IncidentTimelineViz findings={filteredFindings} onNavigateEvidence={navigateToEvidence} />
            </div>
          )}

          {/* Findings List or Classified Empty States */}
          {filteredFindings.length > 0 ? (
            filteredFindings.map((f) => {
              const key = getFindingKey(f);
              const isExpected = expectedSet.has(key);

              return (
                <FindingCard
                  key={key}
                  finding={f}
                  expected={isExpected}
                  onToggleExpected={() => {
                    if (isExpected) {
                      unmarkExpected(key);
                    } else {
                      markExpected(key);
                    }
                  }}
                />
              );
            })
          ) : (
            <EmptyState
              compact
              title="No Matching Findings"
              description={category !== "all" ? t("no_filter_matches") : t("all_suppressed")}
              action={
                category !== "all" ? (
                  <button type="button" className="np-btn np-btn--ghost np-btn--sm" onClick={() => setCategory("all")}>
                    Show All Categories
                  </button>
                ) : undefined
              }
            />
          )}
        </>
      )}
    </section>
  );
}
