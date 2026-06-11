// Sets node binary path before Turbopack spawns workers
process.env.PATH = '/Users/mariammohammad/local/bin:' + (process.env.PATH || '/usr/local/bin:/usr/bin:/bin');
process.argv[1] = require('path').resolve(__dirname, '../node_modules/next/dist/bin/next');
require('../node_modules/next/dist/bin/next');
