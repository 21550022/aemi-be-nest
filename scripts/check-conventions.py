#!/usr/bin/env python3
"""Deterministic NestJS convention checker for Plan and Execute phases."""

from __future__ import annotations

import argparse
import os
import re
import sys
from pathlib import Path

KEBAB_RE = re.compile(r'^[a-z0-9]+(-[a-z0-9]+)*$')
PASCAL_RE = re.compile(r'^[A-Z][a-zA-Z0-9]*$')
UPPER_SNAKE_RE = re.compile(r'^[A-Z][A-Z0-9_]*$')

ALLOWED_SRC_ROOT_FILES = {
    'main.ts',
    'app.module.ts',
    'app.controller.ts',
    'app.controller.spec.ts',
    'app.service.ts',
    'app.service.spec.ts',
}

ALLOWED_SRC_TOP_DIRS = {'config', 'core', 'common', 'database', 'modules'}

FORBIDDEN_TECH_LAYER_DIRS = {
    'controllers',
    'services',
    'repositories',
    'dto',
    'dtos',
    'entities',
    'models',
    'schemas',
    'interfaces',
    'guards',
    'pipes',
    'filters',
    'interceptors',
    'middleware',
    'middlewares',
    'decorators',
}

ALLOWED_COMMON_SUBDIRS = {
    'constants',
    'decorators',
    'dto',
    'enums',
    'exceptions',
    'filters',
    'guards',
    'interceptors',
    'interfaces',
    'middleware',
    'pipes',
    'utils',
}

ALLOWED_CORE_SUBDIRS = {
    'adapters',
    'database',
    'exceptions',
    'filters',
    'guards',
    'interceptors',
    'logger',
    'middleware',
    'pipes',
}

ALLOWED_DATABASE_SUBDIRS = {'migrations', 'seeds', 'factories'}

ALLOWED_MODULE_SUBDIRS = {
    'adapters',
    'builders',
    'constants',
    'controllers',
    'decorators',
    'dto',
    'entities',
    'enums',
    'exceptions',
    'factories',
    'filters',
    'guards',
    'handlers',
    'interceptors',
    'interfaces',
    'pipes',
    'services',
    'strategies',
}

FEATURE_ROOT_ALLOWED_ROLES = {
    'module',
    'controller',
    'service',
    'repository',
    'resolver',
    'gateway',
}

ROLE_TO_CLASS_SUFFIX = {
    'module': 'Module',
    'controller': 'Controller',
    'service': 'Service',
    'repository': 'Repository',
    'dto': 'Dto',
    'guard': 'Guard',
    'pipe': 'Pipe',
    'filter': 'Filter',
    'interceptor': 'Interceptor',
    'middleware': 'Middleware',
    'strategy': 'Strategy',
    'adapter': 'Adapter',
    'factory': 'Factory',
    'builder': 'Builder',
    'scanner': 'Scanner',
    'explorer': 'Explorer',
    'resolver': 'Resolver',
    'loader': 'Loader',
    'handler': 'Handler',
    'context': 'Context',
    'host': 'Host',
    'wrapper': 'Wrapper',
    'registry': 'Registry',
    'proxy': 'Proxy',
    'gateway': 'Gateway',
    'exception': 'Exception',
}

VALID_TS_ROLES = set(ROLE_TO_CLASS_SUFFIX.keys()) | {
    'entity',
    'interface',
    'enum',
    'decorator',
    'constant',
    'config',
    'util',
    'helper',
    'provider',
    'type',
}

EXEMPT_TS_FILENAMES = {
    'main.ts',
    'index.ts',
    'constants.ts',
    'configuration.ts',
    'env.validation.ts',
    'setup.ts',
}

NEGATIVE_LINE_RE = re.compile(
    r'(?i)\b(không|cấm|tránh|sai|ví dụ sai|anti-pattern|forbid|forbidden|never|do not|don\'t|avoid|invalid|deny)\b|❌'
)

