#!/bin/sh
# Concatenate the source files (shared module scope) into game.js
cd "$(dirname "$0")" && cat src/*.js > game.js && echo "game.js: $(wc -c < game.js) bytes"
