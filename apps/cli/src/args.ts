export interface CliArgs {
  script?: string;
  text?: string;
  out?: string;
  title?: string;
  duration?: number;
  style?: string;
  dryRun: boolean;
  subtitles: boolean;
  help: boolean;
}

export function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = { dryRun: false, subtitles: true, help: false };

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]!;
    switch (token) {
      case '--dry-run':
        args.dryRun = true;
        break;
      case '--no-subtitles':
        args.subtitles = false;
        break;
      case '-h':
      case '--help':
        args.help = true;
        break;
      case '--script':
        args.script = argv[++i];
        break;
      case '--text':
        args.text = argv[++i];
        break;
      case '--out':
        args.out = argv[++i];
        break;
      case '--title':
        args.title = argv[++i];
        break;
      case '--style':
        args.style = argv[++i];
        break;
      case '--duration': {
        const value = Number.parseFloat(argv[++i] ?? '');
        if (Number.isFinite(value)) args.duration = value;
        break;
      }
      default:
        throw new Error(`Unknown argument: ${token}`);
    }
  }

  return args;
}

export const USAGE = `Usage: npm run generate -- [options]

Options:
  --script <path>    Path to a plain-text narration script
  --text <string>    Inline script, instead of --script
  --out <path>       Output MP4 (default: out/<timestamp>.mp4)
  --title <string>   Override the video title
  --duration <sec>   Soft target length, passed to the Director Agent
  --style <name>     documentary | cinematic | energetic | educational |
                     historical (default) | news | minimal
  --dry-run          Plan, narrate and compile the timeline, but do not render
  --no-subtitles     Do not generate or burn in subtitles
  -h, --help         Show this message
`;