PLAN_PATH_RE = re.compile(r'(?<![A-Za-z0-9_./-])((?:src|test)/[A-Za-z0-9_./-]+\.ts)\b')
FENCED_TS_BLOCK_RE = re.compile(r'```(?:ts|typescript)\s*\n(.*?)```', re.DOTALL | re.IGNORECASE)


def strip_ts_comments(source: str) -> str:
    """Strip // and /* */ comments while preserving string literals and line numbers."""
    out: list[str] = []
    i = 0
    n = len(source)
    state = 'normal'  # normal, sq, dq, bt, line_comment, block_comment

    while i < n:
        ch = source[i]
        nxt = source[i + 1] if i + 1 < n else ''

        if state == 'normal':
            if ch == '/' and nxt == '/':
                state = 'line_comment'
                i += 2
                continue
            if ch == '/' and nxt == '*':
                state = 'block_comment'
                i += 2
                continue
            if ch == "'":
                state = 'sq'
            elif ch == '"':
                state = 'dq'
            elif ch == '`':
                state = 'bt'
            out.append(ch)
            i += 1
        elif state in ('sq', 'dq', 'bt'):
            out.append(ch)
            if ch == '\\' and i + 1 < n:
                out.append(nxt)
                i += 2
                continue
            if (state == 'sq' and ch == "'") or (state == 'dq' and ch == '"') or (state == 'bt' and ch == '`'):
                state = 'normal'
            i += 1
        elif state == 'line_comment':
            if ch == '\n':
                out.append('\n')
                state = 'normal'
            i += 1
        elif state == 'block_comment':
            if ch == '*' and nxt == '/':
                state = 'normal'
                i += 2
                continue
            if ch == '\n':
                out.append('\n')
            i += 1

    return ''.join(out)


def _strip_spec_suffix(filename: str) -> tuple[str, bool, bool]:
    """Return (base_ts_filename, is_unit_spec, is_e2e_spec)."""
    if filename.endswith('.e2e-spec.ts'):
        return filename[: -len('.e2e-spec.ts')] + '.ts', False, True
    if filename.endswith('.spec.ts'):
        return filename[: -len('.spec.ts')] + '.ts', True, False
    return filename, False, False


def _validate_kebab_segments(rel_path: str, parts: list[str], errors: list[str]) -> None:
    for seg in parts[:-1]:
        if not KEBAB_RE.match(seg):
            errors.append(
                f'{rel_path}: Folder "{seg}" must be kebab-case (lowercase letters, digits, hyphens).'
            )
    filename = parts[-1]
    stem = filename[:-3] if filename.endswith('.ts') else Path(filename).stem
    for dot_part in stem.split('.'):
        if not KEBAB_RE.match(dot_part):
            errors.append(
                f'{rel_path}: Filename segment "{dot_part}" in "{filename}" must be kebab-case.'
            )


def _validate_role_suffix(rel_path: str, base_filename: str, allow_raw: bool, errors: list[str]) -> None:
    if allow_raw or base_filename in EXEMPT_TS_FILENAMES:
        return
    stem = base_filename[:-3]
    if '.' not in stem:
        errors.append(
            f'{rel_path}: Missing NestJS role suffix (expected "<name>.<role>.ts", e.g. ".service.ts", ".dto.ts").'
        )
        return
    role = stem.rsplit('.', 1)[1]
    if role not in VALID_TS_ROLES:
        errors.append(
            f'{rel_path}: Unknown file role suffix ".{role}.ts". Use a standard NestJS role suffix.'
        )


