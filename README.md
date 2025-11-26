# github-mass-updater

A modular tool for mass updating GitHub repositories.

## Core Tool

The `core` tool is a CLI for applying updates to multiple repositories. It handles repository scanning, cloning, branching, committing, and creating pull requests.

### Installation

First, install all dependencies for the project from the root directory:

```bash
npm install
```

Then, to use the `gmu` command, you need to link the `core` package globally. From the root of this project, run:

```bash
cd packages/core
npm link
```

### Configuration

This tool requires a GitHub Personal Access Token (PAT) to interact with the GitHub API.

1.  Create a new file named `.env` in the root of the project.
2.  Add the following line to the `.env` file, replacing `<your-token>` with your actual token:

```
GITHUB_TOKEN=<your-token>
```

Your PAT must have the `repo` scope to allow the tool to read repository contents and create pull requests.

The tool will automatically load this token.

### Usage

```bash
# List available update modules
gmu list-modules

# Run a module in dry-run mode
gmu run -m <module-name> -o <org-name>

# Apply a module's changes
gmu run -m <module-name> -o <org-name> --apply
```

## Modules

Update modules are self-contained packages that define a `filter` function to select repositories and an `execute` function to perform the update.

### Creating a Module

1.  Create a new directory in `packages/modules`.
2.  Add a `package.json` with a unique name.
3.  Create an `index.js` that exports an object conforming to the module interface.
