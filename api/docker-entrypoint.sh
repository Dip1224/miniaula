#!/bin/sh
set -e

npm run --silent db:migrate
npm run --silent db:seed

exec node src/server.js
