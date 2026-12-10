import unittest
import re

def convert_text(text, mode):
    if not text.strip():
        return ''
    if mode == 'upper':
        return text.upper()
    elif mode == 'lower':
        return text.lower()
    elif mode == 'title':
        return re.sub(r'\w\S*', lambda m: m.group(0).capitalize(), text)
    words = re.sub(r'([a-z])([A-Z])', r'\1 \2', text)
    words = re.sub(r'[_-]+', ' ', words).strip().split()
    if not words:
        return ''
    if mode == 'camel':
        return words[0].lower() + ''.join(w.capitalize() for w in words[1:])
    elif mode == 'snake':
        return '_'.join(w.lower() for w in words)
    elif mode == 'kebab':
        return '-'.join(w.lower() for w in words)
    return text

class TestTextConverter(unittest.TestCase):
    def test_upper(self):
        self.assertEqual(convert_text("hello world", "upper"), "HELLO WORLD")

    def test_lower(self):
        self.assertEqual(convert_text("HELLO WORLD", "lower"), "hello world")

    def test_title(self):
        self.assertEqual(convert_text("hello world", "title"), "Hello World")

    def test_camel(self):
        self.assertEqual(convert_text("hello_world", "camel"), "helloWorld")

    def test_snake(self):
        self.assertEqual(convert_text("helloWorld", "snake"), "hello_world")

    def test_kebab(self):
        self.assertEqual(convert_text("hello_world", "kebab"), "hello-world")

if __name__ == '__main__':
    unittest.main()
