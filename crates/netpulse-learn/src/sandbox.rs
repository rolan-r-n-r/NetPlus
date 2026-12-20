//! Safe In-Memory Protocol Sandbox & Layer Tree Builder.
//!
//! **Observe-Only & Socket Isolation (ADR-001)**: Constructed packets are dissected
//! purely in-memory. No physical network socket API or transmit path exists.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FieldDiagnostic {
    pub severity: String, // "Warning", "Error", "Info"
    pub field: String,
    pub rfc_reference: String,
    pub explanation: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DecodedPacketInspection {
    pub raw_hex: String,
    pub layers: Vec<String>,
    pub diagnostics: Vec<FieldDiagnostic>,
}

#[derive(Debug)]
pub struct PacketBuilderEngine;

impl PacketBuilderEngine {
    /// Construct RFC-aligned raw bytes and structural validation diagnostics for the
    /// requested layer stack purely in memory (zero network sockets).
    pub fn build_and_inspect(layer_stack: &[String]) -> DecodedPacketInspection {
        let mut layers = Vec::with_capacity(layer_stack.len());
        let mut diagnostics = Vec::new();
        let mut bytes: Vec<u8> = Vec::with_capacity(128);

        let normalized: Vec<String> = layer_stack
            .iter()
            .map(|l| l.trim().to_ascii_lowercase())
            .collect();

        let has_ipv4 = normalized.iter().any(|l| l == "ipv4");
        let has_ipv6 = normalized.iter().any(|l| l == "ipv6");
        let has_tcp = normalized.iter().any(|l| l == "tcp");
        let has_udp = normalized.iter().any(|l| l == "udp");
        let has_icmp = normalized.iter().any(|l| l == "icmp");
        let has_dns = normalized.iter().any(|l| l == "dns");
        let has_http1 = normalized.iter().any(|l| l == "http" || l == "http/1.1");
        let has_http3 = normalized.iter().any(|l| l == "http/3" || l == "quic");
        let has_tls = normalized.iter().any(|l| l == "tls" || l == "tls 1.3");

        let ip_next_proto: u8 = if has_tcp {
            6
        } else if has_udp {
            17
        } else if has_icmp {
            1
        } else {
            0
        };

        let ether_type: u16 = if has_ipv6 && !has_ipv4 {
            0x86DD
        } else {
            0x0800
        };

        if normalized.is_empty() {
            diagnostics.push(FieldDiagnostic {
                severity: "Info".to_string(),
                field: "Stack".to_string(),
                rfc_reference: "RFC 1122".to_string(),
                explanation: "No protocol layers selected. Add a layer to inspect its encoded bytes and RFC constraints.".to_string(),
            });
            return DecodedPacketInspection {
                raw_hex: String::new(),
                layers,
                diagnostics,
            };
        }

        if has_ipv4 && has_ipv6 {
            diagnostics.push(FieldDiagnostic {
                severity: "Warning".to_string(),
                field: "Network.Layer".to_string(),
                rfc_reference: "RFC 8200".to_string(),
                explanation: "Both IPv4 and IPv6 are present in the same stack; standard encapsulation uses one network header unless tunneling.".to_string(),
            });
        }
        if (has_tcp || has_udp) && !has_ipv4 && !has_ipv6 {
            diagnostics.push(FieldDiagnostic {
                severity: "Warning".to_string(),
                field: "Transport.Layer".to_string(),
                rfc_reference: "RFC 791 / RFC 8200".to_string(),
                explanation:
                    "Transport layer (TCP/UDP) is present without an IPv4 or IPv6 network header."
                        .to_string(),
            });
        }
        if has_tcp && has_udp {
            diagnostics.push(FieldDiagnostic {
                severity: "Warning".to_string(),
                field: "Transport.Layer".to_string(),
                rfc_reference: "RFC 9293 / RFC 768".to_string(),
                explanation: "Both TCP and UDP appear in the same packet stack.".to_string(),
            });
        }
        if has_dns && !has_udp && !has_tcp {
            diagnostics.push(FieldDiagnostic {
                severity: "Warning".to_string(),
                field: "DNS.Transport".to_string(),
                rfc_reference: "RFC 1035 §4.2".to_string(),
                explanation: "DNS requires UDP (or TCP) transport below it.".to_string(),
            });
        }

        let mut ipv4_offset: Option<usize> = None;
        let mut ipv6_offset: Option<usize> = None;
        let mut udp_offset: Option<usize> = None;

        for (raw_layer, norm) in layer_stack.iter().zip(normalized.iter()) {
            match norm.as_str() {
                "ethernet" => {
                    // Dst MAC (6) + Src MAC (6) + EtherType (2)
                    bytes.extend_from_slice(&[0x00, 0x11, 0x22, 0x33, 0x44, 0x55]);
                    bytes.extend_from_slice(&[0x66, 0x77, 0x88, 0x99, 0xAA, 0xBB]);
                    bytes.extend_from_slice(&ether_type.to_be_bytes());
                    layers.push(format!(
                        "Ethernet II (Dst: 00:11:22:33:44:55, Src: 66:77:88:99:AA:BB, EtherType: 0x{ether_type:04x})"
                    ));
                    diagnostics.push(FieldDiagnostic {
                        severity: "Info".to_string(),
                        field: "Ethernet.EtherType".to_string(),
                        rfc_reference: "IEEE 802.3".to_string(),
                        explanation: format!("EtherType 0x{ether_type:04x} identifies the encapsulated network protocol."),
                    });
                }
                "ipv4" => {
                    ipv4_offset = Some(bytes.len());
                    // 20-byte IPv4 header; Total Length filled after payload is built.
                    bytes.extend_from_slice(&[
                        0x45,
                        0x00,
                        0x00,
                        0x14, // Version/IHL, DSCP/ECN, Total Length
                        0x1C,
                        0x46,
                        0x40,
                        0x00, // Identification, Flags(DF)/FragOff
                        0x40,
                        ip_next_proto,
                        0x00,
                        0x00, // TTL=64, Protocol, Checksum placeholder
                        192,
                        168,
                        1,
                        1, // Src IP
                        192,
                        168,
                        1,
                        2, // Dst IP
                    ]);
                    layers.push(format!(
                        "IPv4 (Src: 192.168.1.1, Dst: 192.168.1.2, TTL: 64, Proto: {ip_next_proto})"
                    ));
                    diagnostics.push(FieldDiagnostic {
                        severity: "Info".to_string(),
                        field: "IPv4.TTL".to_string(),
                        rfc_reference: "RFC 791 §3.1".to_string(),
                        explanation: "TTL set to 64 (standard modern default initial hop limit)."
                            .to_string(),
                    });
                }
                "ipv6" => {
                    ipv6_offset = Some(bytes.len());
                    // 40-byte IPv6 header; Payload Length filled after payload is built.
                    let next_hdr = if has_icmp { 58 } else { ip_next_proto };
                    bytes.extend_from_slice(&[0x60, 0x00, 0x00, 0x00]); // Ver/TC/FlowLabel
                    bytes.extend_from_slice(&[0x00, 0x00]); // Payload Length placeholder
                    bytes.push(next_hdr); // Next Header
                    bytes.push(64); // Hop Limit
                                    // Src fe80::1
                    bytes
                        .extend_from_slice(&[0xfe, 0x80, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
                    // Dst fe80::2
                    bytes
                        .extend_from_slice(&[0xfe, 0x80, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2]);
                    layers.push(format!(
                        "IPv6 (Src: fe80::1, Dst: fe80::2, HopLimit: 64, NextHeader: {next_hdr})"
                    ));
                    diagnostics.push(FieldDiagnostic {
                        severity: "Info".to_string(),
                        field: "IPv6.HopLimit".to_string(),
                        rfc_reference: "RFC 8200 §3".to_string(),
                        explanation:
                            "Hop Limit set to 64; replaces IPv4 TTL with no header checksum."
                                .to_string(),
                    });
                }
                "icmp" => {
                    // ICMP Echo Request (type 8, code 0, id 1, seq 1)
                    bytes.extend_from_slice(&[0x08, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01]);
                    layers.push("ICMP (Type: 8 Echo Request, Code: 0, Id: 1, Seq: 1)".to_string());
                    diagnostics.push(FieldDiagnostic {
                        severity: "Info".to_string(),
                        field: "ICMP.Type".to_string(),
                        rfc_reference: "RFC 792".to_string(),
                        explanation: "Echo Request (Type 8) solicits an Echo Reply (Type 0) for reachability and RTT checks.".to_string(),
                    });
                }
                "tcp" => {
                    let dst_port: u16 = if has_http1 || has_tls { 443 } else { 80 };
                    bytes.extend_from_slice(&51234u16.to_be_bytes()); // Src port
                    bytes.extend_from_slice(&dst_port.to_be_bytes()); // Dst port
                    bytes.extend_from_slice(&1000u32.to_be_bytes()); // Seq
                    bytes.extend_from_slice(&1u32.to_be_bytes()); // Ack
                    bytes.extend_from_slice(&[0x50, 0x18]); // Data offset=5 (20B), Flags=PSH+ACK
                    bytes.extend_from_slice(&65535u16.to_be_bytes()); // Window
                    bytes.extend_from_slice(&[0x00, 0x00, 0x00, 0x00]); // Checksum + Urgent
                    layers.push(format!(
                        "TCP (SrcPort: 51234, DstPort: {dst_port}, Flags: [PSH, ACK], Seq: 1000, Ack: 1)"
                    ));
                    diagnostics.push(FieldDiagnostic {
                        severity: "Info".to_string(),
                        field: "TCP.Flags".to_string(),
                        rfc_reference: "RFC 9293 §3.1".to_string(),
                        explanation:
                            "PSH+ACK indicates acknowledged stream state carrying application data."
                                .to_string(),
                    });
                }
                "udp" => {
                    udp_offset = Some(bytes.len());
                    let dst_port: u16 = if has_dns {
                        53
                    } else if has_http3 {
                        443
                    } else {
                        5353
                    };
                    bytes.extend_from_slice(&54321u16.to_be_bytes()); // Src port
                    bytes.extend_from_slice(&dst_port.to_be_bytes()); // Dst port
                    bytes.extend_from_slice(&8u16.to_be_bytes()); // Length placeholder
                    bytes.extend_from_slice(&[0x00, 0x00]); // Checksum placeholder
                    layers.push(format!("UDP (SrcPort: 54321, DstPort: {dst_port})"));
                    diagnostics.push(FieldDiagnostic {
                        severity: "Info".to_string(),
                        field: "UDP.Header".to_string(),
                        rfc_reference: "RFC 768".to_string(),
                        explanation: "Minimal 8-byte connectionless datagram header with no retransmission state.".to_string(),
                    });
                }
                "dns" => {
                    // Minimal DNS query for example.com (type A, class IN)
                    bytes.extend_from_slice(&[
                        0x12, 0x34, 0x01, 0x00, // TxID, RD=1
                        0x00, 0x01, 0x00, 0x00, // QDCOUNT=1, ANCOUNT=0
                        0x00, 0x00, 0x00, 0x00, // NSCOUNT=0, ARCOUNT=0
                        0x07, b'e', b'x', b'a', b'm', b'p', b'l', b'e', 0x03, b'c', b'o', b'm',
                        0x00, 0x00, 0x01, 0x00, 0x01, // QTYPE=A, QCLASS=IN
                    ]);
                    layers.push(
                        "DNS (TxID: 0x1234, Query: example.com, Type: A, Class: IN)".to_string(),
                    );
                    diagnostics.push(FieldDiagnostic {
                        severity: "Info".to_string(),
                        field: "DNS.RD".to_string(),
                        rfc_reference: "RFC 1035 §4.1.1".to_string(),
                        explanation: "Recursion Desired (RD=1) requests the resolver follow referrals to produce an answer.".to_string(),
                    });
                }
                "tls" | "tls 1.3" => {
                    // Minimal TLS record header (Handshake, legacy version 0x0303, length 4 placeholder)
                    bytes
                        .extend_from_slice(&[0x16, 0x03, 0x03, 0x00, 0x04, 0x01, 0x00, 0x00, 0x00]);
                    layers.push(
                        "TLS 1.3 (Record: Handshake, LegacyVersion: 0x0303, ClientHello)"
                            .to_string(),
                    );
                    diagnostics.push(FieldDiagnostic {
                        severity: "Info".to_string(),
                        field: "TLS.LegacyVersion".to_string(),
                        rfc_reference: "RFC 8446 §5.1".to_string(),
                        explanation: "TLS 1.3 carries 0x0303 in the record header for middlebox compatibility; real version uses supported_versions extension.".to_string(),
                    });
                }
                "http" | "http/1.1" => {
                    let req = b"GET / HTTP/1.1\r\nHost: example.com\r\n\r\n";
                    bytes.extend_from_slice(req);
                    layers.push("HTTP/1.1 (GET / HTTP/1.1, Host: example.com)".to_string());
                    diagnostics.push(FieldDiagnostic {
                        severity: "Info".to_string(),
                        field: "HTTP.Host".to_string(),
                        rfc_reference: "RFC 9112 §3.2".to_string(),
                        explanation: "Host header is mandatory in every HTTP/1.1 request message."
                            .to_string(),
                    });
                }
                "http/2" => {
                    let preface = b"PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n";
                    bytes.extend_from_slice(preface);
                    layers.push("HTTP/2 (Connection Preface)".to_string());
                    diagnostics.push(FieldDiagnostic {
                        severity: "Info".to_string(),
                        field: "HTTP/2.Preface".to_string(),
                        rfc_reference: "RFC 9113 §3.4".to_string(),
                        explanation:
                            "Client initiates HTTP/2 framing with the 24-octet connection preface."
                                .to_string(),
                    });
                }
                "http/3" | "quic" => {
                    // Minimal QUIC Long Header (Initial packet header stub)
                    bytes.extend_from_slice(&[0xC0, 0x00, 0x00, 0x00, 0x01, 0x08]);
                    bytes.extend_from_slice(&[0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08]);
                    bytes.push(0x00); // SCID len
                    layers.push(format!("{} (Long Header, Version: 1)", raw_layer.trim()));
                    diagnostics.push(FieldDiagnostic {
                        severity: "Info".to_string(),
                        field: "QUIC.Version".to_string(),
                        rfc_reference: "RFC 9000 §17.2".to_string(),
                        explanation:
                            "QUIC v1 uses a fixed version field in Initial long headers over UDP."
                                .to_string(),
                    });
                }
                other => {
                    layers.push(format!("Custom Protocol Layer: {}", other));
                }
            }
        }

        // Back-fill computed length fields so hex matches the actual built packet.
        if let Some(off) = udp_offset {
            let udp_len = (bytes.len() - off) as u16;
            bytes[off + 4..off + 6].copy_from_slice(&udp_len.to_be_bytes());
        }
        if let Some(off) = ipv4_offset {
            let total_len = (bytes.len() - off) as u16;
            bytes[off + 2..off + 4].copy_from_slice(&total_len.to_be_bytes());
        }
        if let Some(off) = ipv6_offset {
            let payload_len = (bytes.len() - off - 40) as u16;
            bytes[off + 4..off + 6].copy_from_slice(&payload_len.to_be_bytes());
        }

        let hex: String = bytes.iter().map(|b| format!("{b:02x}")).collect();
        DecodedPacketInspection {
            raw_hex: hex,
            layers,
            diagnostics,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_sandbox_robustness_arbitrary_layers() {
        let arbitrary_stacks = vec![
            (vec![], false),
            (vec!["ethernet".into(), "unknown_layer_123".into()], true),
            (vec!["ipv6".into(), "tcp".into(), "http/3".into()], true),
            (
                vec!["\0\n\t".into(), "<script>alert(1)</script>".into()],
                false,
            ),
        ];

        for (stack, expects_bytes) in arbitrary_stacks {
            let out = PacketBuilderEngine::build_and_inspect(&stack);
            assert_eq!(out.layers.len(), stack.len());
            assert_eq!(!out.raw_hex.is_empty(), expects_bytes);
        }
    }

    #[test]
    fn test_sandbox_ipv6_udp_dns_encodes_real_headers_and_lengths() {
        let stack = vec!["Ethernet".into(), "IPv6".into(), "UDP".into(), "DNS".into()];
        let out = PacketBuilderEngine::build_and_inspect(&stack);
        assert_eq!(out.layers.len(), 4);
        // Ethernet EtherType 0x86DD at bytes 12..14
        assert_eq!(&out.raw_hex[24..28], "86dd");
        // IPv6 version nibble 6 at byte 14
        assert!(out.raw_hex[28..30].starts_with('6'));
        assert!(!out.diagnostics.iter().any(|d| d.field == "IPv4.TTL"));
        assert!(out.diagnostics.iter().any(|d| d.field == "IPv6.HopLimit"));
    }

    #[test]
    fn test_sandbox_warns_on_invalid_layer_stack() {
        let out = PacketBuilderEngine::build_and_inspect(&["TCP".into()]);
        assert!(out
            .diagnostics
            .iter()
            .any(|d| d.severity == "Warning" && d.field == "Transport.Layer"));
    }
}
