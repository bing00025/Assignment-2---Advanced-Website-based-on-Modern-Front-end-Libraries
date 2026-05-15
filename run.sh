#!/bin/bash
# run.sh - start the flask backend and the react dev server together.

set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
BACKEND="$ROOT/flask-backend"
FRONTEND="$ROOT/react-frontend"
VENV="$BACKEND/.venv"

if [ ! -d "$VENV" ]; then
    echo "ERROR: Python virtual environment missing. Run ./setup.sh first."
    exit 1
fi
if [ ! -d "$FRONTEND/node_modules" ]; then
    echo "ERROR: Frontend dependencies missing. Run ./setup.sh first."
    exit 1
fi

# release the ports if something is already bound
for PORT in 5000 5173; do
    if lsof -ti:$PORT >/dev/null 2>&1; then
        echo "[info] port $PORT is in use, attempting to release..."
        lsof -ti:$PORT | xargs kill -9 2>/dev/null || true
        sleep 1
    fi
done

# make sure mongodb is up
MONGO_CLIENT=""
if command -v mongosh &>/dev/null; then
    MONGO_CLIENT="mongosh"
elif command -v mongo &>/dev/null; then
    MONGO_CLIENT="mongo"
fi
if [ -n "$MONGO_CLIENT" ] && ! $MONGO_CLIENT --quiet --eval "db.runCommand({ ping: 1 })" &>/dev/null; then
    echo "[info] MongoDB is not running, attempting to start it..."
    if command -v brew &>/dev/null; then
        brew services start mongodb/brew/mongodb-community >/dev/null 2>&1 || true
    elif command -v systemctl &>/dev/null; then
        sudo systemctl start mongod 2>/dev/null || true
    fi
    sleep 2
fi

# activate backend venv and start waitress in the background
source "$VENV/bin/activate"
cd "$BACKEND"
waitress-serve --host=127.0.0.1 --port=5000 app:app &
BACKEND_PID=$!
cd "$ROOT"
echo "[run] Backend started on http://127.0.0.1:5000 (pid $BACKEND_PID)"

# clean up the backend, frontend and sync-watcher processes when we exit
cleanup() {
    trap - EXIT INT TERM
    echo ""
    echo "[run] shutting down..."
    # terminate any direct children first (waitress, vite, and the sync loop)
    for P in "${BACKEND_PID:-}" "${SYNC_PID:-}"; do
        [ -n "$P" ] && kill -0 "$P" 2>/dev/null && kill "$P" 2>/dev/null || true
    done
    # kill the whole process group of this script so vite and npm die with us
    pkill -P $$ 2>/dev/null || true
    sleep 1
    # finally force-release the ports in case anything survived
    for PORT in 5000 5173; do
        if lsof -ti:$PORT >/dev/null 2>&1; then
            lsof -ti:$PORT | xargs kill -9 2>/dev/null || true
        fi
    done
}
trap cleanup EXIT INT TERM

# Vite cannot parse URLs when the project path contains '#' (it treats '#' as
# a URL fragment and fails to resolve module paths), so we run the dev server
# out of a clean scratch copy under /tmp. A lightweight background watcher
# rsyncs source file edits from the real repo into the copy so hot-reload
# still fires when the user edits in their IDE.
DEV_COPY="/tmp/expense-tracker-dev"
USE_DEV_COPY=0
if [[ "$ROOT" == *"#"* ]]; then
    if [ ! -d "$DEV_COPY/node_modules" ]; then
        echo "ERROR: $DEV_COPY/node_modules is missing. Re-run ./setup.sh."
        exit 1
    fi
    USE_DEV_COPY=1
fi

echo "[run] Starting frontend on http://127.0.0.1:5173 ..."
echo ""

if [ "$USE_DEV_COPY" = "1" ]; then
    echo "[info] project path contains '#' — serving Vite from $DEV_COPY"
    echo "[info] to pick up source edits, press Ctrl+C and re-run ./run.sh"
    # checksum mode keeps identical files with their existing mtimes so Vite
    # does not perform a spurious restart on its first scan.
    rsync -ac --delete \
        --exclude 'node_modules' --exclude 'dist' --exclude '.vite' \
        "$FRONTEND/" "$DEV_COPY/" >/dev/null
    cd "$DEV_COPY"
    npm run dev
else
    cd "$FRONTEND"
    npm run dev
fi
