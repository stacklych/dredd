import { assert } from 'chai';

import { detectApiDescription } from '../../../lib/init';

describe('init._detectApiDescription()', () => {
  it('defaults to openapi.yaml on empty array', () =>
    assert.equal(detectApiDescription([]), 'openapi.yaml'));

  it('defaults to openapi.yaml on arbitrary files', () =>
    assert.equal(detectApiDescription(['foo', 'bar']), 'openapi.yaml'));

  it("detects the first .yml file containing 'api' as OpenAPI 3", () =>
    assert.equal(
      detectApiDescription(['foo', 'openapi.yml', 'bar']),
      'openapi.yml',
    ));

  it("detects the first .yaml file containing 'api' as OpenAPI 3", () =>
    assert.equal(
      detectApiDescription(['foo', 'openapi.yaml', 'bar']),
      'openapi.yaml',
    ));
});
