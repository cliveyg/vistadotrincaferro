#!/bin/bash
# Publishes vistadotrincaferro.local on the local network so phones can resolve it.
# Points the name at this Mac's current Wi-Fi IP and re-publishes if the IP changes
# or the advertisement stops. Started at login by com.vistadotrincaferro.mdns.plist.
NAME=vistadotrincaferro.local
PORT=443

current_ip() { ipconfig getifaddr en0 || ipconfig getifaddr en1; }

pid=""
ip=""
trap '[ -n "$pid" ] && kill "$pid" 2>/dev/null' EXIT

while true; do
  new=$(current_ip)
  if [ -n "$new" ] && { [ "$new" != "$ip" ] || ! kill -0 "$pid" 2>/dev/null; }; then
    [ -n "$pid" ] && kill "$pid" 2>/dev/null
    dns-sd -P Vista _http._tcp local "$PORT" "$NAME" "$new" >/dev/null 2>&1 &
    pid=$!
    ip=$new
  fi
  sleep 30
done