def validate_repo_path(rel_path: str) -> list[str]:
    """Validate path structure and filename conventions for src/ and test/ files."""
    norm = rel_path.replace('\\', '/').lstrip('./')
    parts = [p for p in norm.split('/') if p]
    errors: list[str] = []

    if len(parts) < 2 or parts[0] not in ('src', 'test'):
        return errors

    filename = parts[-1]
    if not filename.endswith('.ts'):
        if parts[0] == 'test' and filename.endswith('.json'):
            return errors
        errors.append(f'{norm}: Only TypeScript (.ts) files are allowed inside {parts[0]}/.')
        return errors

    _validate_kebab_segments(norm, parts, errors)
    base_filename, is_unit_spec, is_e2e_spec = _strip_spec_suffix(filename)

    if parts[0] == 'test':
        if is_unit_spec:
            errors.append(
                f'{norm}: Unit test (*.spec.ts) must be colocated in src/, not placed in test/. Use *.e2e-spec.ts in test/.'
            )
            return errors
        if not is_e2e_spec:
            if len(parts) == 2 and filename == 'setup.ts':
                return errors
            if len(parts) >= 3 and parts[1] in ('helpers', 'utils', 'fixtures'):
                return errors
            errors.append(
                f'{norm}: Files in test/ must end with .e2e-spec.ts (or live in test/helpers/, test/utils/).'
            )
        return errors

    # parts[0] == 'src'
    if is_e2e_spec:
        errors.append(f'{norm}: E2E tests (*.e2e-spec.ts) must be placed in test/, not src/.')
        return errors

    if len(parts) == 2:
        if filename not in ALLOWED_SRC_ROOT_FILES:
            errors.append(
                f'{norm}: Root src/ only allows {sorted(ALLOWED_SRC_ROOT_FILES)}. Move feature/shared code into src/modules/ or src/common/.'
            )
        return errors

    top_dir = parts[1]
    if top_dir == 'shared':
        errors.append(f'{norm}: Use "src/common/" instead of "src/shared/".')
        return errors
    if top_dir in FORBIDDEN_TECH_LAYER_DIRS:
        errors.append(
            f'{norm}: Forbidden technical-layer root folder "src/{top_dir}/". Organize features under "src/modules/<feature>/".'
        )
        return errors
    if top_dir not in ALLOWED_SRC_TOP_DIRS:
        errors.append(
            f'{norm}: Top-level directory "src/{top_dir}/" is not allowed. Allowed: {sorted(ALLOWED_SRC_TOP_DIRS)}.'
        )
        return errors

    if top_dir == 'config':
        if len(parts) > 3:
            errors.append(f'{norm}: Keep src/config/ flat.')
        if not (base_filename in ('configuration.ts', 'env.validation.ts', 'index.ts') or base_filename.endswith('.config.ts')):
            errors.append(
                f'{norm}: Files in src/config/ must be configuration.ts, env.validation.ts, or *.config.ts.'
            )
        return errors

    if top_dir == 'common':
        if len(parts) == 3:
            if filename not in ('common.module.ts', 'index.ts'):
                errors.append(
                    f'{norm}: Place shared files in a categorized subfolder under src/common/ (e.g. decorators/, dto/, guards/, pipes/).'
                )
            return errors
        sub = parts[2]
        if sub == 'middlewares':
            errors.append(f'{norm}: Use singular "src/common/middleware/" instead of "middlewares/".')
        elif sub not in ALLOWED_COMMON_SUBDIRS:
            errors.append(
                f'{norm}: Subfolder "src/common/{sub}/" is not standard. Allowed: {sorted(ALLOWED_COMMON_SUBDIRS)}.'
            )
        _validate_role_suffix(norm, base_filename, allow_raw=False, errors=errors)
        return errors

    if top_dir == 'core':
        if len(parts) == 3:
            if filename not in ('core.module.ts', 'index.ts'):
                errors.append(
                    f'{norm}: Place core infrastructure in a subfolder under src/core/ (e.g. database/, filters/, guards/, interceptors/).'
                )
            return errors
        sub = parts[2]
        if sub == 'middlewares':
            errors.append(f'{norm}: Use singular "src/core/middleware/" instead of "middlewares/".')
        elif sub not in ALLOWED_CORE_SUBDIRS:
            errors.append(
                f'{norm}: Subfolder "src/core/{sub}/" is not standard. Allowed: {sorted(ALLOWED_CORE_SUBDIRS)}.'
            )
        _validate_role_suffix(norm, base_filename, allow_raw=False, errors=errors)
        return errors

    if top_dir == 'database':
        if len(parts) == 3:
            errors.append(f'{norm}: Place database files under src/database/migrations/ or src/database/seeds/.')
            return errors
        sub = parts[2]
        if sub not in ALLOWED_DATABASE_SUBDIRS:
            errors.append(
                f'{norm}: Subfolder "src/database/{sub}/" is not standard. Allowed: {sorted(ALLOWED_DATABASE_SUBDIRS)}.'
            )
        return errors

    # top_dir == 'modules'
    if len(parts) == 3:
        errors.append(
            f'{norm}: Do not place loose files directly in src/modules/. Create a feature folder "src/modules/<feature>/".'
        )
        return errors

    if len(parts) == 4:
        # Direct child of src/modules/<feature>/
        if base_filename in ('index.ts', 'constants.ts'):
            return errors
        _validate_role_suffix(norm, base_filename, allow_raw=False, errors=errors)
        stem = base_filename[:-3]
        if '.' in stem:
            role = stem.rsplit('.', 1)[1]
            if role not in FEATURE_ROOT_ALLOWED_ROLES:
                errors.append(
                    f'{norm}: Role ".{role}.ts" must be placed in its subfolder (e.g. dto/, entities/, interfaces/, enums/, guards/, adapters/) rather than feature root.'
                )
        return errors

    # Subfolder inside src/modules/<feature>/<sub>/...
    sub = parts[3]
    if sub == 'dtos':
        errors.append(f'{norm}: Use "dto/" instead of "dtos/".')
    elif sub == 'middlewares':
        errors.append(f'{norm}: Use singular "middleware/" instead of "middlewares/".')
    elif sub not in ALLOWED_MODULE_SUBDIRS:
        errors.append(
            f'{norm}: Subfolder "{sub}/" inside feature module is not standard. Allowed: {sorted(ALLOWED_MODULE_SUBDIRS)}.'
        )
    _validate_role_suffix(norm, base_filename, allow_raw=False, errors=errors)
    return errors


