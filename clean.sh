#!/bin/bash
# clean.sh - wipe local state so the project can be rebuilt from scratch.

set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "removing virtual environment..."
rm -rf "$ROOT/flask-backend/.venv"

echo "removing node modules..."
rm -rf "$ROOT/react-frontend/node_modules"
rm -rf "$ROOT/react-frontend/dist"

# removes the /tmp mirror used when the project path contains '#'
if [ -d "/tmp/expense-tracker-dev" ]; then
    echo "removing /tmp/expense-tracker-dev mirror..."
    rm -rf "/tmp/expense-tracker-dev"
fi

MONGO_CLIENT=""
if command -v mongosh &>/dev/null; then
    MONGO_CLIENT="mongosh"
elif command -v mongo &>/dev/null; then
    MONGO_CLIENT="mongo"
fi

if [ -n "$MONGO_CLIENT" ]; then
    echo "dropping expense_tracker database..."
    $MONGO_CLIENT --quiet --eval 'db.getSiblingDB("expense_tracker").dropDatabase()' >/dev/null || true
fi

echo "done. run ./setup.sh to rebuild."
