#!/bin/bash
set -euo pipefail
stage=/tmp/ssp-dropdown-v3
web=/var/www/solar-crm/frontend/dist
test -f "$web/index.html"
backup=$(mktemp -d /root/ssp-dropdown-v3-backup-XXXXXX)
cp "$web/index.html" "$backup/index.html"
install -m 644 "$stage/solar_crm_frontend/src/touchSafeSelect.js" "$web/assets/dropdown-guard-core-v3.js"
install -m 644 "$stage/solar_crm_frontend/scripts/dropdown-guard-v3.js" "$web/assets/dropdown-guard-v3.js"
python3 - "$web/index.html" <<'PY'
import pathlib,sys
p=pathlib.Path(sys.argv[1])
html=p.read_text()
tag='<script type="module" src="/assets/dropdown-guard-v3.js"></script>'
if tag not in html:
    if '</head>' not in html:
        raise SystemExit('Missing head: refusing to alter page')
    html=html.replace('</head>',tag+'\n</head>',1)
out=p.with_suffix('.html.dropdown-new')
out.write_text(html)
out.replace(p)
PY
printf 'BACKUP:%s\n' "$backup"
sha256sum "$web/assets/dropdown-guard-core-v3.js"
curl --fail --silent --show-error https://smartsunpower.tech/assets/dropdown-guard-core-v3.js | sha256sum
curl --fail --silent --show-error "https://smartsunpower.tech/?dropdown_verify=v3" | grep -o 'src="/assets/dropdown-guard-v3.js"'
