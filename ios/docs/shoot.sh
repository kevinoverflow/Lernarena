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
shot 02-training lernarena.shotTab Training
shot 03-train-setup lernarena.shotTab Training lernarena.shotRoute trainSetup
shot 04-boss-setup lernarena.shotTab Training lernarena.shotRoute bossSetup
shot 05-session lernarena.shotTab Training lernarena.shotRoute session
shot 06-cards lernarena.shotTab Karten
shot 07-cards-run lernarena.shotTab Karten lernarena.shotRoute cardsRun
shot 08-stoff lernarena.shotTab Stoff
shot 09-reader lernarena.shotTab Stoff lernarena.shotRoute reader
shot 10-cloze lernarena.shotTab Stoff lernarena.shotRoute cloze
shot 11-glossary lernarena.shotTab Stoff lernarena.shotRoute glossary
shot 12-mehr lernarena.shotTab Mehr
shot 13-folien-list lernarena.shotTab Mehr lernarena.shotRoute folienList
shot 14-folien lernarena.shotTab Mehr lernarena.shotRoute folien
shot 15-visuals lernarena.shotTab Mehr lernarena.shotRoute visuals
shot 16-visual-islm lernarena.shotTab Mehr lernarena.shotRoute visual
shot 17-klausur lernarena.shotTab Mehr lernarena.shotRoute klausur
shot 18-exam-run lernarena.shotTab Mehr lernarena.shotRoute examRun
shot 19-stats lernarena.shotTab Mehr lernarena.shotRoute stats
shot 20-week lernarena.shotTab Mehr lernarena.shotRoute week
shot 21-tutor lernarena.shotTab Mehr lernarena.shotRoute tutor
shot 22-server lernarena.shotTab Mehr lernarena.shotRoute server
shot 23-sheet lernarena.shotTab Mehr lernarena.shotRoute sheet
shot 24-search lernarena.shotRoute search
shot 25-help lernarena.shotRoute help
echo DONE
