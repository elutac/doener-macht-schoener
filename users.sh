#!/bin/sh
# Account admin inside the container, e.g. from Coolify's terminal:
#   ./users.sh list
#   ./users.sh create --name Alex --email alex@example.com
#   ./users.sh set-password --email alex@example.com
#   ./users.sh set-admin --email alex@example.com
cd "$(dirname "$0")"
exec node node_modules/tsx/dist/cli.mjs prisma/users.ts "$@"