def _extract_constructor_params(cleaned_code: str) -> list[str]:
    """Return parameter block strings for every constructor(...) in the file."""
    blocks: list[str] = []
    for match in re.finditer(r'\bconstructor\s*\(', cleaned_code):
        start = match.end()
        depth = 1
        i = start
        while i < len(cleaned_code) and depth > 0:
            ch = cleaned_code[i]
            if ch == '(':
                depth += 1
            elif ch == ')':
                depth -= 1
            i += 1
        if depth == 0:
            blocks.append(cleaned_code[start : i - 1])
    return blocks


def _split_top_level_commas(text: str) -> list[str]:
    items: list[str] = []
    cur: list[str] = []
    angle = paren = brace = bracket = 0
    for ch in text:
        if ch == '<':
            angle += 1
        elif ch == '>' and angle > 0:
            angle -= 1
        elif ch == '(':
            paren += 1
        elif ch == ')' and paren > 0:
            paren -= 1
        elif ch == '{':
            brace += 1
        elif ch == '}' and brace > 0:
            brace -= 1
        elif ch == '[':
            bracket += 1
        elif ch == ']' and bracket > 0:
            bracket -= 1
        elif ch == ',' and angle == 0 and paren == 0 and brace == 0 and bracket == 0:
            items.append(''.join(cur).strip())
            cur = []
            continue
        cur.append(ch)
    tail = ''.join(cur).strip()
    if tail:
        items.append(tail)
    return items


