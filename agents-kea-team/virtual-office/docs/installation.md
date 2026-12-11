# Installation

1. Open repository root in VS Code and open `agents-kea-team/virtual-office` in a terminal.
2. Run `npm install` (needed for VSCE packaging; the extension itself has no npm runtime dependencies).
3. Press F5 and select **Run Kea Virtual Office** to use the Extension Development Host.
4. For a VSIX, run `npm run package`; install the resulting VSIX with `code --install-extension <file.vsix>`.

The extension activates its Activity Bar view and status indicator locally. Workspace files are only watched for `.kea-team/runtime/events.jsonl`. The extension does not contact a service or send telemetry.
