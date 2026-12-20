//! Modular Session Semantic Diff Engine with Provenance & Confidence Scoring (ADR-003).
//!
//! Compares two committed sessions using real flow metrics and protocol events.
//! When either session is missing or lacks sufficient timing samples, the report
//! states that honestly instead of fabricating deltas.

use netpulse_core::net::L7Proto;
use netpulse_core::{Flow, ProtoEvent, ProtoEventKind};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SessionDiffReport {
    pub session_id_a: u64,
    pub session_id_b: u64,
    pub rtt_delta_ms: f32,
    pub ttfb_delta_ms: f32,
    pub protocol_shift: String,
    pub semantic_explanation: String,
    pub confidence: String, // "High", "Medium", "Low", "Unavailable"
    pub evidence: Vec<String>,
}

#[derive(Debug, Default)]
struct SessionStats {
    flow_count: usize,
    total_bytes: u64,
    total_packets: u64,
    total_retransmits: u32,
    avg_rtt_ms: Option<f32>,
    avg_ttfb_ms: Option<f32>,
    dominant_l7: Option<&'static str>,
}

fn summarize_session(flows: &[&Flow], events: &[ProtoEvent]) -> SessionStats {
    let mut stats = SessionStats {
        flow_count: flows.len(),
        ..SessionStats::default()
    };
    if flows.is_empty() {
        return stats;
    }

    let mut rtt_sum = 0.0_f64;
    let mut rtt_count = 0usize;
    let mut proto_bytes: std::collections::BTreeMap<&'static str, u64> =
        std::collections::BTreeMap::new();

    for f in flows {
        stats.total_bytes = stats.total_bytes.saturating_add(f.stats.bytes);
        stats.total_packets = stats.total_packets.saturating_add(f.stats.packets);
        stats.total_retransmits = stats.total_retransmits.saturating_add(f.stats.retransmits);
        if let Some(rtt_ns) = f.stats.rtt_estimate_nanos {
            rtt_sum += (rtt_ns as f64) / 1_000_000.0;
            rtt_count += 1;
        }
        *proto_bytes.entry(l7_name(Some(f.l7))).or_insert(0) += f.stats.bytes.max(1);
    }

    if rtt_count > 0 {
        stats.avg_rtt_ms = Some((rtt_sum / rtt_count as f64) as f32);
    }

    // Approximate TTFB from earliest HTTP request -> HTTP response per flow when present.
    let mut req_ts: std::collections::HashMap<u64, u64> = std::collections::HashMap::new();
    let mut ttfb_sum = 0.0_f64;
    let mut ttfb_count = 0usize;
    let mut sorted_events: Vec<&ProtoEvent> = events.iter().collect();
    sorted_events.sort_by_key(|e| e.ts.mono_nanos);
    for ev in sorted_events {
        match ev.kind {
            ProtoEventKind::HttpRequest => {
                req_ts.entry(ev.flow_id).or_insert(ev.ts.mono_nanos);
            }
            ProtoEventKind::HttpResponse => {
                if let Some(start) = req_ts.remove(&ev.flow_id) {
                    if ev.ts.mono_nanos >= start {
                        ttfb_sum += ((ev.ts.mono_nanos - start) as f64) / 1_000_000.0;
                        ttfb_count += 1;
                    }
                }
            }
            _ => {}
        }
    }
    if ttfb_count > 0 {
        stats.avg_ttfb_ms = Some((ttfb_sum / ttfb_count as f64) as f32);
    }

    stats.dominant_l7 = proto_bytes
        .into_iter()
        .filter(|(p, _)| *p != "Unknown")
        .max_by_key(|(_, bytes)| *bytes)
        .map(|(p, _)| p);

    stats
}

fn l7_name(proto: Option<L7Proto>) -> &'static str {
    match proto {
        Some(L7Proto::Dns) => "DNS",
        Some(L7Proto::Tls) => "TLS",
        Some(L7Proto::Http1) => "HTTP/1.1",
        Some(L7Proto::Http2) => "HTTP/2",
        Some(L7Proto::Http3) => "HTTP/3",
        Some(L7Proto::Quic) => "QUIC",
        _ => "Unknown",
    }
}

fn round1(v: f32) -> f32 {
    (v * 10.0).round() / 10.0
}

#[derive(Debug)]
pub struct SessionDiffEngine;

