/* eslint no-console: ["error", { allow: ["log"] }] */
import fs from 'fs';
import path from 'path';
import * as yaml from 'js-yaml';

import logger from './logger.js';

import packageData from '../package.json' with { type: 'json' };

// Installs this package (@stacklych/dredd), not the unscoped upstream `dredd`.
const INSTALL_DREDD = `npm install ${packageData.name}@${packageData.version} --global`;
const RUN_DREDD = 'dredd';

/** Result of scanning the working directory for project signals. */
interface DetectResult {
  ci: string[];
  apiDescription: string;
  server: string;
}

/**
 * `config` is the raw, pre-normalization CLI config bag and is mutated in
 * place; it has no canonical type until `normalizeConfig` is type-checked, so
 * it stays `any` here.
 */
function init(
  config: any,
  save: (config: any) => void,
  callback: (error?: any) => void,
) {
  if (!config) {
    config = {};
  }
  if (!config._) {
    config._ = [];
  }
  if (!config.custom) {
    config.custom = {};
  }

  const files = fs.readdirSync('.');
  const detected = detect(files);

  prompt(config, detected, (error, answers) => {
    if (error) {
      callback(error);
    }

    let updatedConfig;
    try {
      updatedConfig = applyAnswers(config, answers);
    } catch (err) {
      callback(err);
    }
    save(updatedConfig);
    printClosingMessage();

    callback();
  });
}

function detect(files: string[]): DetectResult {
  return {
    ci: detectCI(files),
    apiDescription: detectApiDescription(files),
    server: detectServer(files),
  };
}

// inquirer 9+ is ESM-only; load it through a dynamic import so the prompt
// dependency is only pulled in when `dredd init` actually runs.
const loadInquirer = (): Promise<any> =>
  import('inquirer').then((m: any) => m.default);

export function prompt(
  config: any,
  detected: DetectResult,
  callback: (error: any, answers?: any) => void,
  options: { loadInquirer?: () => Promise<any> } = {},
) {
  (options.loadInquirer || loadInquirer)()
    .then((inquirer: any) =>
      inquirer.prompt([
        {
          name: 'apiDescription',
          message: 'Location of the API description document',
          type: 'input',
          default: detected.apiDescription,
        },
        {
          name: 'server',
          message: 'Command to start the API server under test',
          type: 'input',
          default: config.server || detected.server,
        },
        {
          name: 'apiHost',
          message: 'Host of the API under test',
          type: 'input',
          default: config.endpoint || 'http://127.0.0.1:3000',
        },
        {
          name: 'githubactions',
          message:
            'Found GitHub Actions workflows, do you want to add a Dredd workflow?',
          type: 'confirm',
          default: true,
          when: () => detected.ci.includes('githubactions'),
        },
        {
          name: 'appveyor',
          message: 'Found AppVeyor configuration, do you want to add Dredd?',
          type: 'confirm',
          default: true,
          when: () => detected.ci.includes('appveyor'),
        },
        {
          name: 'circleci',
          message: 'Found CircleCI configuration, do you want to add Dredd?',
          type: 'confirm',
          default: true,
          when: () => detected.ci.includes('circleci'),
        },
        {
          name: 'travisci',
          message: 'Found Travis CI configuration, do you want to add Dredd?',
          type: 'confirm',
          default: true,
          when: () => detected.ci.includes('travisci'),
        },
        {
          name: 'ci',
          message:
            'Dredd is best served with Continuous Integration. Do you want to create CI configuration?',
          type: 'confirm',
          default: true,
          when: () => !detected.ci.length,
        },
        {
          name: 'createCI',
          message: 'Which CI do you want to use?',
          type: 'list',
          default: 'githubactions',
          choices: [
            { name: 'GitHub Actions', value: 'githubactions' },
            { name: 'AppVeyor', value: 'appveyor' },
            { name: 'CircleCI', value: 'circleci' },
            { name: 'Travis CI', value: 'travisci' },
          ],
          when: (answers: any) => answers.ci,
        },
      ]),
    )
    .then((answers: any) => {
      callback(null, answers);
    });
}

export function applyAnswers(
  config: any,
  answers: Record<string, any>,
  options: { ci?: Record<string, (options?: any) => void> } = {},
): any {
  const ci: Record<string, (options?: any) => void> = options.ci || {
    githubactions: updateGitHubActions,
    appveyor: updateAppVeyor,
    circleci: updateCircleCI,
    travisci: updateTravisCI,
  };

  config._[0] = answers.apiDescription;
  config._[1] = answers.apiHost;

  config.server = answers.server || null;

  if (answers.createCI) {
    ci[answers.createCI]();
  } else {
    Object.keys(ci).forEach((name) => {
      if (answers[name]) {
        try {
          ci[name]();
        } catch (error) {
          logger.error(`Failed to update ${name}`);
          throw error;
        }
      }
    });
  }

  return config;
}

