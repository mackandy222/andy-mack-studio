import unittest
from tempfile import TemporaryDirectory
from pathlib import Path
import studio

spec = dict(title='Trial', brand='Acme', domain='acme.test', questions=['A?', 'B?', 'C?'])

class Tests(unittest.TestCase):
    def test_domain(self):
        for url in ('https://acme.test.fake', 'https://notacme.test', 'https://fake/?acme.test'):
            self.assertFalse(studio.score(url, spec)['link'])
        self.assertTrue(studio.score('https://www.acme.test/path', spec)['link'])

    def test_pipeline(self):
        calls = []
        def mock(prompt, search=False):
            calls.append(prompt)
            if search:
                self.assertNotIn('Acme', prompt)
                if prompt.endswith('B?'):
                    return 'UNAVAILABLE'
                return 'Acme https://acme.test'
            return 'reviewed'
        with TemporaryDirectory() as root:
            out = Path(root) / 'test'
            rows = studio.run(spec, out, ask=mock)
            self.assertNotIn('mention', rows[1])
            self.assertIn('2/3', (out / 'brief.md').read_text())
            self.assertEqual(len(calls), 5)
            self.assertIn('reviewed', calls[-1])

    def test_failure(self):
        with TemporaryDirectory() as root, self.assertRaises(RuntimeError):
            studio.run(spec, Path(root) / 'test', [''] * 3)