def validate_ts_content(rel_path: str, content: str) -> list[str]:
    """Validate NestJS TypeScript symbol, import, DI, and architecture rules."""
    norm = rel_path.replace('\\', '/').lstrip('./')
    errors: list[str] = []
    cleaned = strip_ts_comments(content)
    lines = cleaned.splitlines()

    filename = norm.rsplit('/', 1)[-1]
    is_spec = filename.endswith('.spec.ts') or filename.endswith('.e2e-spec.ts')
    is_migration = norm.startswith('src/database/migrations/')

    # C1: Relative imports must end with .js (ESM NodeNext)
    for idx, line in enumerate(lines, start=1):
        for m in re.finditer(r'''(?:from\s+|import\s*\(\s*)(['"])(\.\.?/[^'"]+)\1''', line):
            spec = m.group(2)
            if not (spec.endswith('.js') or spec.endswith('.json')):
                errors.append(
                    f'{norm}:{idx}: Relative import "{spec}" must end with ".js" (tsconfig moduleResolution: nodenext).'
                )

    # C8: No forwardRef()
    if norm.startswith('src/') and not is_spec:
        for idx, line in enumerate(lines, start=1):
            if re.search(r'\bforwardRef\s*\(', line):
                errors.append(
                    f'{norm}:{idx}: Avoid forwardRef(). Extract shared logic into a third module or use EventEmitter.'
                )

    # C9: No direct process.env outside src/main.ts and src/config/**
    if (
        norm.startswith('src/')
        and not is_spec
        and norm != 'src/main.ts'
        and not norm.startswith('src/config/')
    ):
        for idx, line in enumerate(lines, start=1):
            if re.search(r'\bprocess\.env\b', line):
                errors.append(
                    f'{norm}:{idx}: Do not access process.env directly outside src/main.ts and src/config/. Use @nestjs/config.'
                )

    if is_spec or is_migration:
        return errors

    # C2: Role suffix <-> Exported class matching
    stem = filename[:-3] if filename.endswith('.ts') else filename
    role = stem.rsplit('.', 1)[1] if '.' in stem else ''
    expected_suffix = ROLE_TO_CLASS_SUFFIX.get(role)

    exported_classes = list(
        re.finditer(r'export\s+(abstract\s+)?class\s+([A-Za-z0-9_]+)\b', cleaned)
    )
    if expected_suffix:
        if not exported_classes:
            errors.append(
                f'{norm}: Expected at least one exported class ending with "{expected_suffix}" in *.{role}.ts.'
            )
        for m in exported_classes:
            cls_name = m.group(2)
            if not PASCAL_RE.match(cls_name) or not cls_name.endswith(expected_suffix):
                errors.append(
                    f'{norm}: Exported class "{cls_name}" in *.{role}.ts must be PascalCase and end with "{expected_suffix}".'
                )

    # C3: Abstract class prefix Abstract* or Base*
    for m in re.finditer(r'\babstract\s+class\s+([A-Za-z0-9_]+)\b', cleaned):
        cls_name = m.group(1)
        if not (cls_name.startswith('Abstract') or cls_name.startswith('Base')):
            errors.append(
                f'{norm}: Abstract class "{cls_name}" must start with "Abstract" or "Base" (e.g. AbstractHttpAdapter).'
            )

    # C4: Interface naming (PascalCase, no I-prefix)
    for m in re.finditer(r'\binterface\s+([A-Za-z0-9_]+)\b', cleaned):
        iface_name = m.group(1)
        if not PASCAL_RE.match(iface_name):
            errors.append(f'{norm}: Interface "{iface_name}" must be PascalCase.')
        elif re.match(r'^I[A-Z]', iface_name):
            errors.append(
                f'{norm}: Interface "{iface_name}" must NOT use an "I" prefix (use "{iface_name[1:]}").'
            )

    # C5: Enum naming (PascalCase, no Enum suffix, UPPER_SNAKE_CASE members)
    for m in re.finditer(r'\benum\s+([A-Za-z0-9_]+)\s*\{([^}]*)\}', cleaned, re.DOTALL):
        enum_name = m.group(1)
        enum_body = m.group(2)
        if not PASCAL_RE.match(enum_name):
            errors.append(f'{norm}: Enum "{enum_name}" must be PascalCase.')
        elif enum_name.endswith('Enum'):
            errors.append(
                f'{norm}: Enum "{enum_name}" must NOT end with "Enum" (use "{enum_name[:-4]}").'
            )
        for raw_member in enum_body.split(','):
            member = raw_member.strip()
            if not member:
                continue
            member_id = member.split('=', 1)[0].strip()
            if member_id and not UPPER_SNAKE_RE.match(member_id):
                errors.append(
                    f'{norm}: Enum member "{member_id}" in "{enum_name}" must be UPPER_SNAKE_CASE.'
                )

    # C6: Exceptions must end with *Exception, not *Error
    for m in re.finditer(
        r'\bclass\s+([A-Za-z0-9_]+Error)\s+extends\s+[A-Za-z0-9_]*(?:Exception|Error)\b',
        cleaned,
    ):
        errors.append(
            f'{norm}: Exception class "{m.group(1)}" must end with "Exception", not "Error".'
        )

    # C7: Constants files use UPPER_SNAKE_CASE
    if filename == 'constants.ts' or filename.endswith('.constant.ts'):
        for m in re.finditer(r'\bexport\s+const\s+([A-Za-z0-9_]+)\b', cleaned):
            const_name = m.group(1)
            if not UPPER_SNAKE_RE.match(const_name):
                errors.append(
                    f'{norm}: Exported constant "{const_name}" in constants file must be UPPER_SNAKE_CASE.'
                )

    # C10: Constructor DI must use private readonly or protected readonly
    if re.search(r'@(?:Controller|Injectable)\s*\(', cleaned):
        for params_block in _extract_constructor_params(cleaned):
            for param in _split_top_level_commas(params_block):
                if ':' not in param:
                    continue
                if not re.search(r'\b(?:private|protected)\s+readonly\b', param):
                    errors.append(
                        f'{norm}: Constructor DI parameter "{param.splitlines()[0].strip()}" must use "private readonly" (or "protected readonly").'
                    )

    # C11: Thin Controller & Proper Exceptions
    if role == 'controller':
        if re.search(r'\.repository\.js\b', cleaned) or re.search(
            r'\b(?:Repository|DataSource|EntityManager|InjectRepository)\b', cleaned
        ):
            errors.append(
                f'{norm}: Thin Controller rule — controllers must not import repositories or TypeORM DataSource/EntityManager.'
            )

    if role in ('controller', 'service'):
        for idx, line in enumerate(lines, start=1):
            if re.search(r'\bthrow\s+new\s+Error\s*\(', line):
                errors.append(
                    f'{norm}:{idx}: Do not throw raw Error(). Throw a NestJS HttpException subclass or domain *Exception.'
                )

    return errors