impl SessionDiffEngine {
    /// Compare two sessions using real committed flows and protocol events.
    /// Returns honest `"Unavailable"` confidence when either session has no flows.
    pub fn compare_with_data(
        session_id_a: u64,
        session_id_b: u64,
        flows_a: &[&Flow],
        flows_b: &[&Flow],
        events_a: &[ProtoEvent],
        events_b: &[ProtoEvent],
    ) -> SessionDiffReport {
        let sa = summarize_session(flows_a, events_a);
        let sb = summarize_session(flows_b, events_b);

        if sa.flow_count == 0 || sb.flow_count == 0 {
            let mut missing = Vec::new();
            if sa.flow_count == 0 {
                missing.push(format!("Session #{session_id_a}"));
            }
            if sb.flow_count == 0 {
                missing.push(format!("Session #{session_id_b}"));
            }
            let explanation = format!(
                "Insufficient telemetry to compare Session #{session_id_a} and Session #{session_id_b}: no committed flows found for {}.",
                missing.join(" and ")
            );
            return SessionDiffReport {
                session_id_a,
                session_id_b,
                rtt_delta_ms: 0.0,
                ttfb_delta_ms: 0.0,
                protocol_shift: "Unavailable".to_string(),
                semantic_explanation: explanation,
                confidence: "Unavailable".to_string(),
                evidence: vec![format!(
                    "Observed flows: Session #{session_id_a} = {}, Session #{session_id_b} = {}",
                    sa.flow_count, sb.flow_count
                )],
            };
        }

        let (rtt_delta_ms, has_rtt) = match (sa.avg_rtt_ms, sb.avg_rtt_ms) {
            (Some(a), Some(b)) => (round1(b - a), true),
            _ => (0.0, false),
        };
        let (ttfb_delta_ms, has_ttfb) = match (sa.avg_ttfb_ms, sb.avg_ttfb_ms) {
            (Some(a), Some(b)) => (round1(b - a), true),
            _ => (0.0, false),
        };

        let proto_a = sa.dominant_l7.unwrap_or("Unknown");
        let proto_b = sb.dominant_l7.unwrap_or("Unknown");
        let protocol_shift = if proto_a == proto_b {
            format!("Unchanged ({proto_a})")
        } else {
            format!("{proto_a} → {proto_b}")
        };

        let mut evidence = vec![
            format!(
                "Flows compared: Session #{session_id_a} = {} ({} bytes, {} retransmits), Session #{session_id_b} = {} ({} bytes, {} retransmits)",
                sa.flow_count,
                sa.total_bytes,
                sa.total_retransmits,
                sb.flow_count,
                sb.total_bytes,
                sb.total_retransmits
            ),
        ];
        if has_rtt {
            evidence.push(format!(
                "Average RTT: {:.1} ms → {:.1} ms (delta {:+.1} ms)",
                sa.avg_rtt_ms.unwrap_or(0.0),
                sb.avg_rtt_ms.unwrap_or(0.0),
                rtt_delta_ms
            ));
        } else {
            evidence.push("RTT samples unavailable for one or both sessions".to_string());
        }
        if has_ttfb {
            evidence.push(format!(
                "Average HTTP TTFB: {:.1} ms → {:.1} ms (delta {:+.1} ms)",
                sa.avg_ttfb_ms.unwrap_or(0.0),
                sb.avg_ttfb_ms.unwrap_or(0.0),
                ttfb_delta_ms
            ));
        }
        if proto_a != proto_b {
            evidence.push(format!("Dominant L7 protocol shifted: {protocol_shift}"));
        } else {
            evidence.push(format!("Dominant L7 protocol remained {proto_a}"));
        }

        let confidence = if has_rtt && has_ttfb && sa.flow_count >= 2 && sb.flow_count >= 2 {
            "High"
        } else if has_rtt || has_ttfb {
            "Medium"
        } else {
            "Low"
        }
        .to_string();

        let semantic_explanation = if !has_rtt {
            format!(
                "Compared Session #{session_id_a} and Session #{session_id_b} across {} vs {} flows ({protocol_shift}). RTT timing samples were unavailable, so latency improvement or regression cannot be asserted.",
                sa.flow_count, sb.flow_count
            )
        } else if rtt_delta_ms < -0.5 {
            format!(
                "Session #{session_id_b} had {:.1} ms lower average RTT than Session #{session_id_a} ({protocol_shift}).",
                rtt_delta_ms.abs()
            )
        } else if rtt_delta_ms > 0.5 {
            format!(
                "Session #{session_id_b} had {:.1} ms higher average RTT than Session #{session_id_a} ({protocol_shift}).",
                rtt_delta_ms.abs()
            )
        } else {
            format!(
                "Session #{session_id_b} and Session #{session_id_a} showed comparable average RTT (delta {:+.1} ms, {protocol_shift}).",
                rtt_delta_ms
            )
        };

        SessionDiffReport {
            session_id_a,
            session_id_b,
            rtt_delta_ms,
            ttfb_delta_ms,
            protocol_shift,
            semantic_explanation,
            confidence,
            evidence,
        }
    }

