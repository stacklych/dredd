import { assert } from 'chai';

import Dredd from '../../lib/Dredd';
import { runDreddWithServer, createServer } from './helpers';

const PATH = './test/fixtures/non-2xx-responses.yaml';

function createApp() {
  const app = createServer();
  app.get('/items/:id', (req, res) => {
    if (req.params.id === '1') {
      res.json({ id: '1' });
    } else {
      res.status(404).json({ message: 'Not found' });
    }
  });
  return app;
}

describe('Responses other than 2xx', () => {
  describe('by default', () => {
    let runtimeInfo;

    before((done) => {
      const dredd = new Dredd({ options: { path: PATH } });
      runDreddWithServer(dredd, createApp(), (error, info) => {
        runtimeInfo = info;
        done(error);
      });
    });

    it('tests the 2xx response and skips the 404', () => {
      assert.deepInclude(runtimeInfo.dredd.stats, {
        tests: 2,
        passes: 1,
        skipped: 1,
        failures: 0,
      });
    });

    it('says why the 404 is skipped', () => {
      assert.include(runtimeInfo.dredd.logging, 'skip: GET (404) /items/1');
      assert.include(
        runtimeInfo.dredd.logging,
        'Responses other than 2xx are skipped by default',
      );
    });

    it('sends no request for the skipped response', () => {
      assert.deepEqual(Object.keys(runtimeInfo.server.requests), ['/items/1']);
      assert.lengthOf(runtimeInfo.server.requests['/items/1'], 1);
    });
  });

  describe('when a hook turns the 404 on', () => {
    let runtimeInfo;

    before((done) => {
      const dredd = new Dredd({
        options: {
          path: PATH,
          hookfiles: './test/fixtures/non-2xx-responses-hooks.js',
        },
      });
      runDreddWithServer(dredd, createApp(), (error, info) => {
        runtimeInfo = info;
        done(error);
      });
    });

    it('tests both responses', () => {
      assert.deepInclude(runtimeInfo.dredd.stats, {
        tests: 2,
        passes: 2,
        skipped: 0,
      });
    });
  });

  describe('when --only names the 404', () => {
    let runtimeInfo;

    before((done) => {
      const dredd = new Dredd({
        options: {
          path: PATH,
          only: ['/items/{id} > GET > 404 > application/json'],
        },
      });
      runDreddWithServer(dredd, createApp(), (error, info) => {
        runtimeInfo = info;
        done(error);
      });
    });

    it('runs it, and it fails because the item exists', () => {
      assert.deepInclude(runtimeInfo.dredd.stats, {
        failures: 1,
        skipped: 1,
      });
      assert.include(runtimeInfo.dredd.logging, 'fail: GET (404) /items/1');
    });
  });
});