def validate_single_file(rel_path: str, content: str, workspace_root: Path) -> list[str]:
    """Validate path, content, and disk-relative layout rules for a single file."""
    errors = validate_repo_path(rel_path)
    norm = rel_path.replace('\\', '/').lstrip('./')
    if norm.endswith('.ts'):
        errors.extend(validate_ts_content(norm, content))

    # Multi-controller / multi-service subfolder check on single file creation
    parts = [p for p in norm.split('/') if p]
    if len(parts) >= 5 and parts[0] == 'src' and parts[1] == 'modules' and parts[3] in ('controllers', 'services'):
        role_singular = 'controller' if parts[3] == 'controllers' else 'service'
        if not parts[-1].endswith('.spec.ts'):
            folder = workspace_root / 'src' / 'modules' / parts[2] / parts[3]
            existing = set()
            if folder.is_dir():
                existing = {
                    p.name
                    for p in folder.iterdir()
                    if p.is_file() and p.name.endswith(f'.{role_singular}.ts')
                }
            existing.add(parts[-1])
            if len(existing) < 2:
                errors.append(
                    f'{norm}: Only use "{parts[3]}/" subfolder inside a feature module when there are >= 2 {role_singular}s. Place a single {role_singular} at "src/modules/{parts[2]}/".'
                )
    return errors


