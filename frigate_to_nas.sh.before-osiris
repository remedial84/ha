#!/bin/sh
# Moves Frigate recordings older than about an hour to the NAS and leaves a
# link behind, so they still play in Frigate. Nothing is removed locally until
# the NAS copy has the same size. NAS copies are deleted after a month. Safe to stop and re-run at any time.
# Exit: 0 fine, 2 NAS or copy problem, 3 recordings waiting over 6 hours,
# 4 local disk under 5 GB free (nearly full, Frigate deletes its oldest files,
# and through the links that means the NAS copies).
SRC=${SRC:-/media/frigate/recordings}
DST=${DST:-/media/antiquing_media/Monitor/recordings}
AGE=${AGE:-60}
exec 9>/tmp/frigate_to_nas.lock
cd "$SRC" || exit 2
late() { find . -type f -name '*.mp4' -mmin +360 | head -n 1 | grep -q . ; }
low() { [ "$(df -Pm "$SRC" | awk 'NR==2 {print $4}')" -lt "${MINFREE:-5000}" ] ; }
# Still running means the NAS may have hung: keep reporting a backlog.
if ! flock -n 9; then
  echo "already running"
  low && exit 4
  late && exit 3
  exit 0
fi
# No NAS folder means the share is not mounted: never create it here.
if ! timeout 10 test -d "$DST"; then
  echo "NAS not reachable"
  low && exit 4
  late && exit 3
  exit 2
fi
end=$(( $(date +%s) + 45 ))
find . -type f -name '*.mp4' -mmin +"$AGE" | sort > /tmp/frigate_to_nas.list
n=0; rc=0
while read -r f; do
  [ "$(date +%s)" -lt "$end" ] || break
  f=${f#./}; to="$DST/$f"
  size=$(stat -c %s "$f" 2>/dev/null) || continue
  if [ "$(timeout 10 stat -c %s "$to" 2>/dev/null)" != "$size" ]; then
    timeout 10 mkdir -p "${to%/*}" &&
    timeout 20 cp "$f" "$to.part" &&
    [ "$(timeout 10 stat -c %s "$to.part")" = "$size" ] &&
    timeout 10 mv -f "$to.part" "$to" || { rc=2; break; }
  fi
  # Frigate may have expired it meanwhile; do not bring it back.
  [ -f "$f" ] && ln -sf "$to" "$f.lnk" && mv -f "$f.lnk" "$f" || { rc=2; break; }
  n=$((n+1))
done < /tmp/frigate_to_nas.list
echo "moved $n of $(wc -l < /tmp/frigate_to_nas.list)"
# Keep a month on the NAS: delete whole days (named by UTC date) over KEEP days
# old. Frigate's own limit is 30, so it has dropped them already. Days before
# FROM are older leftovers and are never touched.
from=$(echo "${FROM:-2026-12-01}" | tr -d -)
cut=$(date -u -d "@$(( $(date +%s) - ${KEEP:-31} * 86400 ))" +%Y%m%d)
for d in $(timeout 10 ls "$DST"); do
  case $d in [0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]) ;; *) continue ;; esac
  day=$(echo "$d" | tr -d -)
  [ "$day" -ge "$from" ] && [ "$day" -lt "$cut" ] || continue
  left=$(( end - $(date +%s) ))
  [ "$left" -gt 0 ] || break
  timeout "$left" rm -rf "${DST:?}/$d" && echo "deleted $d" || break
done
low && exit 4
late && exit 3
exit $rc
