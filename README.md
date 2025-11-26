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

Your PAT must have the `repo` scope to allow the tool to read repository contents and create pull requests. Additionally, the token must be authorized for any organizations you intend to run the tool against.

The tool will automatically load this token.

### Commands

The `gmu` tool has two primary commands: `list-modules` and `run`.

#### `gmu list-modules`

This command scans the `packages/modules` directory and lists all available update modules, along with their descriptions.

```bash
gmu list-modules
```

#### `gmu run`

This command executes a specified update module against a set of repositories. It can run in a "dry-run" mode to preview changes or an "apply" mode to perform the actual repository modifications.

**Usage**
```bash
gmu run [options]
```

**Options**

| Option | Alias | Description | Default | Required |
| --- | --- | --- | --- | --- |
| `--module <name>` | `-m` | The name of the module to run. The name is defined in the module's `package.json`. | | Yes |
| `--org <name>` | `-o` | The GitHub organization to scan for repositories. | | Yes (unless `--repo` is used) |
| `--repo <name>` | `-r` | Run against a single repository instead of scanning the whole organization. | | Yes (unless `--org` is used) |
| `--apply` | | Apply the changes. If this flag is not present, the command runs in dry-run mode. | `false` | No |
| `--branch-name <name>` | | The name of the new branch to create in each repository. | `repo-update` | No |
| `--commit-message <message>` | | The commit message to use when committing changes. | `Repo update` | No |
| `--create-pr` | | If specified, a pull request will be created after pushing the changes. | `false` | No |
| `--pr-template <file>` | | The path to a markdown file to use as the body for the pull request. | | No |
| `--continue-on-failure` | | If an update on a repository fails, continue to the next one without prompting. | `false` | No |
| `--fail-fast` | | If an update on a repository fails, stop the entire process immediately. | `false` | No |

**Failure Modes**
By default, if a module fails to execute on a repository, the tool will pause and prompt you to decide whether to continue. You can override this behavior:
- Use `--continue-on-failure` to automatically proceed to the next repository.
- Use `--fail-fast` to abort the entire run immediately upon any failure.

## Modules

Update modules are self-contained packages that define how to identify and modify repositories. Each module must have a `package.json` and an `index.js` file.

### Module Interface

The `index.js` file for a module must export an object with the following properties:

- **`name`** (string): A short, descriptive name for the module.
- **`description`** (string): A longer description of what the module does.
- **`filter(repo, octokit)`** (async function): An asynchronous function that determines if a repository is a candidate for the update.
  - `repo`: The GitHub repository object from the Octokit API.
  - `octokit`: An authenticated Octokit instance.
  - **Returns**: `Promise<boolean>`. Return `true` if the repository should be processed, `false` otherwise.
- **`execute(repoPath)`** (async function): An asynchronous function that performs the update on a single repository.
  - `repoPath`: The absolute path to the locally cloned repository where changes should be made.
  - **Returns**: `Promise<boolean>`. Return `true` on success and `false` on failure. A failure will trigger the configured failure mode.

### Creating a Module

1.  Create a new directory in `packages/modules`.
2.  Add a `package.json` with a unique name.
3.  Create an `index.js` that exports an object conforming to the module interface.
