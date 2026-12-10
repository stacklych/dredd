import { assert } from 'chai';

import { updateGitHubActions } from '../../../lib/init';

function createOptions(contents) {
  return { editYaml: (file, update) => update(contents) };
}

describe('init._updateGitHubActions()', () => {
  it('is able to create a new workflow file', () => {
    const contents = {};
    updateGitHubActions(createOptions(contents));

    assert.equal(contents.name, 'Dredd');
    assert.deepEqual(contents.on, ['push', 'pull_request']);
  });

  it("sets a 'dredd' job", () => {
    const contents = {};
    updateGitHubActions(createOptions(contents));

    const { steps } = contents.jobs.dredd;
    assert.equal(contents.jobs.dredd['runs-on'], 'ubuntu-latest');
    assert.match(steps[0].uses, /^actions\/checkout@/);
    assert.match(steps[1].uses, /^actions\/setup-node@/);
    assert.match(
      steps[2].run,
      /^npm install @stacklych\/dredd@\d+\.\d+\.\d+.* --global$/,
    );
    assert.equal(steps[3].run, 'dredd');
  });

  it('keeps existing jobs and workflow name', () => {
    const contents = { name: 'CI', on: 'push', jobs: { build: { x: 1 } } };
    updateGitHubActions(createOptions(contents));

    assert.equal(contents.name, 'CI');
    assert.equal(contents.on, 'push');
    assert.deepEqual(contents.jobs.build, { x: 1 });
    assert.ok(contents.jobs.dredd);
  });
});
