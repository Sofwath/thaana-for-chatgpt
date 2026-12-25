#!/usr/bin/env python3
"""Dependency-free checks of the shipped extension assets and page wiring."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse
import json
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]

class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.ids, self.refs, self.scripts, self.handlers, self.labels = [], [], [], [], []
        self.feed(text)
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs: self.ids.append(attrs['id'])
        if tag in ('img', 'script') and attrs.get('src'): self.refs.append(attrs['src'])
        if tag == 'link' and attrs.get('href'): self.refs.append(attrs['href'])
        if tag == 'a' and attrs.get('href'): self.refs.append(attrs['href'])
        if tag == 'script': self.scripts.append(attrs.get('src'))
        self.handlers.extend(k for k in attrs if k.lower().startswith('on'))
        if tag == 'label' and attrs.get('for'): self.labels.append(attrs['for'])

class PackageChecks(unittest.TestCase):
    def test_manifest_and_assets(self):
        manifest = json.loads((ROOT / 'manifest.json').read_text())
        self.assertEqual(manifest['manifest_version'], 3)
        paths = [manifest['background']['service_worker'], manifest['action']['default_popup'], manifest['options_page']]
        paths += list(manifest['icons'].values())
        paths += list(manifest['action']['default_icon'].values())
        for item in manifest['content_scripts']: paths += item['js'] + item.get('css', [])
        for item in manifest['content_scripts']:
            self.assertIn('keyboard.js', item['js'])
            self.assertLess(item['js'].index('keyboard.js'), item['js'].index('content.js'))
            self.assertIn('reply-language.js', item['js'])
            self.assertLess(item['js'].index('reply-language.js'), item['js'].index('content.js'))
        for item in manifest['web_accessible_resources']: paths += item['resources']
        for path in set(paths):
            self.assertTrue((ROOT / path).is_file(), path)
            self.assertGreater((ROOT / path).stat().st_size, 0, path)

    def test_html_wiring_and_csp_compatibility(self):
        for path in ROOT.glob('*.html'):
            page = Page(path.read_text())
            self.assertEqual(len(page.ids), len(set(page.ids)), f'Duplicate ID in {path.name}')
            self.assertNotIn(None, page.scripts, f'Inline script incompatible with extension CSP: {path.name}')
            self.assertFalse(page.handlers, f'Inline event handler: {path.name}')
            for label in page.labels: self.assertIn(label, page.ids, path.name)
            for ref in page.refs:
                parsed = urlparse(ref)
                if not parsed.scheme and parsed.path: self.assertTrue((ROOT / parsed.path).is_file(), f'{path.name}: {ref}')

    def test_permissions_and_remote_code_boundary(self):
        manifest = json.loads((ROOT / 'manifest.json').read_text())
        self.assertEqual(set(manifest['permissions']), {'storage', 'scripting', 'activeTab', 'sidePanel', 'contextMenus'})
        hosts = {'https://chatgpt.com/*', 'https://chat.openai.com/*'}
        self.assertEqual(set(manifest['host_permissions']), hosts)
        self.assertNotIn('externally_connectable', manifest)
        for item in manifest['content_scripts']:
            self.assertEqual(set(item['matches']), hosts)
            self.assertFalse(item.get('all_frames', False))
            self.assertNotEqual(item.get('world'), 'MAIN')
        for item in manifest['web_accessible_resources']:
            self.assertEqual(item['resources'], ['fonts/NotoSansThaana-Regular.ttf'])
        for path in ROOT.glob('*.html'):
            self.assertTrue(all(not urlparse(src).scheme for src in Page(path.read_text()).scripts))

    def test_icons_and_font_are_packaged(self):
        for size in (16, 32, 48, 128):
            icon = (ROOT / 'icons' / f'icon{size}.png').read_bytes()
            self.assertEqual(icon[:8], b'\x89PNG\r\n\x1a\n')
            self.assertEqual(int.from_bytes(icon[16:20], 'big'), size)
            self.assertEqual(int.from_bytes(icon[20:24], 'big'), size)
        self.assertTrue((ROOT / 'fonts' / 'NotoSansThaana-Regular.ttf').is_file())
        self.assertIn('SIL Open Font License', (ROOT / 'fonts' / 'LICENSE.txt').read_text())

    def test_runtime_javascript_parses(self):
        for path in ROOT.glob('*.js'):
            result = subprocess.run(['node', '--check', str(path)], capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, f'{path.name}: {result.stderr}')

if __name__ == '__main__':
    unittest.main(verbosity=2)
