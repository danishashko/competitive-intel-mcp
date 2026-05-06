#!/usr/bin/env node
const args = process.argv.slice(2);

if (args.length === 0 || args[0] === 'server') {
  const { runServer } = await import('../dist/server.js');
  runServer().catch((err) => {
    console.error('Server error:', err);
    process.exit(1);
  });
} else {
  await import('../dist/cli.js');
}
