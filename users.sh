#!/bin/sh
# Account admin inside the container, e.g. from Coolify's terminal:
#   ./users.sh list
#   ./users.sh create --name Elias --email elias@example.com
#   ./users.sh set-password --email elias@example.com
cd "$(dirname "$0")"
exec node node_modules/tsx/dist/cli.mjs prisma/users.ts "$@"