export function printClosingMessage(
  print: (message?: any) => void = console.log,
) {
  print('\nConfiguration saved to dredd.yml\n');
  print('You can run tests now, with:\n');
  print('  $ dredd\n');
}

export function editYaml(file: string, update: (contents: any) => void) {
  const contents = fs.existsSync(file)
    ? yaml.load(fs.readFileSync(file, 'utf8'))
    : {};

  update(contents);

  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, yaml.dump(contents));
}

export function updateAppVeyor(options: { editYaml?: typeof editYaml } = {}) {
  const edit = options.editYaml || editYaml;

  edit('appveyor.yml', (contents) => {
    if (!contents.install) {
      contents.install = [];
    }

    contents.install.push({ ps: 'Install-Product node' });
    contents.install.push('set PATH=%APPDATA%\\npm;%PATH%');
    contents.install.push(INSTALL_DREDD);

    if (!contents.build) {
      contents.build = false;
    }

    if (!contents.test_script) {
      contents.test_script = [];
    }
    contents.test_script.push(RUN_DREDD);
  });
}

export function updateCircleCI(options: { editYaml?: typeof editYaml } = {}) {
  const edit = options.editYaml || editYaml;

  edit('.circleci/config.yml', (contents) => {
    if (!contents.version) {
      contents.version = 2;
    }

    if (!contents.jobs) {
      contents.jobs = {};
    }
    contents.jobs.dredd = {
      // The legacy `circleci/node` images are deprecated; `cimg/node` replaces them.
      docker: [{ image: 'cimg/node:lts' }],
      steps: ['checkout', { run: INSTALL_DREDD }, { run: RUN_DREDD }],
    };
  });
}

export function updateTravisCI(options: { editYaml?: typeof editYaml } = {}) {
  const edit = options.editYaml || editYaml;

  edit('.travis.yml', (contents) => {
    if (!contents.language) {
      contents.language = 'node_js';
    }

    if (!contents.before_install) {
      contents.before_install = [];
    }
    contents.before_install.push(INSTALL_DREDD);

    if (!contents.before_script) {
      contents.before_script = [];
    }
    contents.before_script.push(RUN_DREDD);
  });
}

// Adds a separate workflow file, so existing workflows are never rewritten.
export function updateGitHubActions(
  options: { editYaml?: typeof editYaml } = {},
) {
  const edit = options.editYaml || editYaml;

  edit('.github/workflows/dredd.yml', (contents) => {
    if (!contents.name) {
      contents.name = 'Dredd';
    }
    if (!contents.on) {
      contents.on = ['push', 'pull_request'];
    }
    if (!contents.jobs) {
      contents.jobs = {};
    }
    contents.jobs.dredd = {
      'runs-on': 'ubuntu-latest',
      steps: [
        { uses: 'actions/checkout@v4' },
        { uses: 'actions/setup-node@v4', with: { 'node-version': 'lts/*' } },
        { run: INSTALL_DREDD },
        { run: RUN_DREDD },
      ],
    };
  });
}

export function detectLanguage(files: string[]): string {
  const lcFiles = files.map((f) => f.toLowerCase());

  if (lcFiles.includes('cargo.toml')) {
    return 'rust';
  }
  if (lcFiles.filter((f) => f.match(/\.go$/)).length) {
    return 'go';
  }
  if (lcFiles.includes('composer.json')) {
    return 'php';
  }
  if (
    lcFiles.includes('minil.toml') ||
    lcFiles.includes('cpanfile') ||
    lcFiles.includes('meta.json') ||
    lcFiles.includes('build.pl')
  ) {
    return 'perl';
  }
  if (
    lcFiles.includes('setup.py') ||
    lcFiles.includes('requirements.txt') ||
    lcFiles.includes('pipfile') ||
    lcFiles.includes('pyproject.toml') ||
    lcFiles.includes('setup.cfg') ||
    lcFiles.includes('manifest.in')
  ) {
    return 'python';
  }
  if (
    lcFiles.includes('gemfile') ||
    lcFiles.includes('gemfile.lock') ||
    lcFiles.filter((f) => f.match(/\.gemspec$/)).length
  ) {
    return 'ruby';
  }
  return 'nodejs';
}

export function detectServer(files: string[]): string {
  const commands: Record<string, string> = {
    nodejs: 'npm start',
    ruby: 'bundle exec rails server',
    python: 'python manage.py runserver',
  };
  const language = detectLanguage(files);
  return commands[language] || commands.nodejs;
}

export function detectApiDescription(files: string[]): string {
  const openapi = files.filter((f) => f.match(/\.ya?ml$/i) && f.match(/api/));
  if (openapi.length) {
    return openapi[0];
  }

  return 'openapi.yaml';
}

export function detectCI(files: string[]): string[] {
  const ci: Record<string, string> = {
    '.github': 'githubactions',
    'appveyor.yml': 'appveyor',
    '.travis.yml': 'travisci',
    '.circleci': 'circleci',
  };
  return files.map((f) => ci[f]).filter((f) => !!f);
}

export default init;
