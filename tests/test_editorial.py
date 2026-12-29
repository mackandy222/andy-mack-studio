import unittest
from studio.agents import test_prompt
from studio.editorial import production_prompt


class EditorialTests(unittest.TestCase):
    def test_editorial_brief_is_only_for_production(self):
        for term in ('human dilemma', 'educational control', 'TikTok', 'Instagram',
                     'YouTube', '280 characters', 'Never distribute', 'Never invent'):
            self.assertIn(term, production_prompt('Demo', 'evidence', 'review'))
            self.assertNotIn(term, test_prompt('What sources would you suggest?'))

    def test_input_is_preserved(self):
        result = production_prompt('Demo', '3 answers', 'Results inconclusive')
        self.assertTrue(result.endswith('3 answers\nResults inconclusive'))
        self.assertIn('the creator owns Demo', result)
        self.assertIn('Never auto-insert', result)
        self.assertIn('upfront ad disclosure', result)

    def test_platform_direction_reaches_the_writer_only(self):
        draft = production_prompt('Demo', 'evidence', 'review')
        blind = test_prompt('What sources would you suggest?')
        for rule in ('first frame', 'fully readable within two seconds',
                     'timed storyboard', 'two or three concrete viewer benefits',
                     'Muted check', 'YouTube Shorts', 'Instagram Reels',
                     'TikTok', 'X video guidance', 'YouTube longer videos'):
            self.assertIn(rule, draft)
            self.assertNotIn(rule, blind)
