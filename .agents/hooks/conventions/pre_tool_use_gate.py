#!/usr/bin/env python3
"""Antigravity PreToolUse hook: hard-gate for Plan & Execute NestJS conventions."""

from __future__ import annotations

import importlib.util
import json
import sys
from pathlib import Path
from typing import Any


def _load_checker(workspace_root: Path) -> Any:
    checker_path = workspace_root / 'scripts' / 'check-conventions.py'
    spec = importlib.util.spec_from_file_location('check_conventions', checker_path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f'Unable to load {checker_path}')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _is_walkthrough_filename(filename: str) -> bool:
    name_lower = filename.lower()
    return name_lower == 'walkthrough.md' or name_lower.endswith(
        ('_walkthrough.md', '-walkthrough.md')
    )


def _is_plan_artifact(target_path: Path, artifact_dir: str | None, projected_content: str) -> bool:
    if target_path.suffix.lower() != '.md':
        return False
    if _is_walkthrough_filename(target_path.name):
        return False
    if artifact_dir:
        try:
            rel_art = target_path.resolve().relative_to(Path(artifact_dir).resolve())
            if 'scratch' in rel_art.parts:
                return False
            return (
                'plan' in target_path.name.lower()
                or '## Proposed Changes' in projected_content
                or '## Kế hoạch' in projected_content
            )
        except ValueError:
            return False
    return False


def _compute_projected_content(target_path: Path, args: dict[str, Any]) -> str | None:
    if 'Content' in args and isinstance(args['Content'], str):
        if args.get('Append') and target_path.exists():
            return target_path.read_text(encoding='utf-8') + args['Content']
        return args['Content']

    if 'Target' in args and 'Replacement' in args:
        if not target_path.exists():
            return None
        existing = target_path.read_text(encoding='utf-8')
        target_str = str(args['Target'])
        replacement = str(args['Replacement'])
        if target_str not in existing:
            return None
        return existing.replace(target_str, replacement)

    return None


def _deny(reason: str) -> None:
    print(json.dumps({'decision': 'deny', 'reason': reason}, ensure_ascii=False))


def _allow() -> None:
    print(json.dumps({'decision': 'allow'}))


def main() -> int:
    try:
        raw = sys.stdin.read()
        payload = json.loads(raw) if raw.strip() else {}
    except Exception:
        _allow()
        return 0

    workspace_paths = payload.get('workspacePaths') or []
    workspace_root = (
        Path(workspace_paths[0]).resolve()
        if workspace_paths
        else Path(__file__).resolve().parents[3]
    )

    checker_file = workspace_root / 'scripts' / 'check-conventions.py'
    if not checker_file.exists():
        _allow()
        return 0

    tool_call = payload.get('toolCall') or {}
    tool_name = str(tool_call.get('name') or '').lower()
    args = tool_call.get('args') or {}
    if not isinstance(args, dict):
        _allow()
        return 0

    try:
        checker = _load_checker(workspace_root)
    except Exception:
        _allow()
        return 0

    # Gate 1: exit_plan_mode(plan=...)
    if tool_name == 'exit_plan_mode' or (isinstance(args.get('plan'), str) and 'Path' not in args):
        plan_text = str(args.get('plan') or '')
        errors = checker.validate_plan_text(plan_text, workspace_root)
        if errors:
            detail = '\n'.join(f'- {e}' for e in errors[:20])
            _deny(
                'Plan bị chặn bởi NestJS Convention Gate (PreToolUse). Vui lòng sửa các vi phạm sau trước khi gọi exit_plan_mode:\n'
                + detail
            )
            return 0
        _allow()
        return 0

    # Gate 2 & 3: write_file / edit_file
    raw_path = args.get('Path')
    if not isinstance(raw_path, str) or not raw_path:
        _allow()
        return 0

    target_path = Path(raw_path)
    if not target_path.is_absolute():
        target_path = workspace_root / target_path
    target_path = target_path.resolve()

    projected = _compute_projected_content(target_path, args)
    if projected is None:
        _allow()
        return 0

    # Subcase 2A: Plan Artifact (.md) inside artifactDirectoryPath
    artifact_dir = payload.get('artifactDirectoryPath')
    if _is_plan_artifact(target_path, artifact_dir, projected):
        errors = checker.validate_plan_text(projected, workspace_root)
        if errors:
            detail = '\n'.join(f'- {e}' for e in errors[:20])
            _deny(
                'Plan Artifact bị chặn bởi NestJS Convention Gate (PreToolUse). Vui lòng sửa các vi phạm sau trong bản kế hoạch:\n'
                + detail
            )
            return 0
        _allow()
        return 0

    # Subcase 2B: Workspace src/ or test/ files
    try:
        rel_path = target_path.relative_to(workspace_root).as_posix()
    except ValueError:
        _allow()
        return 0

    if rel_path.startswith('src/') or rel_path.startswith('test/'):
        errors = checker.validate_single_file(rel_path, projected, workspace_root)
        if errors:
            detail = '\n'.join(f'- {e}' for e in errors[:20])
            _deny(
                f'Ghi file "{rel_path}" bị chặn bởi NestJS Convention Gate (PreToolUse). Vui lòng sửa các lỗi sau:\n'
                + detail
            )
            return 0

    _allow()
    return 0


if __name__ == '__main__':
    sys.exit(main())
