const { spawn } = require('child_process');
const { setWorldConstructor } = require('@cucumber/cucumber');


const API_DESCRIPTION_EXTS = {
  'application/vnd.oai.openapi': '.openapi3.yaml',
};

const HOOKS_EXTS = {
  'application/vnd.oai.openapi': '.openapi3.js',
};


function DreddWorld({ attach, parameters }) {
  this.attach = attach;
  this.parameters = parameters;

  this.apiDescriptionFormat =
    parameters.apiDescriptionFormat || 'application/vnd.oai.openapi';
  this.apiDescriptionExt = API_DESCRIPTION_EXTS[this.apiDescriptionFormat];
  this.hooksExt = HOOKS_EXTS[this.apiDescriptionFormat];

  this.dredd = {
    apiDescription: null,
    apiLocation: 'http://127.0.0.1:3000',
    args: [],
    output: '',
    exitStatus: null,
  };
}


// Runs the Dredd CLI with the scenario's description, location and options,
// collecting its output and exit status.
DreddWorld.prototype.runDredd = function runDredd(callback) {
  const args = [
    'bin/dredd',
    this.dredd.apiDescription,
    this.dredd.apiLocation,
    '--no-color',
  ].concat(this.dredd.args);

  const cli = spawn('node', args);
  cli.stdout.on('data', (data) => { this.dredd.output += data; });
  cli.stderr.on('data', (data) => { this.dredd.output += data; });
  cli.on('exit', (exitStatus) => { this.dredd.exitStatus = exitStatus; callback(); });
};


setWorldConstructor(DreddWorld);
