#!/usr/bin/env python3
"""Make the GPX file people download from a route file.

    python3 tools/build-gpx.py route.gpx

The points stay as they are. Only the name and description change, so nobody takes the route for final.
"""
import re, sys
from pathlib import Path

out = Path(__file__).resolve().parent.parent / "site" / "gpx"
out.mkdir(exist_ok=True)
NAME = "Danmarks største cirkel (foreløbig)"
NOTE = ("Foreløbig rute, ikke prøvekørt endnu. Tjek selv veje, grusveje og adgang, før du kører. "
        "Provisional route, not test-ridden yet. Check roads, gravel and access yourself before you ride.")
s = re.sub(r"<desc>[^<]*</desc>", "", Path(sys.argv[1]).read_text())
s, n = re.subn(r"<name>[^<]*</name>", f"<name>{NAME}</name>", s)
assert n == 2, f"expected two names, found {n}"
s = s.replace(f"<name>{NAME}</name><copyright", f"<name>{NAME}</name><desc>{NOTE}</desc><copyright", 1)
assert NOTE in s
file = out / "danmarks-stoerste-cirkel.gpx"
file.write_text(s)
print(file.name, s.count("<trkpt"), "points")
