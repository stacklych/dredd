import { assert } from 'chai';

import Dredd from '../../lib/Dredd';
import { runDreddWithServer, createServer } from './helpers';

function createApp() {
  const app = createServer();
  ['/any', '/application', '/text'].forEach((path) => {
    app.get(path, (req, res) => res.json({ id: '1' }));
  });
  return app;
}

['3.0.3', '3.1.0'].forEach((version) => {
  describe(`Response media type ranges (OpenAPI ${version})`, () => {
    let runtimeInfo;

    before((done) => {
      const dredd = new Dredd({
        options: { path: `./test/fixtures/media-type-ranges-${version}.yaml` },
      });
      runDreddWithServer(dredd, createApp(), (error, info) => {
        runtimeInfo = info;
        done(error);
      });
    });

    it('passes the responses inside the range and fails the one outside', () => {
      assert.deepInclude(runtimeInfo.dredd.stats, {
        tests: 3,
        passes: 2,
        failures: 1,
        errors: 0,
      });
    });

    it('fails text/* for a JSON response', () => {
      assert.include(runtimeInfo.dredd.logging, 'fail: GET (200) /text');
      assert.notInclude(runtimeInfo.dredd.logging, 'fail: GET (200) /any');
      assert.notInclude(
        runtimeInfo.dredd.logging,
        'fail: GET (200) /application',
      );
    });
  });
});
