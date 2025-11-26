/**
 * @typedef {Object} Module
 * @property {string} name - The name of the module.
 * @property {string} description - A description of what the module does.
 * @property {function(object, object): Promise<boolean>} filter - A function to determine if a repository should be processed.
 * @property {function(string): Promise<boolean>} execute - A function to perform the update on a single repository.
 */

module.exports = {};
