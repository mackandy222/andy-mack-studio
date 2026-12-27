import re
from urllib.parse import urlsplit


def score(answer, spec):
    urls = re.findall(r'https?://[^\s<>\])]+', answer, re.I)
    urls = [u for u in urls if urlsplit(u).hostname]
    hosts = [urlsplit(u).hostname.lower() for u in urls]
    domain = spec['domain'].lower()
    return dict(mention=spec['brand'].casefold() in re.sub(r'https?://\S+', '', answer, flags=re.I).casefold(),
                link=any(h == domain or h.endswith('.' + domain) for h in hosts),
                sources=urls)
