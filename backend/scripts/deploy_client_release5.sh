#!/bin/bash
set -euo pipefail
stage=/tmp/ssp-client-release5
backend=/var/www/solar-crm/backend
web=/var/www/solar-crm/frontend/dist
backup=$(mktemp -d /root/ssp-client-release5-backup-XXXXXX)
cp "$backend/services/webWorkflow.js" "$backup/webWorkflow.js"
cp "$backend/controllers/settingsController.js" "$backup/settingsController.js"
cp "$web/index.html" "$backup/index.html"
cp "$web/solar_crm.apk" "$backup/solar_crm.apk"
node --check "$stage/solar_crm_backend/services/webWorkflow.js"
node "$stage/solar_crm_backend/scripts/verify_workflow_contract.js" "$stage/solar_crm_backend/services/webWorkflow.js" "$backend/controllers/webWorkflowController.js"
test "$(sha256sum "$stage/solar_crm.apk" | cut -d' ' -f1)" = "$1"
python3 - "$backend/controllers/settingsController.js" "$stage/settingsController.js" <<'PY'
import pathlib,re,sys
s=pathlib.Path(sys.argv[1]).read_text()
for pattern,replacement in [
 (r'const latestVersion = "[^"]+";', 'const latestVersion = "1.0.4";'),
 (r'const latestBuildNumber = \d+;', 'const latestBuildNumber = 5;'),
 (r'const downloadUrl = "[^"]+";', 'const downloadUrl = "https://smartsunpower.tech/solar_crm.apk?v=5";'),
]:
 s,n=re.subn(pattern,replacement,s)
 if n!=1: raise SystemExit('Release metadata mismatch')
s=re.sub(r'const releaseNotes = \[.*?\];','const releaseNotes = ["Manual customer name as per electricity bill", "Operations and project document compatibility fixes"];',s,flags=re.S)
pathlib.Path(sys.argv[2]).write_text(s)
PY
node --check "$stage/settingsController.js"
cp "$stage/solar_crm_backend/services/webWorkflow.js" "$backend/services/webWorkflow.js"
cp "$stage/solar_crm.apk" "$web/solar_crm.apk.new"
chmod 644 "$web/solar_crm.apk.new"
mv "$web/solar_crm.apk.new" "$web/solar_crm.apk"
cp "$stage/settingsController.js" "$backend/controllers/settingsController.js"
python3 - "$web" <<'PY'
import pathlib,re,sys,hashlib
root=pathlib.Path(sys.argv[1])
index=root/'index.html'
html=index.read_text()
match=re.search(r'src="/assets/(index-[^"]+\.js)"',html)
if not match: raise SystemExit('Main frontend asset not found')
bundle=root/'assets'/match[1]
source=bundle.read_text()
updated,count=re.subn(r'/solar_crm\.apk(?:\?v=\d+)?', '/solar_crm.apk?v=5',source)
if count:
 name='index-release5-'+hashlib.sha256(updated.encode()).hexdigest()[:12]+'.js'
 (root/'assets'/name).write_text(updated)
 html=html.replace('/assets/'+match[1],'/assets/'+name)
 temp=index.with_suffix('.html.release5')
 temp.write_text(html)
 temp.replace(index)
print('Download link replacements:',count)
PY
pm2 reload solar-crm-backend
printf 'BACKUP:%s\n' "$backup"
sleep 3
curl --fail --silent --show-error 'http://127.0.0.1:5000/api/settings/app-update?build_number=4'
printf '\n'
curl --fail --silent --show-error 'http://127.0.0.1:5000/api/settings/app-update?build_number=5'
printf '\n'
sha256sum "$web/solar_crm.apk"
