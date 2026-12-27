import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

from .workflow import run


def main():
    parser = argparse.ArgumentParser(description="100X by Andy Mack")
    parser.add_argument('--experiment', type=Path,
                        default=Path(__file__).resolve().parents[1] / 'examples/demo')
    parser.add_argument('--live', action='store_true')
    args = parser.parse_args()
    folder = args.experiment.resolve()
    spec = json.loads((folder / 'experiment.json').read_text(encoding='utf-8'))
    replay = None if args.live else json.loads((folder / 'pilot.json').read_text(encoding='utf-8'))
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    run(spec, folder / 'runs' / stamp, replay)


if __name__ == '__main__':
    main()
