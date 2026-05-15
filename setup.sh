#!/bin/bash
# setup.sh - one-time project setup for the expense tracker
# safe to re-run: every step is idempotent.

set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
BACKEND="$ROOT/flask-backend"
FRONTEND="$ROOT/react-frontend"
SEED_SCRIPT="$ROOT/mongodb-database/seed.py"
VENV="$BACKEND/.venv"

echo ""
echo "=== Expense Tracker setup ==="

# ---------- python ----------
# probe a list of candidate interpreters and pick the first that meets 3.10+.
# we try the user's PATH-resolved python first, then the macos system python,
# so setups with a newer python installed via homebrew or pyenv are preferred
# over /usr/bin/python3 which is often pinned to 3.9 on macos.
PYTHON=""
PY_VERSION=""
for CANDIDATE in python3.13 python3.12 python3.11 python3.10 python3 python /usr/bin/python3; do
    if command -v "$CANDIDATE" &>/dev/null || [ -x "$CANDIDATE" ]; then
        VERSION_STR=$("$CANDIDATE" -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")' 2>/dev/null || true)
        if [ -z "$VERSION_STR" ]; then
            continue
        fi
        MAJOR=$(echo "$VERSION_STR" | cut -d. -f1)
        MINOR=$(echo "$VERSION_STR" | cut -d. -f2)
        if [ "$MAJOR" -gt 3 ] || { [ "$MAJOR" -eq 3 ] && [ "$MINOR" -ge 10 ]; }; then
            PYTHON="$CANDIDATE"
            PY_VERSION="$VERSION_STR"
            break
        fi
    fi
done

if [ -z "$PYTHON" ]; then
    echo "ERROR: Python 3.10 or higher not found."
    echo "       Install from https://www.python.org/downloads/"
    echo "       or via homebrew: brew install python@3.12"
    exit 1
fi
echo "[1/5] Python $PY_VERSION detected ($PYTHON)"

# ---------- node ----------
if ! command -v node &>/dev/null; then
    echo "ERROR: Node.js not found. Install Node 18 or higher from https://nodejs.org/"
    exit 1
fi
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
if [ "$NODE_MAJOR" -lt 18 ]; then
    echo "ERROR: Node 18 or higher required. Found $(node -v)."
    exit 1
fi
if ! command -v npm &>/dev/null; then
    echo "ERROR: npm not found."
    exit 1
fi
echo "[2/5] Node $(node -v) detected"

# ---------- backend venv ----------
if [ ! -d "$VENV" ]; then
    echo "[3/5] Creating Python virtual environment..."
    $PYTHON -m venv "$VENV"
else
    echo "[3/5] Virtual environment already exists, reusing."
fi
source "$VENV/bin/activate"
pip install -r "$BACKEND/requirements.txt" -q --disable-pip-version-check
echo "      Backend dependencies installed."

# ---------- frontend deps ----------
echo "[4/5] Installing frontend dependencies..."
# Vite cannot serve a dev build when the absolute project path contains '#'
# (it treats the character as a URL fragment). If the current path has '#',
# we mirror the frontend into a clean scratch directory under /tmp and install
# node_modules there so the dev server can later run against that clean path.
# The real react-frontend still gets its own node_modules so that ./setup.sh
# leaves the project self-contained for assessment/tarball.
DEV_COPY="/tmp/expense-tracker-dev"
cd "$FRONTEND"
if [ -f "package-lock.json" ] && [ -d "node_modules" ]; then
    echo "      node_modules present in react-frontend, skipping npm install."
else
    npm install --silent
fi
cd "$ROOT"

if [[ "$ROOT" == *"#"* ]]; then
    echo "      project path contains '#', mirroring frontend to $DEV_COPY ..."
    mkdir -p "$DEV_COPY"
    rsync -ac --delete \
        --exclude 'node_modules' --exclude 'dist' --exclude '.vite' \
        "$FRONTEND/" "$DEV_COPY/" >/dev/null
    if [ ! -d "$DEV_COPY/node_modules" ]; then
        (cd "$DEV_COPY" && npm ci --silent 2>/dev/null || npm install --silent)
    fi
    echo "      mirror ready (Vite dev server will run from it)."
fi

# ---------- mongodb + seed ----------
echo "[5/5] Checking MongoDB..."
MONGO_CLIENT=""
if command -v mongosh &>/dev/null; then
    MONGO_CLIENT="mongosh"
elif command -v mongo &>/dev/null; then
    MONGO_CLIENT="mongo"
fi

if [ -n "$MONGO_CLIENT" ] && $MONGO_CLIENT --quiet --eval "db.runCommand({ ping: 1 })" &>/dev/null; then
    echo "      MongoDB is running."
else
    echo "      MongoDB not running. Attempting to start it..."
    if command -v brew &>/dev/null; then
        brew services start mongodb/brew/mongodb-community >/dev/null 2>&1 || true
        sleep 2
    elif command -v systemctl &>/dev/null; then
        sudo systemctl start mongod 2>/dev/null || true
        sleep 2
    fi
fi

if [ -n "$MONGO_CLIENT" ] && $MONGO_CLIENT --quiet --eval "db.runCommand({ ping: 1 })" &>/dev/null; then
    echo "      Seeding database..."
    # use the venv's python explicitly so pymongo and bcrypt are importable
    "$VENV/bin/python" "$SEED_SCRIPT"
else
    echo "      WARNING: MongoDB not reachable. Start it manually, then run:"
    echo "              $VENV/bin/python $SEED_SCRIPT"
fi

echo ""
echo "Setup complete. Run ./run.sh to start the app."
echo ""