    /// Fallback entry point when no flow data is provided. Returns an honest
    /// `"Unavailable"` report rather than fabricated latency deltas.
    pub fn compare(session_id_a: u64, session_id_b: u64) -> SessionDiffReport {
        Self::compare_with_data(session_id_a, session_id_b, &[], &[], &[], &[])
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use netpulse_core::net::{FiveTuple, L4Proto};
    use netpulse_core::{FlowMetrics, FlowState, Timestamp};
    use std::net::{IpAddr, Ipv4Addr};

    fn test_flow(id: u64, l7: L7Proto, rtt_ms: Option<u64>, bytes: u64, retrans: u32) -> Flow {
        Flow {
            id,
            key: FiveTuple::new(
                IpAddr::V4(Ipv4Addr::new(192, 168, 1, 10)),
                50000,
                IpAddr::V4(Ipv4Addr::new(93, 184, 216, 34)),
                443,
                L4Proto::Tcp,
            ),
            first_ts: Timestamp::new(id * 1_000_000, id * 1_000_000),
            last_ts: Timestamp::new(id * 1_000_000 + 500_000, id * 1_000_000 + 500_000),
            l4: L4Proto::Tcp,
            l7,
            stats: FlowMetrics {
                bytes,
                packets: 10,
                rtt_estimate_nanos: rtt_ms.map(|ms| ms * 1_000_000),
                retransmits: retrans,
                loss_indicators: retrans,
            },
            state: FlowState::Closed,
        }
    }

    #[test]
    fn test_compare_without_data_is_honestly_unavailable() {
        let report = SessionDiffEngine::compare(1, 2);
        assert_eq!(report.confidence, "Unavailable");
        assert_eq!(report.rtt_delta_ms, 0.0);
        assert_eq!(report.ttfb_delta_ms, 0.0);
        assert_eq!(report.protocol_shift, "Unavailable");
        assert!(report
            .semantic_explanation
            .contains("Insufficient telemetry"));
    }

    #[test]
    fn test_compare_with_real_flow_data_computes_accurate_deltas() {
        let f1 = test_flow(1, L7Proto::Http1, Some(80), 1200, 2);
        let f2 = test_flow(2, L7Proto::Http3, Some(30), 1000, 0);
        let ev_a = vec![
            ProtoEvent {
                flow_id: 1,
                ts: Timestamp::new(10_000_000, 10_000_000),
                kind: ProtoEventKind::HttpRequest,
            },
            ProtoEvent {
                flow_id: 1,
                ts: Timestamp::new(110_000_000, 110_000_000),
                kind: ProtoEventKind::HttpResponse,
            },
        ];
        let ev_b = vec![
            ProtoEvent {
                flow_id: 2,
                ts: Timestamp::new(10_000_000, 10_000_000),
                kind: ProtoEventKind::HttpRequest,
            },
            ProtoEvent {
                flow_id: 2,
                ts: Timestamp::new(60_000_000, 60_000_000),
                kind: ProtoEventKind::HttpResponse,
            },
        ];

        let report = SessionDiffEngine::compare_with_data(1, 2, &[&f1], &[&f2], &ev_a, &ev_b);
        assert_eq!(report.rtt_delta_ms, -50.0);
        assert_eq!(report.ttfb_delta_ms, -50.0);
        assert_eq!(report.protocol_shift, "HTTP/1.1 → HTTP/3");
        assert_eq!(report.confidence, "Medium");
    }

    #[test]
    fn test_session_diff_performance_benchmark() {
        let start = std::time::Instant::now();
        for i in 0..10_000 {
            let report = SessionDiffEngine::compare(i, i + 1);
            assert_eq!(report.confidence, "Unavailable");
            assert!(!report.evidence.is_empty());
        }
        let elapsed = start.elapsed();
        assert!(
            elapsed.as_millis() < 200,
            "Diff engine benchmark too slow: {:?}",
            elapsed
        );
    }
}
