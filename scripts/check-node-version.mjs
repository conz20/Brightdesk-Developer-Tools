const expected = 'v26.14.0';
if (process.version !== expected) {
  console.error('Brightdesk Developer Tools requires Node.js ' + expected + '; found ' + process.version + '.');
  process.exitCode = 1;
} else {
  console.log('Node.js ' + process.version + ' verified.');
}
