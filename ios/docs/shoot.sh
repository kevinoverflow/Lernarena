#!/bin/bash
# Screenshot-Runde im Simulator: pro Screen defaults setzen, App neu starten, Shot machen.
set -u
SIM="iPhone 17"
BUNDLE="de.kevin.lernarena"
OUT="/Users/kevinhoang/Developer/Lernarena/ios/docs/screenshots"
mkdir -p "$OUT"

shot() { # $1 = name, rest = defaults pairs
  local name="$1"; shift
  xcrun simctl spawn "$SIM" defaults delete "$BUNDLE" lernarena.shot 2>/dev/null
  xcrun simctl spawn "$SIM" defaults delete "$BUNDLE" lernarena.shotTab 2>/dev/null
  xcrun simctl spawn "$SIM" defaults delete "$BUNDLE" lernarena.shotRoute 2>/dev/null
  while [ $# -gt 0 ]; do
    xcrun simctl spawn "$SIM" defaults write "$BUNDLE" "$1" -string "$2"
    shift 2
  done
  xcrun simctl spawn "$SIM" defaults write "$BUNDLE" lernarena.shot -string 1
  xcrun simctl terminate "$SIM" "$BUNDLE" 2>/dev/null
  xcrun simctl launch "$SIM" "$BUNDLE" >/dev/null
  sleep "${WAIT:-7}"
  xcrun simctl io "$SIM" screenshot "$OUT/$name.png" >/dev/null 2>&1
  echo "shot $name"
}

shot 01-home
shot 02-learn lernarena.shotTab Lernen
shot 03-train-setup lernarena.shotTab Lernen lernarena.shotRoute trainSetup
shot 04-boss-setup lernarena.shotTab Lernen lernarena.shotRoute bossSetup
shot 05-session lernarena.shotTab Lernen lernarena.shotRoute session
shot 06-cards-setup lernarena.shotTab Lernen lernarena.shotRoute cardsSetup
shot 07-cards-run lernarena.shotTab Lernen lernarena.shotRoute cardsRun
shot 08-stoff-list lernarena.shotTab Lernen lernarena.shotRoute stoffList
shot 09-reader lernarena.shotTab Lernen lernarena.shotRoute reader
shot 10-cloze lernarena.shotTab Lernen lernarena.shotRoute cloze
shot 11-glossary lernarena.shotTab Lernen lernarena.shotRoute glossary
shot 13-folien-list lernarena.shotTab Lernen lernarena.shotRoute folienList
shot 14-folien lernarena.shotTab Lernen lernarena.shotRoute folien
shot 15-visuals lernarena.shotTab Lernen lernarena.shotRoute visuals
shot 16-visual-islm lernarena.shotTab Lernen lernarena.shotRoute visual
shot 17-klausur lernarena.shotTab Lernen lernarena.shotRoute klausur
shot 18-exam-run lernarena.shotTab Lernen lernarena.shotRoute examRun
shot 19-stats lernarena.shotTab Statistik
shot 20-week lernarena.shotTab Statistik lernarena.shotRoute week
shot 21-tutor lernarena.shotTab Lernen lernarena.shotRoute tutor
shot 22-server lernarena.shotTab Mehr lernarena.shotRoute server
shot 23-sheet lernarena.shotTab Lernen lernarena.shotRoute sheet
shot 26-shake-editor lernarena.shotRoute shake
shot 27-buglist lernarena.shotTab Mehr lernarena.shotRoute bugSaveBuglist
shot 28-bugdetail lernarena.shotTab Mehr lernarena.shotRoute bugDetail
shot 24-search lernarena.shotRoute search
shot 25-help lernarena.shotRoute help
shot 12-mehr lernarena.shotTab Mehr
echo DONE
