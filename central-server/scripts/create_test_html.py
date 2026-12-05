import re

with open('central-server/public/index.html', 'r', encoding='utf-8') as f:
    content = f.read()

pattern = r'<script\s+src="/(?:assets/app|js/dist/app\.bundle)\.js(?:\?[^"]*)?"></script>'
if not re.search(pattern, content):
    raise RuntimeError('Could not find app script tag in central-server/public/index.html')

with open('central-server/public/test.html', 'w', encoding='utf-8') as f:
    f.write(re.sub(pattern, '<script type="module" src="/js/app.js"></script>', content))

with open('central-server/public/test-bundle.html', 'w', encoding='utf-8') as f:
    f.write(re.sub(pattern, '<script src="/js/dist/app.bundle.js"></script>', content))

print('Created central-server/public/test.html and test-bundle.html successfully.')
