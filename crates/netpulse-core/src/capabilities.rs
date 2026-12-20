//! Subsystem Capability Registry & Dependency Graph.
//!
//! Exposes centralized capability detection and prerequisite chains for UI and plugins.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CapabilityNode {
    pub id: String,
    pub name: String,
    pub enabled: bool,
    pub prerequisites: Vec<String>,
    pub failure_reason: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DiagnosticsCapabilities {
    pub supports_raw_sockets: bool,
    pub supports_icmp_ping: bool,
    pub supports_traceroute: bool,
    pub supports_bufferbloat: bool,
    pub unavailable_reason: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SandboxCapabilities {
    pub enabled: bool,
    pub supported_protocols: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ContainerCapabilities {
    pub enabled: bool,
    pub active_runtimes: Vec<String>,
    pub unavailable_reason: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FleetCapabilities {
    pub enabled: bool,
    pub supported_transports: Vec<String>,
    pub max_agents: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CapabilityRegistry {
    pub diagnostics: DiagnosticsCapabilities,
    pub sandbox: SandboxCapabilities,
    pub containers: ContainerCapabilities,
    pub fleet: FleetCapabilities,
    pub nodes: Vec<CapabilityNode>,
}

impl Default for CapabilityRegistry {
    fn default() -> Self {
        Self {
            diagnostics: DiagnosticsCapabilities {
                supports_raw_sockets: false,
                supports_icmp_ping: true,
                supports_traceroute: true,
                supports_bufferbloat: true,
                unavailable_reason: Some(
                    "Raw-socket UDP/TCP_SYN traceroute requires elevated privileges and is not enabled; ICMP ping and ICMP traceroute use unprivileged OS APIs.".into(),
                ),
            },
            sandbox: SandboxCapabilities {
                enabled: true,
                supported_protocols: vec![
                    "Ethernet".into(),
                    "IPv4".into(),
                    "IPv6".into(),
                    "ICMP".into(),
                    "UDP".into(),
                    "TCP".into(),
                    "DNS".into(),
                    "TLS 1.3".into(),
                    "HTTP/1.1".into(),
                    "HTTP/2".into(),
                    "HTTP/3".into(),
                    "QUIC".into(),
                ],
            },
            containers: ContainerCapabilities {
                enabled: false,
                active_runtimes: Vec::new(),
                unavailable_reason: Some(
                    "Container runtime probing is not yet implemented.".into(),
                ),
            },
            fleet: FleetCapabilities {
                enabled: false,
                supported_transports: vec!["LocalIPC".into()],
                max_agents: 0,
            },
            nodes: vec![
                CapabilityNode {
                    id: "sys.raw_socket".into(),
                    name: "Raw Socket Access".into(),
                    enabled: false,
                    prerequisites: vec![],
                    failure_reason: Some("Not probed; ICMP diagnostics use unprivileged OS APIs.".into()),
                },
                CapabilityNode {
                    id: "diag.traceroute".into(),
                    name: "ICMP Traceroute".into(),
                    enabled: true,
                    prerequisites: vec![],
                    failure_reason: None,
                },
            ],
        }
    }
}
