#!/usr/bin/env python3
"""Antigravity Stop hook: final quality & convention gate for Plan and Execute."""

from __future__ import annotations

import glob
import importlib.util
import json
import os
import subprocess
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


def _build_env() -> dict[str, str]:
    env = os.environ.copy()
    home = str(Path.home())
    extra_bins = [
        f'{home}/.local/share/mise/shims',
        f'{home}/.local/share/mise/installs/node/lts/bin',
        f'{home}/Library/pnpm/bin',
        f'{home}/Library/pnpm',
        '/opt/homebrew/bin',
        '/usr/local/bin',
    ]
    extra_bins.extend(glob.glob(f'{home}/.local/share/mise/installs/node/*/bin'))
    extra_bins.extend(glob.glob(f'{home}/.nvm/versions/node/*/bin'))
    existing = env.get('PATH', '')
    env['PATH'] = ':'.join(p for p in extra_bins if p) + (f':{existing}' if existing else '')
    return env


def _run_cmd(cmd: list[str], cwd: Path, env: dict[str, str]) -> tuple[int, str]:
    proc = subprocess.run(
        cmd,
        cwd=str(cwd),
        env=env,
        capture_output=True,
        text=True,
        timeout=90,
    )
    output = (proc.stdout or '') + ('\n' + proc.stderr if proc.stderr else '')
    return proc.returncode, output.strip()


def _allow() -> None:
    print(json.dumps({'decision': 'allow'}))


def _continue(reason: str) -> None:
    print(json.dumps({'decision': 'continue', 'reason': reason}, ensure_ascii=False))


def main() -> int:
    try:
        raw = sys.stdin.read()
        payload = json.loads(raw) if raw.strip() else {}
    except Exception:
        _allow()
        return 0

    termination_reason = str(payload.get('terminationReason') or '')
    execution_num = int(payload.get('executionNum') or 0)
    if termination_reason != 'NO_TOOL_CALL' or execution_num >= 3:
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

    try:
        checker = _load_checker(workspace_root)
    except Exception:
        _allow()
        return 0

    failures: list[str] = []

    # Check 1: Plan artifacts in artifactDirectoryPath (if any)
    artifact_dir = payload.get('artifactDirectoryPath')
    if isinstance(artifact_dir, str) and artifact_dir:
        art_path = Path(artifact_dir)
        if art_path.is_dir():
            for md_file in sorted(art_path.glob('*.md')):
                name_lower = md_file.name.lower()
                if name_lower == 'walkthrough.md' or name_lower.endswith(
                    ('_walkthrough.md', '-walkthrough.md')
                ):
                    continue
                content = md_file.read_text(encoding='utf-8', errors='replace')
                if (
                    'plan' in md_file.name.lower()
                    or '## Proposed Changes' in content
                    or '## Kế hoạch' in content
                ):
                    plan_errors = checker.validate_plan_text(content, workspace_root)
                    if plan_errors:
                        failures.append(
                            f'Plan artifact "{md_file.name}" vi phạm conventions:\n'
                            + '\n'.join(f'- {e}' for e in plan_errors[:10])
                        )

    # Check 2: Workspace code quality gate when code/config changed
    env = _build_env()
    git_rc, git_out = _run_cmd(['git', 'status', '--porcelain'], workspace_root, env)
    changed_paths: list[str] = []
    if git_rc == 0 and git_out:
        for line in git_out.splitlines():
            if len(line) >= 4:
                changed_paths.append(line[3:].strip().strip('"'))

    code_prefixes = (
        'src/',
        'test/',
        'scripts/',
        'package.json',
        'tsconfig.json',
        'tsconfig.build.json',
        '.oxlintrc.json',
        '.prettierrc',
    )
    has_code_changes = any(
        p.startswith(code_prefixes) or p in code_prefixes for p in changed_paths
    )

    if has_code_changes:
        ws_errors = checker.validate_workspace(workspace_root)
        if ws_errors:
            failures.append(
                'check:conventions thất bại:\n' + '\n'.join(f'- {e}' for e in ws_errors[:15])
            )
        else:
            for label, cmd in (
                ('format:check', ['pnpm', 'run', 'format:check']),
                ('lint', ['pnpm', 'run', 'lint']),
                ('test', ['pnpm', 'run', 'test']),
                ('build', ['pnpm', 'run', 'build']),
            ):
                rc, out = _run_cmd(cmd, workspace_root, env)
                if rc != 0:
                    snippet = out[-2000:] if len(out) > 2000 else out
                    failures.append(f'pnpm run {label} thất bại (exit {rc}):\n{snippet}')
                    break

    if failures:
        summary = '\n\n'.join(failures)
        _continue(
            '[Stop Convention & Quality Gate] Không thể kết thúc lượt vì còn lỗi chưa pass:\n\n'
            + summary
            + '\n\nVui lòng sửa dứt điểm các lỗi trên và chạy lại kiểm chứng trước khi trả lời.'
        )
        return 0

    _allow()
    return 0


if __name__ == '__main__':
    sys.exit(main())