def validate_workspace(workspace_root: Path) -> list[str]:
    """Audit all files in src/ and test/ on disk plus cross-file rules."""
    errors: list[str] = []
    service_files: list[Path] = []

    for base_name in ('src', 'test'):
        base_dir = workspace_root / base_name
        if not base_dir.exists():
            continue
        for path in sorted(base_dir.rglob('*')):
            if not path.is_file() or path.name == '.DS_Store':
                continue
            rel_path = path.relative_to(workspace_root).as_posix()
            errors.extend(validate_repo_path(rel_path))
            if path.suffix == '.ts':
                try:
                    content = path.read_text(encoding='utf-8')
                except UnicodeDecodeError as exc:
                    errors.append(f'{rel_path}: Unable to decode UTF-8 ({exc}).')
                    continue
                errors.extend(validate_ts_content(rel_path, content))
                if rel_path.startswith('src/modules/') and rel_path.endswith('.service.ts'):
                    service_files.append(path)

    # Mandatory .service.spec.ts next to every *.service.ts in src/modules/**
    for svc in service_files:
        expected_spec = svc.with_name(svc.name[: -len('.ts')] + '.spec.ts')
        if not expected_spec.exists():
            rel_svc = svc.relative_to(workspace_root).as_posix()
            rel_spec = expected_spec.relative_to(workspace_root).as_posix()
            errors.append(
                f'{rel_svc}: Missing mandatory unit test "{rel_spec}" beside feature service.'
            )

    # Multi-controller / multi-service subfolder check (>= 2 files)
    modules_dir = workspace_root / 'src' / 'modules'
    if modules_dir.is_dir():
        for feature_dir in sorted(p for p in modules_dir.iterdir() if p.is_dir()):
            for sub_name, suffix in (('controllers', '.controller.ts'), ('services', '.service.ts')):
                sub_dir = feature_dir / sub_name
                if sub_dir.is_dir():
                    files = [p for p in sub_dir.iterdir() if p.is_file() and p.name.endswith(suffix)]
                    if len(files) < 2:
                        rel_sub = sub_dir.relative_to(workspace_root).as_posix()
                        errors.append(
                            f'{rel_sub}: Subfolder "{sub_name}/" has {len(files)} file(s). Flatten to "{feature_dir.relative_to(workspace_root).as_posix()}/" unless >= 2 files exist.'
                        )

    return errors


def _extract_plan_paths(plan_text: str) -> list[str]:
    """Extract concrete src/... and test/... file paths from a Markdown plan."""
    paths: list[str] = []
    seen: set[str] = set()
    in_code_block = False

    for line in plan_text.splitlines():
        stripped = line.strip()
        if stripped.startswith('```'):
            in_code_block = not in_code_block
            continue
        if in_code_block:
            continue
        if NEGATIVE_LINE_RE.search(line):
            continue
        for match in PLAN_PATH_RE.finditer(line):
            candidate = match.group(1).rstrip('.,:;`')
            if any(ch in candidate for ch in ('<', '>', '*', '{', '}', '(', ')')):
                continue
            if candidate not in seen:
                seen.add(candidate)
                paths.append(candidate)
    return paths


