"""Prints the OpenAPI document: python -m app.export > ../docs/openapi.json"""

import json

from .main import app

print(json.dumps(app.openapi(), ensure_ascii=False, indent=2))
