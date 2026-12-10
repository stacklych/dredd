import clone from 'clone';
import fs from 'fs';
import * as yaml from 'js-yaml';

export function save(argsOrigin: Record<string, any>, path?: string): void {
  if (!path) {
    path = './dredd.yml';
  }

  const args = clone(argsOrigin);

  // Write the documented `path` key (not the legacy `blueprint` key); the
  // first entry is the positional API description.
  const extraPaths: unknown[] = args.path == null ? [] : [].concat(args.path);
  args.path = [args._[0], ...extraPaths].filter(
    (item, index, all) => item != null && all.indexOf(item) === index,
  );
  args.endpoint = args._[1];

  Object.keys(args).forEach((key) => {
    if (key.length === 1) {
      delete args[key];
    }
  });

  delete args.$0;
  delete args._;

  fs.writeFileSync(path, yaml.dump(args));
}

export function load(path?: string): Record<string, any> {
  if (!path) {
    path = './dredd.yml';
  }

  const yamlData = fs.readFileSync(path, 'utf8');
  const data = yaml.load(yamlData) as Record<string, any>;

  // The documented key is `path`; files saved by Dredd 0.6 and older use
  // `blueprint`. Accept either, and keep `path` an array so the CLI never
  // globs `undefined`.
  data.path = data.path == null ? [] : [].concat(data.path);
  data._ = [data.blueprint || data.path[0], data.endpoint];

  delete data.blueprint;
  delete data.endpoint;

  return data;
}

export function parseCustom(
  customArray?: string[],
): Record<string, string | undefined> {
  const output: Record<string, string | undefined> = {};
  if (Array.isArray(customArray)) {
    for (const string of customArray) {
      const splitted = string.split(/:(.+)?/);
      output[splitted[0]] = splitted[1];
    }
  }
  return output;
}
