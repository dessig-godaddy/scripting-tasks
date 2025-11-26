#!/usr/bin/env node
const { Command } = require('commander');
const { exec } = require('child_process');
const dotenv = require('dotenv');
const fs = require('fs-extra');
const path = require('path');
const readline = require('readline');

dotenv.config();

const program = new Command();

function executeCommand(command, options = {}) {
    return new Promise((resolve, reject) => {
        exec(command, options, (error, stdout, stderr) => {
            if (error) {
                console.error(`Error executing command: ${command}\n${stderr}`);
                return reject(error);
            }
            resolve(stdout.trim());
        });
    });
}

async function promptUser(question) {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    return new Promise(resolve => {
        rl.question(question, answer => {
            rl.close();
            resolve(answer);
        });
    });
}

program
  .name('github-updater')
  .description('A modular tool for mass updating GitHub repositories.')
  .version('1.0.0');

program
    .command('run')
    .description('Run an update module on a set of repositories')
    .option('-m, --module <name>', 'The name of the module to run')
    .option('--apply', 'Apply changes (clone, branch, commit, push). Without this, it runs in dry-run mode.')
    .option('-o, --org <name>', 'The GitHub organization to scan')
    .option('-r, --repo <name>', 'Run against a single repository instead of scanning the whole org')
    .option('--branch-name <name>', 'Specify the name for the new branch', 'repo-update')
    .option('--commit-message <message>', 'Specify the commit message', 'Repo update')
    .option('--create-pr', 'If specified, create a pull request after pushing the branch')
    .option('--pr-template <file>', 'Specify a markdown file for the PR body')
    .option('--continue-on-failure', 'Always proceed to the next repository on failure')
    .option('--fail-fast', 'Stop execution immediately on failure')
    .action(async (options) => {
        const { module: moduleName, org, repo: repoName, apply } = options;

        if (!moduleName) {
            console.error('Error: A module name must be specified with the -m or --module option.');
            process.exit(1);
        }

        const { Octokit } = await import('octokit');
        const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN });

        const modulePath = path.join(__dirname, '..', 'modules', moduleName);
        if (!await fs.pathExists(modulePath)) {
            console.error(`Error: Module '${moduleName}' not found.`);
            process.exit(1);
        }

        const loadedModule = require(modulePath);

        let repos = [];
        if (repoName) {
            try {
                const { data: repo } = await octokit.request('GET /repos/{owner}/{repo}', {
                    owner: org || process.env.GITHUB_ORG,
                    repo: repoName,
                });
                repos.push(repo);
            } catch (error) {
                console.error(`Error fetching repository '${repoName}':`, error.message);
                process.exit(1);
            }
        } else if (org) {
            try {
                repos = await octokit.paginate('GET /orgs/{org}/repos', {
                    org: org,
                    type: 'all',
                });
            } catch (error) {
                console.error(`Error fetching repositories for organization '${org}':`, error.message);
                process.exit(1);
            }
        } else {
            console.error('Error: You must specify either an organization (--org) or a single repository (--repo).');
            process.exit(1);
        }

        console.log(`Found ${repos.length} initial repositories.`);

        const targetRepos = [];
        for (const repo of repos) {
            if (await loadedModule.filter(repo, octokit)) {
                targetRepos.push(repo);
            }
        }

        console.log(`Filtered down to ${targetRepos.length} target repositories.`);

        if (!apply) {
            console.log('Dry run: The following repositories would be updated:');
            targetRepos.forEach(repo => console.log(`- ${repo.full_name}`));
            return;
        }

        for (const repo of targetRepos) {
            console.log(`\nProcessing repository: ${repo.full_name}`);
            const repoPath = path.join(process.cwd(), 'temp', repo.name);

            try {
                await fs.ensureDir(repoPath);
                await executeCommand(`git clone ${repo.ssh_url} ${repoPath}`);
                await executeCommand(`git -C ${repoPath} checkout -b ${options.branchName}`);

                const success = await loadedModule.execute(repoPath);

                if (success) {
                    await executeCommand(`git -C ${repoPath} add .`);
                    await executeCommand(`git -C ${repoPath} commit -m "${options.commitMessage}"`);
                    await executeCommand(`git -C ${repoPath} push origin ${options.branchName}`);

                    if (options.createPr) {
                        let prBody = `Automated update via ${moduleName} module.`;
                        if (options.prTemplate) {
                            prBody = await fs.readFile(options.prTemplate, 'utf-8');
                        }
                        await octokit.request('POST /repos/{owner}/{repo}/pulls', {
                            owner: repo.owner.login,
                            repo: repo.name,
                            title: options.commitMessage,
                            head: options.branchName,
                            base: repo.default_branch,
                            body: prBody,
                        });
                        console.log('Pull request created.');
                    }
                } else {
                    console.log('Module execution failed. Skipping commit and push.');
                    if (options.failFast) {
                        console.log('Stopping execution due to --fail-fast flag.');
                        break;
                    } else if (!options.continueOnFailure) {
                        const answer = await promptUser('Update failed. Continue to next repository? (y/n) ');
                        if (answer.toLowerCase() !== 'y') {
                            break;
                        }
                    }
                }
            } catch (error) {
                console.error(`Failed to process repository ${repo.full_name}:`, error);
                if (options.failFast) {
                    console.log('Stopping execution due to --fail-fast flag.');
                    break;
                } else if (!options.continueOnFailure) {
                    const answer = await promptUser('An error occurred. Continue to next repository? (y/n) ');
                    if (answer.toLowerCase() !== 'y') {
                        break;
                    }
                }
            } finally {
                await fs.remove(repoPath);
                console.log(`Cleaned up temporary directory: ${repoPath}`);
            }
        }
    });

program
    .command('list-modules')
    .description('List all available modules')
    .action(async () => {
        const modulesDir = path.join(__dirname, '..', 'modules');
        const modules = await fs.readdir(modulesDir);

        for (const module of modules) {
            const modulePath = path.join(modulesDir, module);
            const stats = await fs.stat(modulePath);

            if (stats.isDirectory()) {
                const packageJsonPath = path.join(modulePath, 'package.json');
                if (await fs.pathExists(packageJsonPath)) {
                    const packageJson = await fs.readJson(packageJsonPath);
                    console.log(`- ${packageJson.name}: ${packageJson.description}`);
                }
            }
        }
    });


program.parse(process.argv);
