import os

with open('relay-server/web/index.html', 'r', encoding='utf-8') as f:
    content = f.read()

# Replace asset script tag
target_str = '<script src="/assets/app.js?v=2.7.0"></script>'

# 1. test.html (Pure ES Modules)
es_script = '<script type="module" src="/js/app.js"></script>'
test_es_content = content.replace(target_str, es_script)
with open('relay-server/web/test.html', 'w', encoding='utf-8') as f:
    f.write(test_es_content)

# 2. test-bundle.html (Single Bundled Script)
bundle_script = '<script src="/js/dist/app.bundle.js"></script>'
test_bundle_content = content.replace(target_str, bundle_script)
with open('relay-server/web/test-bundle.html', 'w', encoding='utf-8') as f:
    f.write(test_bundle_content)

print('Created test.html and test-bundle.html successfully.')
