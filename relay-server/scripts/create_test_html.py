import os
import re

with open('relay-server/web/index.html', 'r', encoding='utf-8') as f:
    content = f.read()

# Replace main app script tag regardless of path or query version string
pattern = r'<script\s+src="/(?:assets/app|js/dist/app\.bundle)\.js(?:\?[^"]*)?"></script>'
if not re.search(pattern, content):
    raise RuntimeError('Could not find main app script tag in index.html')

# 1. test.html (Pure ES Modules)
es_script = '<script type="module" src="/js/app.js"></script>'
test_es_content = re.sub(pattern, es_script, content)
with open('relay-server/web/test.html', 'w', encoding='utf-8') as f:
    f.write(test_es_content)

# 2. test-bundle.html (Single Bundled Script)
bundle_script = '<script src="/js/dist/app.bundle.js"></script>'
test_bundle_content = re.sub(pattern, bundle_script, content)
with open('relay-server/web/test-bundle.html', 'w', encoding='utf-8') as f:
    f.write(test_bundle_content)

print('Created test.html and test-bundle.html successfully.')
