const { expect } = require('chai');
const { Given, When, Then } = require('@cucumber/cucumber');

// The list operation is named by its summary in 3.0 and by its method in
// 3.1/3.2 (see "Getting Transaction Names" in the hooks docs).
const LIST_NAMES = [
  '/items > List items > 200 > application/json',
  '/items > GET > 200 > application/json',
];

Given('I have the claims API description for OpenAPI {string}', function (version) {
  this.dredd.apiDescription = `test/fixtures/claims/api-${version}.yaml`;
});

Given('I have the claims implementation with the {string} response', function (problem) {
  // The fixture server is up well within a second.
  this.dredd.args.push(
    `--server=node test/fixtures/claims/app.js ${problem}`,
    '--server-wait=1',
  );
});

When('I run Dredd on the list operation', { timeout: 10 * 1000 }, function (callback) {
  LIST_NAMES.forEach((name) => this.dredd.args.push(`--only=${name}`));
  this.runDredd(callback);
});

Then('the list test passes', function () {
  expect(this.dredd.output).to.contain('1 passing, 0 failing, 0 errors');
  expect(this.dredd.exitStatus).to.equal(0);
});

Then('the list test fails', function () {
  expect(this.dredd.output).to.contain('0 passing, 1 failing, 0 errors');
  expect(this.dredd.exitStatus).to.equal(1);
});

Then('the run reports {string}', function (summary) {
  expect(this.dredd.output).to.contain(summary);
});
