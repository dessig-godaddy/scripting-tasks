/**
 * @type {import('../../core/module').Module}
 */
module.exports = {
    name: 'example',
    description: 'An example module that logs repository names and performs no changes.',

    /**
     * This filter simply returns true for any repository, so all repositories will be processed.
     */
    async filter(repo, octokit) {
        console.log(`Found repository: ${repo.full_name}`);
        return true;
    },

    /**
     * This execute function performs no actions and returns true.
     */
    async execute(repoPath) {
        console.log(`"Executing" example module on ${repoPath} - no changes will be made.`);
        return true;
    }
};
