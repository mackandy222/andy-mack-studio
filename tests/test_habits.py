import unittest
from studio.habits import coach


class CoachTests(unittest.TestCase):
    def test_only_selected_fields(self):
        result = coach(dict(mode='design', goal='Create', obstacle='Too hard',
                            history='private diary'), lambda prompt: prompt)
        self.assertIn('Too hard', result)
        self.assertNotIn('private diary', result)

    def test_capture(self):
        result = coach(dict(mode='extend', goal='Learn', note='Is this true?'), str)
        self.assertIn('experiment', result)
        self.assertIn('Is this true?', result)

    def test_invalid_inputs(self):
        for body in [None, {}, dict(mode='delete'), dict(mode='extend', goal='a'),
                     dict(mode='design', goal='b' * 601)]:
            with self.assertRaises(ValueError):
                coach(body, str)
