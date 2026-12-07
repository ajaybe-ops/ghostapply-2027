from __future__ import annotations

import sys
from pathlib import Path

# Make `import app...` work when pytest is launched from the repo root.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
