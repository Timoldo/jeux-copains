#!/bin/bash
# Lance serveur + émulateur Firebase, puis en parallèle les tests navigateur donnés (tous par défaut).
# Demande Java, Playwright et Chromium. Usage : npm run e2e  |  npm run e2e -- tests/bataille.duo.mjs
cd "$(dirname "$0")/.." || exit 1
# ports et nombre de tests simultanés réglables, pour lancer deux suites en même temps
export PORT_WEB=${PORT_WEB:-8080} PORT_DB=${PORT_DB:-9000}; MAX=${MAX:-6}
node tools/fichiers.mjs || exit 1
mkdir -p .emulator; J=.emulator/db.jar
[ -s $J ] || curl -fsSo $J https://storage.googleapis.com/firebase-preview-drop/emulator/firebase-database-emulator-v4.11.2.jar || exit 1
for p in $PORT_WEB $PORT_DB; do (exec 3<>/dev/tcp/127.0.0.1/$p) 2>/dev/null && { echo "Le port $p est déjà pris : ferme l'autre programme d'abord."; exit 1; }; done
node node_modules/http-server/bin/http-server public -p $PORT_WEB -c-1 -s >/dev/null 2>&1 & S=$!
java -jar $J --host 127.0.0.1 --port $PORT_DB >.emulator/db.log 2>&1 & D=$!
trap 'kill $S $D 2>/dev/null; wait $S $D 2>/dev/null' EXIT
for _ in $(seq 60); do curl -s -o /dev/null 127.0.0.1:$PORT_DB && curl -s -o /dev/null 127.0.0.1:$PORT_WEB && break; sleep .3; done
[ $# -gt 0 ] || set -- tests/*.duo.mjs tests/*.bot.mjs tests/*.nav.mjs
# six à la fois : au-delà, les navigateurs se gênent et des tests échouent pour rien
P=(); i=0; for t in "$@"; do
  while [ "$(jobs -rp | wc -l)" -ge $((MAX + 2)) ]; do sleep .2; done # les tests + le serveur + l'émulateur
  timeout 110 node "$t" >".emulator/$i-$(basename "$t").log" 2>&1 & P+=($!); i=$((i+1))
done
R=0; i=0; for t in "$@"; do if wait "${P[$i]}"; then echo "OK    $t"; else echo "ÉCHEC $t"; R=1; fi; tail -n 25 ".emulator/$i-$(basename "$t").log" | sed 's/^/      /'; i=$((i+1)); done
exit $R
