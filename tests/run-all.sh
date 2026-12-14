#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
echo "=========================================="
echo "    Running Pixel HQ Lite Test Suite    "
echo "=========================================="

echo ""
bash "$SCRIPT_DIR/test-syntax.test.sh"
echo ""
node "$SCRIPT_DIR/test-mod-integrity.test.js"

node "$SCRIPT_DIR/test-vitals-labels.test.js"
echo ""
node "$SCRIPT_DIR/test-company-toast.test.js"
node "$SCRIPT_DIR/test-program-family.test.js"
echo ""
node "$SCRIPT_DIR/test-gemini-family.test.js"
node "$SCRIPT_DIR/test-subagent-interactions.test.js"
python3 "$SCRIPT_DIR/test-release-draft.py"

echo "=========================================="
echo "    ALL TEST SUITES PASSED SUCCESSFULLY   "
echo "=========================================="
