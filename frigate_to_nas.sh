#!/bin/sh
# Frigate runs on osiris (container 107) since 2 January 2027 and copies its own
# recordings to the NAS. This only checks that job, for the phone alert.
# Exit: 0 fine, 2 NAS or copy problem, 3 recordings waiting over 6 hours,
# 4 Frigate's disk under 5 GB free. The old script: frigate_to_nas.sh.before-osiris
free=$(curl -s -m 10 http://192.168.14.90:5000/api/stats | jq -r '.service.storage["/media/frigate/recordings"].free // empty')
if [ -n "$free" ] && [ "${free%.*}" -lt 5000 ]; then echo "low disk: $free MB"; exit 4; fi
set -- $(timeout 10 cat /media/antiquing_media/Monitor/.frigate_to_nas_status 2>/dev/null)
[ -n "$2" ] || { echo "no status on the NAS"; exit 2; }
age=$(( $(date +%s) - $2 ))
echo "copy result $1, $age s ago, $free MB free"
[ "$age" -gt 21600 ] && exit 3
exit "$1"
