#!/usr/bin/env python3
"""Verify EN/ES i18n key parity across ui/app/src/i18n/locales."""

from __future__ import annotations

import json
import sys
from pathlib import Path


def flatten(obj: object, prefix: str = "") -> set[str]:
    keys: set[str] = set()
    if isinstance(obj, dict):
        for k, v in obj.items():
            full = f"{prefix}.{k}" if prefix else k
            if isinstance(v, dict):
                keys.update(flatten(v, full))
            else:
                keys.add(full)
    return keys


def main() -> int:
    root = Path(__file__).resolve().parent.parent / "ui" / "app" / "src" / "i18n" / "locales"
    en_dir = root / "en"
    es_dir = root / "es"
    if not en_dir.is_dir() or not es_dir.is_dir():
        print(f"[ERROR] Missing locale directories under {root}", file=sys.stderr)
        return 1

    en_files = sorted(p.name for p in en_dir.glob("*.json"))
    es_files = sorted(p.name for p in es_dir.glob("*.json"))

    errors: list[str] = []
    if en_files != es_files:
        only_en = sorted(set(en_files) - set(es_files))
        only_es = sorted(set(es_files) - set(en_files))
        if only_en:
            errors.append(f"Namespaces only in en: {only_en}")
        if only_es:
            errors.append(f"Namespaces only in es: {only_es}")

    for name in sorted(set(en_files) & set(es_files)):
        en_data = json.loads((en_dir / name).read_text(encoding="utf-8"))
        es_data = json.loads((es_dir / name).read_text(encoding="utf-8"))
        en_keys = flatten(en_data)
        es_keys = flatten(es_data)
        missing_in_es = sorted(en_keys - es_keys)
        extra_in_es = sorted(es_keys - en_keys)
        if missing_in_es:
            errors.append(f"{name}: missing in es: {missing_in_es}")
        if extra_in_es:
            errors.append(f"{name}: extra in es: {extra_in_es}")

    if errors:
        print("[FAIL] i18n parity check failed:", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    print(f"[SUCCESS] i18n parity verified across {len(en_files)} namespaces (en <-> es).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