def validate_plan_text(plan_text: str, workspace_root: Path) -> list[str]:
    """Validate a Markdown implementation plan against NestJS conventions."""
    errors: list[str] = []
    paths = _extract_plan_paths(plan_text)
    path_set = set(paths)

    for rel_path in paths:
        errors.extend(validate_repo_path(rel_path))

    # Every new/modified *.service.ts in src/modules/** must have *.service.spec.ts in plan or on disk
    for rel_path in paths:
        if rel_path.startswith('src/modules/') and rel_path.endswith('.service.ts'):
            expected_spec = rel_path[: -len('.ts')] + '.spec.ts'
            if expected_spec not in path_set and not (workspace_root / expected_spec).exists():
                errors.append(
                    f'Plan proposes "{rel_path}" without paired unit test "{expected_spec}".'
                )

    # Multi-controller / multi-service subfolder check in plan + disk
    grouped: dict[tuple[str, str], set[str]] = {}
    for rel_path in paths:
        parts = rel_path.split('/')
        if len(parts) >= 5 and parts[0] == 'src' and parts[1] == 'modules' and parts[3] in ('controllers', 'services'):
            role_suffix = '.controller.ts' if parts[3] == 'controllers' else '.service.ts'
            if rel_path.endswith(role_suffix):
                grouped.setdefault((parts[2], parts[3]), set()).add(parts[-1])

    for (feature, sub_name), planned_files in grouped.items():
        role_suffix = '.controller.ts' if sub_name == 'controllers' else '.service.ts'
        disk_dir = workspace_root / 'src' / 'modules' / feature / sub_name
        combined = set(planned_files)
        if disk_dir.is_dir():
            combined.update(
                p.name for p in disk_dir.iterdir() if p.is_file() and p.name.endswith(role_suffix)
            )
        if len(combined) < 2:
            errors.append(
                f'Plan uses "src/modules/{feature}/{sub_name}/" with only {len(combined)} file(s). Flatten to "src/modules/{feature}/" unless >= 2 files.'
            )

    # Scan fenced TypeScript code blocks inside plan for obvious symbol/import violations
    for idx, block_match in enumerate(FENCED_TS_BLOCK_RE.finditer(plan_text), start=1):
        block = block_match.group(1)
        if '❌' in block or 'anti-pattern' in block.lower():
            continue
        cleaned = strip_ts_comments(block)
        for m in re.finditer(r'\binterface\s+(I[A-Z][A-Za-z0-9_]*)\b', cleaned):
            errors.append(
                f'Plan TS snippet #{idx}: Interface "{m.group(1)}" must not use an "I" prefix.'
            )
        for m in re.finditer(r'\benum\s+([A-Za-z0-9_]+Enum)\b', cleaned):
            errors.append(
                f'Plan TS snippet #{idx}: Enum "{m.group(1)}" must not end with "Enum".'
            )
        for m in re.finditer(
            r'\bclass\s+([A-Za-z0-9_]+Error)\s+extends\s+[A-Za-z0-9_]*(?:Exception|Error)\b',
            cleaned,
        ):
            errors.append(
                f'Plan TS snippet #{idx}: Exception class "{m.group(1)}" must end with "Exception".'
            )
        if re.search(r'\bforwardRef\s*\(', cleaned):
            errors.append(f'Plan TS snippet #{idx}: Avoid forwardRef().')
        for m in re.finditer(r'''(?:from\s+|import\s*\(\s*)(['"])(\.\.?/[^'"]+)\1''', cleaned):
            spec = m.group(2)
            if not (spec.endswith('.js') or spec.endswith('.json')):
                errors.append(
                    f'Plan TS snippet #{idx}: Relative import "{spec}" must end with ".js".'
                )

    # Require verification commands if plan proposes src/ or test/ TypeScript files
    if paths:
        has_verify = bool(
            re.search(
                r'(?i)(pnpm\s+run\s+(verify|test|build|lint|check:conventions)|vitest|nest\s+build)',
                plan_text,
            )
        )
        if not has_verify:
            errors.append(
                'Plan proposes code changes in src/ or test/ but omits verification commands (e.g. "pnpm run verify").'
            )

    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description='Check NestJS project conventions.')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--workspace', action='store_true', help='Audit all files in src/ and test/.')
    mode.add_argument('--check-file-stdin', metavar='PATH', help='Validate file content from stdin.')
    mode.add_argument('--plan', metavar='PLAN_FILE', help='Validate a Markdown plan file.')
    mode.add_argument('--plan-stdin', action='store_true', help='Validate a Markdown plan from stdin.')
    parser.add_argument(
        '--root',
        default=str(Path(__file__).resolve().parent.parent),
        help='Workspace root directory.',
    )

    args = parser.parse_args()
    workspace_root = Path(args.root).resolve()

    if args.check_file_stdin:
        content = sys.stdin.read()
        rel = args.check_file_stdin
        try:
            p = Path(rel)
            if p.is_absolute():
                rel = p.resolve().relative_to(workspace_root).as_posix()
        except ValueError:
            pass
        errors = validate_single_file(rel, content, workspace_root)
    elif args.plan:
        plan_text = Path(args.plan).read_text(encoding='utf-8')
        errors = validate_plan_text(plan_text, workspace_root)
    elif args.plan_stdin:
        plan_text = sys.stdin.read()
        errors = validate_plan_text(plan_text, workspace_root)
    else:
        errors = validate_workspace(workspace_root)

    if errors:
        for err in errors:
            print(f'[CONVENTION ERROR] {err}', file=sys.stderr)
        return 1

    print('All NestJS convention checks passed.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
