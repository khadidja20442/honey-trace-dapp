#!/bin/bash
# Double-click this file in Finder after copying it to the project root.
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js was not found. Install Node.js LTS, then reopen Terminal."
  read -r -p "Press Enter to close..." _reply
  exit 1
fi
node ./scripts/start-local.cjs
launcher_status=$?
echo
read -r -p "Press Enter to close this window..." _reply
exit "$launcher_status"

