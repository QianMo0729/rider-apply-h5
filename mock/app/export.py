"""Prints the OpenAPI document: python -m app.export > ../docs/openapi.json"""

import argparse
import json

from .main import app, english_schema

parser = argparse.ArgumentParser(description="Export the shared H5 schema")
parser.add_argument("--lang", choices=["zh", "en"], default="zh")
doc = english_schema() if parser.parse_args().lang == "en" else app.openapi()
print(json.dumps(doc, ensure_ascii=False, indent=2))
