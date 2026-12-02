#!/usr/bin/env bash
set -euo pipefail
release=/tmp/ssp-apk-release-4
backend=/var/www/solar-crm/backend
web=/var/www/solar-crm/frontend/dist
backup=/root/ssp-apk-release-backup-$(date +%Y%m%d%H%M%S)
printf '%s  %s\n' "$1" "$release/solar_crm.apk" | sha256sum -c -
mkdir -p "$backup"
cp -a "$web/solar_crm.apk" "$backup/solar_crm.apk"
cp -a "$backend/controllers/settingsController.js" "$backup/settingsController.js"
python3 - "$backend/controllers/settingsController.js" "$release/settingsController.js" <<'PY'
import sys, re
from pathlib import Path
source = Path(sys.argv[1]).read_text()
source, versions = re.subn(r'const latestVersion = "[^"]+";', 'const latestVersion = "1.0.3";', source)
source, builds = re.subn(r'const latestBuildNumber = \d+;', 'const latestBuildNumber = 4;', source)
source = re.sub(r'const downloadUrl = "[^"]+";', 'const downloadUrl = "https://smartsunpower.tech/solar_crm.apk?v=4";', source)
source, notes = re.subn(r'const releaseNotes = \[.*?\];', '''const releaseNotes = [
            "Back-office workflow and role-specific notifications synced with web",
            "Lead pagination, status forms and project document improvements",
            "Blank project intake with manual AEN and inverter phase selection",
            "Scrollable update popup and automatic notification token refresh"
        ];''', source, count=1, flags=re.S)
if (versions, builds, notes) != (1, 1, 1):
    raise RuntimeError('Version metadata pattern changed; release aborted')
Path(sys.argv[2]).write_text(source)
PY
node --check "$release/settingsController.js"
cp "$release/solar_crm.apk" "$web/solar_crm.apk.new"
chmod 644 "$web/solar_crm.apk.new"
mv "$web/solar_crm.apk.new" "$web/solar_crm.apk"
cp "$release/settingsController.js" "$backend/controllers/settingsController.js"
if ! pm2 reload solar-crm-backend; then
  cp "$backup/solar_crm.apk" "$web/solar_crm.apk"
  cp "$backup/settingsController.js" "$backend/controllers/settingsController.js"
  pm2 reload solar-crm-backend
  exit 1
fi
printf 'BACKUP=%s\n' "$backup"
sha256sum "$web/solar_crm.apk"
sleep 2
curl -fsS 'https://smartsunpower.tech/api/settings/app-update?build_number=1'
printf '\n'
curl -fsS 'https://smartsunpower.tech/api/settings/app-update?version=1.0.3&build_number=4'
printf '\n'
curl -fsSI 'https://smartsunpower.tech/solar_crm.apk'
